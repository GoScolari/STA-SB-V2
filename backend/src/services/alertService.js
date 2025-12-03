const pool = require("../config/db");
const logger = require("../utils/logger");

/**
 * Umbrales de alertas por tipo de sensor (configurables)
 */
const UMBRALES_DEFAULT = {
  nivel_agua: {
    min: 10, // cm - Nivel crítico bajo
    max: 200, // cm - Nivel crítico alto
    min_warning: 20,
    max_warning: 180,
  },
  temperatura: {
    min: 0, // °C - Congelación
    max: 40, // °C - Temperatura muy alta
    min_warning: 5,
    max_warning: 35,
  },
  caudal: {
    min: 0.5, // L/s - Caudal muy bajo
    max: 100, // L/s - Caudal muy alto
    min_warning: 1,
    max_warning: 90,
  },
  presion: {
    min: 0.5, // bar - Presión muy baja
    max: 10, // bar - Presión muy alta
    min_warning: 1,
    max_warning: 8,
  },
};

/**
 * Verificar umbrales y generar alertas si es necesario
 */
async function verificarUmbrales({ estacion_id, tipo_sensor, valor }) {
  try {
    // Obtener umbrales configurados para el sensor
    const umbralResult = await pool.query(
      `SELECT rango_min, rango_max FROM sensor
       WHERE id_estacion = $1 AND tipo_sensor = $2`,
      [estacion_id, tipo_sensor]
    );

    let umbrales = UMBRALES_DEFAULT[tipo_sensor] || {};

    // Si hay umbrales configurados en BD, usarlos
    if (umbralResult.rows.length > 0 && umbralResult.rows[0].rango_min !== null) {
      umbrales.min = umbralResult.rows[0].rango_min;
      umbrales.max = umbralResult.rows[0].rango_max;
    }

    // Obtener ID del sensor
    const sensorResult = await pool.query(
      `SELECT id_sensor FROM sensor
       WHERE id_estacion = $1 AND tipo_sensor = $2`,
      [estacion_id, tipo_sensor]
    );

    if (sensorResult.rows.length === 0) {
      logger.warn(
        `Sensor no encontrado: Estación ${estacion_id}, Tipo ${tipo_sensor}`
      );
      return;
    }

    const id_sensor = sensorResult.rows[0].id_sensor;

    // Verificar condiciones de alerta
    let severidad = null;
    let mensaje = "";

    if (valor < umbrales.min) {
      severidad = "critica";
      mensaje = `${tipo_sensor} crítico bajo: ${valor} (mínimo: ${umbrales.min})`;
    } else if (valor > umbrales.max) {
      severidad = "critica";
      mensaje = `${tipo_sensor} crítico alto: ${valor} (máximo: ${umbrales.max})`;
    } else if (umbrales.min_warning && valor < umbrales.min_warning) {
      severidad = "media";
      mensaje = `${tipo_sensor} bajo: ${valor} (advertencia: ${umbrales.min_warning})`;
    } else if (umbrales.max_warning && valor > umbrales.max_warning) {
      severidad = "media";
      mensaje = `${tipo_sensor} alto: ${valor} (advertencia: ${umbrales.max_warning})`;
    }

    // Si hay alerta, crearla
    if (severidad) {
      // Verificar si ya existe una alerta activa similar (últimos 30 minutos)
      const alertaExistente = await pool.query(
        `SELECT id_alerta FROM alerta
         WHERE id_estacion = $1
         AND id_sensor = $2
         AND severidad = $3
         AND notificacion = false
         AND fecha_alerta > NOW() - INTERVAL '30 minutes'
         LIMIT 1`,
        [estacion_id, id_sensor, severidad]
      );

      if (alertaExistente.rows.length === 0) {
        await crearAlerta({
          estacion_id,
          sensor_id: id_sensor,
          severidad,
          mensaje,
          tipo: "umbral",
          valor_actual: valor,
          umbrales,
        });
      }
    }
  } catch (error) {
    logger.error(`Error verificando umbrales: ${error.message}`);
  }
}

/**
 * Crear una alerta en la base de datos
 */
async function crearAlerta({
  estacion_id,
  sensor_id = null,
  severidad,
  mensaje,
  tipo = "general",
  valor_actual = null,
  detalles = null,
}) {
  try {
    const descripcion =
      typeof detalles === "object" ? JSON.stringify(detalles) : detalles;

    const result = await pool.query(
      `INSERT INTO alerta
       (id_estacion, id_sensor, severidad, mensaje, descripcion, notificacion, fecha_alerta)
       VALUES ($1, $2, $3, $4, $5, false, CURRENT_TIMESTAMP)
       RETURNING id_alerta`,
      [estacion_id, sensor_id, severidad, mensaje, descripcion]
    );

    const id_alerta = result.rows[0].id_alerta;

    logger.warn(
      `🚨 ALERTA CREADA [${severidad.toUpperCase()}] - Estación ${estacion_id}: ${mensaje}`
    );

    // Aquí se podría integrar con sistema de notificaciones
    // (email, SMS, push notifications, etc.)
    await enviarNotificacion({
      id_alerta,
      estacion_id,
      severidad,
      mensaje,
      tipo,
    });

    return { success: true, id_alerta };
  } catch (error) {
    logger.error(`Error creando alerta: ${error.message}`);
    throw error;
  }
}

/**
 * Enviar notificación (placeholder para integración futura)
 */
async function enviarNotificacion({ id_alerta, estacion_id, severidad, mensaje, tipo }) {
  try {
    // TODO: Integrar con servicio de notificaciones
    // - Email (nodemailer)
    // - SMS (Twilio)
    // - Push notifications (Firebase)
    // - WebSocket para notificaciones en tiempo real

    logger.info(`Notificación enviada para alerta ${id_alerta}`);

    // Marcar como notificada
    await pool.query(
      "UPDATE alerta SET notificacion = true WHERE id_alerta = $1",
      [id_alerta]
    );

    return { success: true };
  } catch (error) {
    logger.error(`Error enviando notificación: ${error.message}`);
  }
}

/**
 * Obtener alertas activas
 */
async function obtenerAlertasActivas({ estacion_id = null, severidad = null } = {}) {
  try {
    let query = `
      SELECT a.*, e.nombre_estacion, s.tipo_sensor
      FROM alerta a
      JOIN estacion e ON a.id_estacion = e.id_estacion
      LEFT JOIN sensor s ON a.id_sensor = s.id_sensor
      WHERE a.notificacion = false
    `;

    const params = [];

    if (estacion_id) {
      params.push(estacion_id);
      query += ` AND a.id_estacion = $${params.length}`;
    }

    if (severidad) {
      params.push(severidad);
      query += ` AND a.severidad = $${params.length}`;
    }

    query += " ORDER BY a.fecha_alerta DESC";

    const result = await pool.query(query, params);
    return result.rows;
  } catch (error) {
    logger.error(`Error obteniendo alertas activas: ${error.message}`);
    throw error;
  }
}

/**
 * Marcar alerta como resuelta
 */
async function resolverAlerta(id_alerta, id_usuario = null) {
  try {
    await pool.query(
      `UPDATE alerta
       SET notificacion = true,
           fecha_resolucion = CURRENT_TIMESTAMP,
           resuelto_por = $2
       WHERE id_alerta = $1`,
      [id_alerta, id_usuario]
    );

    logger.info(`Alerta ${id_alerta} resuelta`);

    return { success: true };
  } catch (error) {
    logger.error(`Error resolviendo alerta: ${error.message}`);
    throw error;
  }
}

/**
 * Obtener estadísticas de alertas
 */
async function obtenerEstadisticasAlertas({ desde = null, hasta = null } = {}) {
  try {
    let query = `
      SELECT
        severidad,
        COUNT(*) as total,
        COUNT(CASE WHEN notificacion = true THEN 1 END) as resueltas,
        COUNT(CASE WHEN notificacion = false THEN 1 END) as pendientes
      FROM alerta
      WHERE 1=1
    `;

    const params = [];

    if (desde) {
      params.push(desde);
      query += ` AND fecha_alerta >= $${params.length}`;
    }

    if (hasta) {
      params.push(hasta);
      query += ` AND fecha_alerta <= $${params.length}`;
    }

    query += " GROUP BY severidad ORDER BY severidad";

    const result = await pool.query(query, params);
    return result.rows;
  } catch (error) {
    logger.error(`Error obteniendo estadísticas de alertas: ${error.message}`);
    throw error;
  }
}

module.exports = {
  verificarUmbrales,
  crearAlerta,
  obtenerAlertasActivas,
  resolverAlerta,
  obtenerEstadisticasAlertas,
  UMBRALES_DEFAULT,
};
