const { influxDB, org, bucket } = require("../config/influx");
const { Point } = require("@influxdata/influxdb-client");
const logger = require("../utils/logger");

// Cliente de escritura con opciones de batch
const writeApi = influxDB.getWriteApi(org, bucket, "ms", {
  batchSize: 100, // Escribir cada 100 puntos
  flushInterval: 1000, // o cada 1 segundo
  maxRetries: 3,
  retryJitter: 200,
});

// Manejar errores de escritura
writeApi.useDefaultTags({ source: "sta-sb-backend" });

/**
 * Escribir lectura de sensor a InfluxDB
 * Estructura según documento (líneas 250-287)
 */
async function escribirLectura({
  estacion_id,
  tipo_sensor,
  valor,
  unidad = "",
  calidad = "excelente",
  estado_sensor = "operativo",
  timestamp = new Date(),
}) {
  try {
    const point = new Point("datos_sensor")
      .tag("estacion_id", estacion_id.toString())
      .tag("tipo_sensor", tipo_sensor)
      .tag("ubicacion", "canal_principal") // Puede ser dinámico
      .floatField("valor", parseFloat(valor))
      .stringField("unidad", unidad)
      .stringField("calidad", calidad)
      .stringField("estado_sensor", estado_sensor)
      .timestamp(timestamp);

    writeApi.writePoint(point);

    logger.debug(
      `Escritura a InfluxDB - Estación: ${estacion_id}, Sensor: ${tipo_sensor}, Valor: ${valor}`
    );

    return { success: true };
  } catch (error) {
    logger.error(`Error escribiendo a InfluxDB: ${error.message}`);
    throw error;
  }
}

/**
 * Escribir evento del sistema a InfluxDB
 * Estructura según documento (líneas 270-287)
 */
async function escribirEvento({
  estacion_id,
  tipo_evento,
  usuario_id = null,
  dispositivo,
  accion,
  valor_anterior = null,
  valor_nuevo = null,
  duracion_ms = 0,
  exitoso = true,
  timestamp = new Date(),
}) {
  try {
    const point = new Point("eventos_sistema")
      .tag("estacion_id", estacion_id.toString())
      .tag("tipo_evento", tipo_evento)
      .tag("dispositivo", dispositivo);

    if (usuario_id) {
      point.tag("usuario_id", usuario_id.toString());
    }

    point
      .stringField("accion", accion)
      .intField("duracion_ms", parseInt(duracion_ms))
      .booleanField("exitoso", exitoso);

    if (valor_anterior !== null) {
      point.stringField("valor_anterior", valor_anterior.toString());
    }

    if (valor_nuevo !== null) {
      point.stringField("valor_nuevo", valor_nuevo.toString());
    }

    point.timestamp(timestamp);

    writeApi.writePoint(point);

    logger.debug(`Evento registrado en InfluxDB: ${tipo_evento}`);

    return { success: true };
  } catch (error) {
    logger.error(`Error escribiendo evento a InfluxDB: ${error.message}`);
    throw error;
  }
}

/**
 * Escribir múltiples lecturas en batch
 */
async function escribirLecturasBatch(lecturas) {
  try {
    lecturas.forEach((lectura) => {
      const point = new Point("datos_sensor")
        .tag("estacion_id", lectura.estacion_id.toString())
        .tag("tipo_sensor", lectura.tipo_sensor)
        .floatField("valor", parseFloat(lectura.valor))
        .stringField("unidad", lectura.unidad || "")
        .timestamp(lectura.timestamp || new Date());

      writeApi.writePoint(point);
    });

    logger.info(`${lecturas.length} lecturas escritas en batch a InfluxDB`);

    return { success: true, count: lecturas.length };
  } catch (error) {
    logger.error(`Error escribiendo batch a InfluxDB: ${error.message}`);
    throw error;
  }
}

/**
 * Forzar flush de datos pendientes
 */
async function flush() {
  try {
    await writeApi.flush();
    logger.debug("Flush de InfluxDB completado");
  } catch (error) {
    logger.error(`Error en flush de InfluxDB: ${error.message}`);
    throw error;
  }
}

/**
 * Cerrar conexión de escritura
 */
async function cerrar() {
  try {
    await writeApi.close();
    logger.info("Conexión de escritura a InfluxDB cerrada");
  } catch (error) {
    logger.error(`Error cerrando conexión InfluxDB: ${error.message}`);
  }
}

// Manejar cierre graceful
process.on("SIGINT", async () => {
  await cerrar();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await cerrar();
  process.exit(0);
});

module.exports = {
  escribirLectura,
  escribirEvento,
  escribirLecturasBatch,
  flush,
  cerrar,
};
