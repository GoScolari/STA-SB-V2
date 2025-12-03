const mqttClient = require("../config/mqtt");
const logger = require("../utils/logger");
const influxWriter = require("./influxWriter");
const alertService = require("./alertService");
const pool = require("../config/db");

/**
 * Estructura de topics MQTT según documento (líneas 384-409)
 */
const TOPICS = {
  SENSORES: "telemetria/+/sensores/#",
  ACTUADORES: "telemetria/+/actuadores/#",
  SISTEMA: "telemetria/+/sistema/#",
  EVENTOS: "telemetria/+/eventos/#",
  BROADCAST: "telemetria/broadcast/#",
};

/**
 * Inicializar suscripciones MQTT
 */
function inicializarMQTT() {
  mqttClient.on("connect", () => {
    logger.info("Suscribiéndose a topics MQTT...");

    // Suscribirse a todos los topics
    Object.values(TOPICS).forEach((topic) => {
      mqttClient.subscribe(topic, { qos: 1 }, (err) => {
        if (err) {
          logger.error(`Error suscribiéndose a ${topic}: ${err.message}`);
        } else {
          logger.info(`✓ Suscrito a: ${topic}`);
        }
      });
    });
  });

  // Manejar mensajes recibidos
  mqttClient.on("message", async (topic, message) => {
    try {
      const data = JSON.parse(message.toString());
      await procesarMensajeMQTT(topic, data);
    } catch (error) {
      logger.error(`Error procesando mensaje MQTT de ${topic}: ${error.message}`);
    }
  });

  // Manejar errores
  mqttClient.on("error", (error) => {
    logger.error(`Error MQTT: ${error.message}`);
  });

  // Manejar reconexión
  mqttClient.on("reconnect", () => {
    logger.warn("Reconectando al broker MQTT...");
  });

  // Manejar desconexión
  mqttClient.on("close", () => {
    logger.warn("Conexión MQTT cerrada");
  });
}

/**
 * Procesar mensaje MQTT según topic
 */
async function procesarMensajeMQTT(topic, data) {
  const partes = topic.split("/");
  const categoria = partes[2]; // sensores, actuadores, sistema, eventos

  logger.debug(`Mensaje MQTT recibido - Topic: ${topic}`);

  switch (categoria) {
    case "sensores":
      await procesarDatoSensor(partes, data);
      break;

    case "actuadores":
      await procesarEstadoActuador(partes, data);
      break;

    case "sistema":
      await procesarEventoSistema(partes, data);
      break;

    case "eventos":
      await procesarEvento(partes, data);
      break;

    default:
      logger.warn(`Categoría desconocida: ${categoria}`);
  }
}

/**
 * Procesar datos de sensores
 */
async function procesarDatoSensor(partes, data) {
  try {
    const estacionId = partes[1].replace("estacion", "");
    const tipoSensor = partes[3]; // nivel_agua, temperatura, caudal, presion

    logger.info(
      `Dato sensor - Estación: ${estacionId}, Tipo: ${tipoSensor}, Valor: ${data.valor}`
    );

    // Validar datos
    if (!data.valor || isNaN(data.valor)) {
      logger.warn(`Valor de sensor inválido: ${data.valor}`);
      return;
    }

    // Escribir a InfluxDB
    await influxWriter.escribirLectura({
      estacion_id: estacionId,
      tipo_sensor: tipoSensor,
      valor: parseFloat(data.valor),
      unidad: data.unidad || "",
      calidad: data.calidad || "normal",
      timestamp: data.timestamp || new Date(),
    });

    // Verificar si se debe generar alerta
    await alertService.verificarUmbrales({
      estacion_id: estacionId,
      tipo_sensor: tipoSensor,
      valor: parseFloat(data.valor),
    });

    // Actualizar estado en PostgreSQL si es necesario
    if (data.actualizarEstado) {
      await actualizarEstadoSensor(estacionId, tipoSensor, data);
    }
  } catch (error) {
    logger.error(`Error procesando dato de sensor: ${error.message}`);
  }
}

/**
 * Procesar estado de actuadores (compuertas, bombas)
 */
async function procesarEstadoActuador(partes, data) {
  try {
    const estacionId = partes[1].replace("estacion", "");
    const tipoActuador = partes[3]; // compuerta, bomba
    const accion = partes[4]; // comando, estado

    logger.info(
      `Estado actuador - Estación: ${estacionId}, Tipo: ${tipoActuador}, Acción: ${accion}`
    );

    if (accion === "estado") {
      // Actualizar estado en base de datos
      if (tipoActuador === "compuerta") {
        await pool.query(
          `UPDATE compuerta
           SET estado = $1,
               posicion_actual = $2,
               ultima_actualizacion = CURRENT_TIMESTAMP
           WHERE id_estacion = $3`,
          [data.estado, data.posicion || 0, estacionId]
        );
      }

      // Si hay un comando asociado, marcarlo como completado
      if (data.id_comando) {
        await pool.query(
          `UPDATE comando
           SET estado = 'completado',
               fecha_ejecucion = CURRENT_TIMESTAMP,
               respuesta = $1
           WHERE id_comando = $2`,
          [JSON.stringify(data), data.id_comando]
        );
      }
    }
  } catch (error) {
    logger.error(`Error procesando estado de actuador: ${error.message}`);
  }
}

/**
 * Procesar eventos del sistema (heartbeat, diagnóstico)
 */
async function procesarEventoSistema(partes, data) {
  try {
    const estacionId = partes[1].replace("estacion", "");
    const tipoEvento = partes[3]; // heartbeat, estado, diagnostico

    if (tipoEvento === "heartbeat") {
      // Actualizar última comunicación
      await pool.query(
        `UPDATE estacion
         SET ultima_comunicacion = CURRENT_TIMESTAMP,
             estado = true
         WHERE id_estacion = $1`,
        [estacionId]
      );
    } else if (tipoEvento === "diagnostico") {
      // Registrar diagnóstico del sistema
      logger.info(
        `Diagnóstico Estación ${estacionId}: ${JSON.stringify(data)}`
      );

      // Si hay problemas, generar alerta
      if (data.problemas && data.problemas.length > 0) {
        await alertService.crearAlerta({
          estacion_id: estacionId,
          tipo: "sistema",
          severidad: data.severidad || "media",
          mensaje: `Problemas en estación: ${data.problemas.join(", ")}`,
          detalles: data,
        });
      }
    }
  } catch (error) {
    logger.error(`Error procesando evento de sistema: ${error.message}`);
  }
}

/**
 * Procesar eventos (alarmas, mantenimiento, errores)
 */
async function procesarEvento(partes, data) {
  try {
    const estacionId = partes[1].replace("estacion", "");
    const tipoEvento = partes[3]; // alarmas, mantenimiento, errores

    logger.warn(
      `Evento - Estación: ${estacionId}, Tipo: ${tipoEvento}, Data: ${JSON.stringify(data)}`
    );

    // Crear alerta según tipo de evento
    let severidad = "media";
    if (tipoEvento === "errores") severidad = "alta";
    if (tipoEvento === "alarmas") severidad = data.severidad || "alta";

    await alertService.crearAlerta({
      estacion_id: estacionId,
      tipo: tipoEvento,
      severidad,
      mensaje: data.mensaje || `Evento ${tipoEvento} en estación ${estacionId}`,
      detalles: data,
    });
  } catch (error) {
    logger.error(`Error procesando evento: ${error.message}`);
  }
}

/**
 * Actualizar estado del sensor en PostgreSQL
 */
async function actualizarEstadoSensor(estacionId, tipoSensor, data) {
  try {
    await pool.query(
      `UPDATE sensor
       SET ultima_lectura = $1,
           estado = $2,
           ultima_actualizacion = CURRENT_TIMESTAMP
       WHERE id_estacion = $3 AND tipo_sensor = $4`,
      [data.valor, data.estado || true, estacionId, tipoSensor]
    );
  } catch (error) {
    logger.error(`Error actualizando estado de sensor: ${error.message}`);
  }
}

/**
 * Publicar comando a dispositivo
 */
function publicarComando(estacionId, tipoDispositivo, comando) {
  const topic = `telemetria/estacion${estacionId}/${tipoDispositivo}/comando`;
  const mensaje = JSON.stringify(comando);

  mqttClient.publish(topic, mensaje, { qos: 1 }, (err) => {
    if (err) {
      logger.error(`Error publicando comando a ${topic}: ${err.message}`);
    } else {
      logger.info(`Comando publicado a ${topic}: ${mensaje}`);
    }
  });
}

/**
 * Publicar mensaje broadcast
 */
function publicarBroadcast(tipo, mensaje) {
  const topic = `telemetria/broadcast/${tipo}`;
  const payload = JSON.stringify(mensaje);

  mqttClient.publish(topic, payload, { qos: 1 }, (err) => {
    if (err) {
      logger.error(`Error publicando broadcast: ${err.message}`);
    } else {
      logger.info(`Broadcast publicado: ${tipo}`);
    }
  });
}

module.exports = {
  inicializarMQTT,
  publicarComando,
  publicarBroadcast,
};
