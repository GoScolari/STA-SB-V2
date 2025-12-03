const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const { queryApi, bucket } = require("../config/influx");
const { authenticateToken } = require("../middleware/auth");
const { requirePermission, PERMISOS } = require("../middleware/rbac");
const { asyncHandler } = require("../middleware/errorHandler");
const logger = require("../utils/logger");
const reportGenerator = require("../services/reportGenerator");

/**
 * @swagger
 * /api/reportes/generar/pdf:
 *   post:
 *     summary: Generar reporte en PDF
 *     tags: [Reportes]
 *     security:
 *       - bearerAuth: []
 */
router.post(
  "/generar/pdf",
  authenticateToken,
  requirePermission(PERMISOS.GENERAR_REPORTES),
  asyncHandler(async (req, res) => {
    const { fecha } = req.body;

    const fechaReporte = fecha ? new Date(fecha) : new Date();

    const resultado = await reportGenerator.generarReporteDiarioPDF(fechaReporte);

    logger.info(`Reporte PDF generado por usuario ${req.user.id_usuario}`);

    // Enviar el archivo
    res.download(resultado.filepath, resultado.filename, (err) => {
      if (err) {
        logger.error(`Error enviando reporte PDF: ${err.message}`);
        res.status(500).json({
          success: false,
          message: "Error al descargar el reporte"
        });
      }
    });
  })
);

/**
 * @swagger
 * /api/reportes/generar/excel:
 *   post:
 *     summary: Generar reporte en Excel
 *     tags: [Reportes]
 *     security:
 *       - bearerAuth: []
 */
router.post(
  "/generar/excel",
  authenticateToken,
  requirePermission(PERMISOS.GENERAR_REPORTES),
  asyncHandler(async (req, res) => {
    const { desde, hasta, estaciones, tiposDato } = req.body;

    const resultado = await reportGenerator.generarReporteExcel({
      desde: desde ? new Date(desde) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      hasta: hasta ? new Date(hasta) : new Date(),
      estaciones: estaciones || [],
      tiposDato: tiposDato || [],
    });

    logger.info(`Reporte Excel generado por usuario ${req.user.id_usuario}`);

    // Enviar el archivo
    res.download(resultado.filepath, resultado.filename, (err) => {
      if (err) {
        logger.error(`Error enviando reporte Excel: ${err.message}`);
        res.status(500).json({
          success: false,
          message: "Error al descargar el reporte"
        });
      }
    });
  })
);

/**
 * @swagger
 * /api/reportes/estadisticas/tendencias:
 *   get:
 *     summary: Obtener análisis de tendencias
 *     tags: [Reportes]
 *     security:
 *       - bearerAuth: []
 */
router.get(
  "/estadisticas/tendencias",
  authenticateToken,
  requirePermission(PERMISOS.VER_ESTADISTICAS),
  asyncHandler(async (req, res) => {
    const { dias = 30, estacion_id } = req.query;

    const fechaInicio = new Date();
    fechaInicio.setDate(fechaInicio.getDate() - parseInt(dias));

    // Obtener datos de tendencias desde InfluxDB
    let query = `
      from(bucket: "${bucket}")
        |> range(start: ${fechaInicio.toISOString()})
        |> filter(fn: (r) => r["_measurement"] == "lecturas_sensores")
    `;

    if (estacion_id) {
      query += `|> filter(fn: (r) => r["id_estacion"] == "${estacion_id}")`;
    }

    query += `
      |> aggregateWindow(every: 1d, fn: mean, createEmpty: false)
      |> yield(name: "mean")
    `;

    const datos = [];
    const queryResult = queryApi.queryRows(query, {
      next(row, tableMeta) {
        const o = tableMeta.toObject(row);
        datos.push({
          fecha: o._time,
          tipo_sensor: o.tipo_sensor,
          valor_promedio: o._value,
          estacion: o.id_estacion,
        });
      },
      error(error) {
        logger.error(`Error consultando tendencias: ${error.message}`);
      },
      complete() {
        logger.info("Consulta de tendencias completada");
      },
    });

    await new Promise((resolve, reject) => {
      queryResult.then(() => resolve()).catch(reject);
    });

    // Calcular estadísticas
    const estadisticas = calcularEstadisticas(datos);

    res.json({
      success: true,
      data: {
        tendencias: datos,
        estadisticas,
        periodo: {
          desde: fechaInicio,
          hasta: new Date(),
          dias: parseInt(dias),
        },
      },
    });
  })
);

/**
 * @swagger
 * /api/reportes/estadisticas/resumen:
 *   get:
 *     summary: Obtener resumen estadístico
 *     tags: [Reportes]
 *     security:
 *       - bearerAuth: []
 */
router.get(
  "/estadisticas/resumen",
  authenticateToken,
  requirePermission(PERMISOS.VER_ESTADISTICAS),
  asyncHandler(async (req, res) => {
    const { desde, hasta } = req.query;

    const fechaDesde = desde ? new Date(desde) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const fechaHasta = hasta ? new Date(hasta) : new Date();

    // Obtener estadísticas de PostgreSQL
    const [alertas, comandos, estaciones] = await Promise.all([
      pool.query(
        `SELECT severidad, COUNT(*) as total
         FROM alerta
         WHERE fecha_alerta >= $1 AND fecha_alerta <= $2
         GROUP BY severidad`,
        [fechaDesde, fechaHasta]
      ),
      pool.query(
        `SELECT tipo_comando, COUNT(*) as total
         FROM comando
         WHERE fecha_emision >= $1 AND fecha_emision <= $2
         GROUP BY tipo_comando`,
        [fechaDesde, fechaHasta]
      ),
      pool.query("SELECT COUNT(*) as total FROM estacion"),
    ]);

    res.json({
      success: true,
      data: {
        alertas_por_severidad: alertas.rows,
        comandos_por_tipo: comandos.rows,
        total_estaciones: parseInt(estaciones.rows[0].total),
        periodo: {
          desde: fechaDesde,
          hasta: fechaHasta,
        },
      },
    });
  })
);

/**
 * @swagger
 * /api/reportes/exportar/csv:
 *   post:
 *     summary: Exportar datos históricos a CSV
 *     tags: [Reportes]
 *     security:
 *       - bearerAuth: []
 */
router.post(
  "/exportar/csv",
  authenticateToken,
  requirePermission(PERMISOS.EXPORTAR_DATOS),
  asyncHandler(async (req, res) => {
    const { tabla, desde, hasta, filtros } = req.body;

    // Validar tabla permitida
    const tablasPermitidas = ["lectura", "alerta", "comando", "sensor"];
    if (!tablasPermitidas.includes(tabla)) {
      return res.status(400).json({
        success: false,
        message: "Tabla no permitida para exportación",
      });
    }

    // Construir query básica
    let query = `SELECT * FROM ${tabla} WHERE 1=1`;
    const params = [];

    // Agregar filtros de fecha si existen
    if (desde) {
      params.push(desde);
      query += ` AND fecha_lectura >= $${params.length}`;
    }
    if (hasta) {
      params.push(hasta);
      query += ` AND fecha_lectura <= $${params.length}`;
    }

    query += ` ORDER BY fecha_lectura DESC LIMIT 10000`;

    const result = await pool.query(query, params);

    // Convertir a CSV
    const csv = convertirACSV(result.rows);

    // Enviar como descarga
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${tabla}_export_${Date.now()}.csv"`);
    res.send(csv);

    logger.info(`Datos exportados a CSV por usuario ${req.user.id_usuario}: tabla ${tabla}`);
  })
);

/**
 * @swagger
 * /api/reportes/historial:
 *   get:
 *     summary: Obtener historial de reportes generados
 *     tags: [Reportes]
 *     security:
 *       - bearerAuth: []
 */
router.get(
  "/historial",
  authenticateToken,
  requirePermission(PERMISOS.GENERAR_REPORTES),
  asyncHandler(async (req, res) => {
    const { limit = 20 } = req.query;

    // Obtener reportes del directorio
    const reportGenerator = require("../services/reportGenerator");
    const fs = require("fs");
    const path = require("path");

    const reportDir = path.join(__dirname, "../../reportes");

    if (!fs.existsSync(reportDir)) {
      return res.json({
        success: true,
        data: [],
      });
    }

    const archivos = fs.readdirSync(reportDir);
    const reportes = archivos
      .map((archivo) => {
        const stats = fs.statSync(path.join(reportDir, archivo));
        return {
          nombre: archivo,
          tamano: stats.size,
          fecha_creacion: stats.birthtime,
          tipo: archivo.endsWith(".pdf") ? "PDF" : "Excel",
        };
      })
      .sort((a, b) => b.fecha_creacion - a.fecha_creacion)
      .slice(0, parseInt(limit));

    res.json({
      success: true,
      data: reportes,
    });
  })
);

// ============ FUNCIONES AUXILIARES ============

function calcularEstadisticas(datos) {
  if (datos.length === 0) return {};

  const valores = datos.map((d) => d.valor_promedio);
  const suma = valores.reduce((a, b) => a + b, 0);
  const promedio = suma / valores.length;
  const max = Math.max(...valores);
  const min = Math.min(...valores);

  // Calcular varianza y desviación estándar
  const varianza = valores.reduce((acc, val) => acc + Math.pow(val - promedio, 2), 0) / valores.length;
  const desviacionEstandar = Math.sqrt(varianza);

  return {
    promedio,
    maximo: max,
    minimo: min,
    desviacion_estandar: desviacionEstandar,
    total_registros: datos.length,
  };
}

function convertirACSV(datos) {
  if (datos.length === 0) return "";

  // Obtener encabezados
  const encabezados = Object.keys(datos[0]);
  let csv = encabezados.join(",") + "\n";

  // Agregar filas
  datos.forEach((fila) => {
    const valores = encabezados.map((encabezado) => {
      const valor = fila[encabezado];
      // Escapar comas y comillas
      if (typeof valor === "string" && (valor.includes(",") || valor.includes('"'))) {
        return `"${valor.replace(/"/g, '""')}"`;
      }
      return valor;
    });
    csv += valores.join(",") + "\n";
  });

  return csv;
}

module.exports = router;
