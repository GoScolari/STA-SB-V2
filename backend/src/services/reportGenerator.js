const PDFDocument = require("pdfkit");
const ExcelJS = require("exceljs");
const pool = require("../config/db");
const { queryApi, bucket } = require("../config/influx");
const logger = require("../utils/logger");
const fs = require("fs");
const path = require("path");

/**
 * Servicio de generación de reportes PDF y Excel
 */
class ReportGenerator {
  constructor() {
    // Crear directorio de reportes si no existe
    this.reportDir = path.join(__dirname, "../../reportes");
    if (!fs.existsSync(this.reportDir)) {
      fs.mkdirSync(this.reportDir, { recursive: true });
    }
  }

  /**
   * Generar reporte diario en PDF
   */
  async generarReporteDiarioPDF(fecha) {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const filename = `reporte_diario_${fecha.toISOString().split("T")[0]}.pdf`;
      const filepath = path.join(this.reportDir, filename);

      const stream = fs.createWriteStream(filepath);
      doc.pipe(stream);

      // Encabezado
      doc
        .fontSize(20)
        .text("Sistema de Telemetría - San Javier", { align: "center" });
      doc.fontSize(16).text("Reporte Diario de Operación", { align: "center" });
      doc
        .fontSize(12)
        .text(`Fecha: ${fecha.toLocaleDateString()}`, { align: "center" });
      doc.moveDown(2);

      // Obtener datos del día
      const datos = await this.obtenerDatosDiarios(fecha);

      // Resumen general
      doc.fontSize(14).text("Resumen General", { underline: true });
      doc.moveDown(0.5);
      doc
        .fontSize(11)
        .text(`Total de Estaciones Activas: ${datos.total_estaciones}`);
      doc.text(`Total de Lecturas Registradas: ${datos.total_lecturas}`);
      doc.text(`Alertas Generadas: ${datos.total_alertas}`);
      doc.text(`Comandos Ejecutados: ${datos.total_comandos}`);
      doc.moveDown(1);

      // Alertas por severidad
      if (datos.alertas_por_severidad.length > 0) {
        doc.fontSize(14).text("Alertas por Severidad", { underline: true });
        doc.moveDown(0.5);

        datos.alertas_por_severidad.forEach((alerta) => {
          doc
            .fontSize(11)
            .text(`${alerta.severidad}: ${alerta.count} alertas`);
        });
        doc.moveDown(1);
      }

      // Estaciones con más actividad
      doc.fontSize(14).text("Top 10 Estaciones - Actividad", { underline: true });
      doc.moveDown(0.5);

      datos.estaciones_actividad.forEach((estacion, index) => {
        doc.fontSize(11).text(
          `${index + 1}. ${estacion.nombre_estacion} - ${estacion.total_lecturas} lecturas`
        );
      });

      doc.end();

      return new Promise((resolve, reject) => {
        stream.on("finish", () => {
          logger.info(`Reporte diario PDF generado: ${filename}`);
          resolve({ filepath, filename });
        });
        stream.on("error", reject);
      });
    } catch (error) {
      logger.error(`Error generando reporte PDF: ${error.message}`);
      throw error;
    }
  }

  /**
   * Generar reporte en Excel
   */
  async generarReporteExcel({ desde, hasta, estaciones = [], tiposDato = [] }) {
    try {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Sistema STA-SB";
      workbook.created = new Date();

      // Hoja 1: Resumen
      const sheetResumen = workbook.addWorksheet("Resumen");

      sheetResumen.columns = [
        { header: "Concepto", key: "concepto", width: 30 },
        { header: "Valor", key: "valor", width: 20 },
      ];

      sheetResumen.addRows([
        { concepto: "Periodo Desde", valor: desde.toLocaleDateString() },
        { concepto: "Periodo Hasta", valor: hasta.toLocaleDateString() },
        { concepto: "Fecha Generación", valor: new Date().toLocaleString() },
      ]);

      // Hoja 2: Lecturas por Estación
      const sheetLecturas = workbook.addWorksheet("Lecturas");

      sheetLecturas.columns = [
        { header: "Estación", key: "estacion", width: 25 },
        { header: "Tipo Sensor", key: "tipo_sensor", width: 15 },
        { header: "Fecha/Hora", key: "timestamp", width: 20 },
        { header: "Valor", key: "valor", width: 12 },
        { header: "Unidad", key: "unidad", width: 10 },
      ];

      // Obtener lecturas
      const lecturas = await this.obtenerLecturasParaReporte({
        desde,
        hasta,
        estaciones,
        tiposDato,
      });

      lecturas.forEach((lectura) => {
        sheetLecturas.addRow({
          estacion: lectura.nombre_estacion,
          tipo_sensor: lectura.tipo_sensor,
          timestamp: new Date(lectura.timestamp).toLocaleString(),
          valor: lectura.valor,
          unidad: lectura.unidad,
        });
      });

      // Hoja 3: Alertas
      const sheetAlertas = workbook.addWorksheet("Alertas");

      sheetAlertas.columns = [
        { header: "Fecha/Hora", key: "fecha", width: 20 },
        { header: "Estación", key: "estacion", width: 25 },
        { header: "Severidad", key: "severidad", width: 12 },
        { header: "Mensaje", key: "mensaje", width: 40 },
        { header: "Resuelta", key: "resuelta", width: 10 },
      ];

      const alertas = await pool.query(
        `SELECT a.*, e.nombre_estacion
         FROM alerta a
         JOIN estacion e ON a.id_estacion = e.id_estacion
         WHERE a.fecha_alerta BETWEEN $1 AND $2
         ORDER BY a.fecha_alerta DESC`,
        [desde, hasta]
      );

      alertas.rows.forEach((alerta) => {
        sheetAlertas.addRow({
          fecha: new Date(alerta.fecha_alerta).toLocaleString(),
          estacion: alerta.nombre_estacion,
          severidad: alerta.severidad,
          mensaje: alerta.mensaje,
          resuelta: alerta.notificacion ? "Sí" : "No",
        });
      });

      // Aplicar estilos
      [sheetResumen, sheetLecturas, sheetAlertas].forEach((sheet) => {
        sheet.getRow(1).font = { bold: true };
        sheet.getRow(1).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF0070C0" },
        };
      });

      const filename = `reporte_${desde.toISOString().split("T")[0]}_${hasta.toISOString().split("T")[0]}.xlsx`;
      const filepath = path.join(this.reportDir, filename);

      await workbook.xlsx.writeFile(filepath);

      logger.info(`Reporte Excel generado: ${filename}`);

      return { filepath, filename };
    } catch (error) {
      logger.error(`Error generando reporte Excel: ${error.message}`);
      throw error;
    }
  }

  /**
   * Obtener datos diarios para reporte
   */
  async obtenerDatosDiarios(fecha) {
    const fechaInicio = new Date(fecha);
    fechaInicio.setHours(0, 0, 0, 0);

    const fechaFin = new Date(fecha);
    fechaFin.setHours(23, 59, 59, 999);

    // Total estaciones activas
    const estacionesResult = await pool.query(
      "SELECT COUNT(*) as total FROM estacion WHERE estado = true"
    );

    // Total alertas
    const alertasResult = await pool.query(
      `SELECT COUNT(*) as total FROM alerta
       WHERE fecha_alerta BETWEEN $1 AND $2`,
      [fechaInicio, fechaFin]
    );

    // Alertas por severidad
    const severidadResult = await pool.query(
      `SELECT severidad, COUNT(*) as count FROM alerta
       WHERE fecha_alerta BETWEEN $1 AND $2
       GROUP BY severidad`,
      [fechaInicio, fechaFin]
    );

    // Comandos ejecutados
    const comandosResult = await pool.query(
      `SELECT COUNT(*) as total FROM comando
       WHERE fecha_emision BETWEEN $1 AND $2`,
      [fechaInicio, fechaFin]
    );

    // Estaciones con más actividad (simulado desde PostgreSQL)
    const actividadResult = await pool.query(
      `SELECT e.nombre_estacion, COUNT(DISTINCT s.id_sensor) * 288 as total_lecturas
       FROM estacion e
       JOIN sensor s ON e.id_estacion = s.id_estacion
       WHERE e.estado = true
       GROUP BY e.id_estacion, e.nombre_estacion
       ORDER BY total_lecturas DESC
       LIMIT 10`
    );

    return {
      total_estaciones: parseInt(estacionesResult.rows[0].total),
      total_lecturas: 0, // Se obtendría de InfluxDB
      total_alertas: parseInt(alertasResult.rows[0].total),
      total_comandos: parseInt(comandosResult.rows[0].total),
      alertas_por_severidad: severidadResult.rows,
      estaciones_actividad: actividadResult.rows,
    };
  }

  /**
   * Obtener lecturas para reporte Excel
   */
  async obtenerLecturasParaReporte({ desde, hasta, estaciones, tiposDato }) {
    try {
      // Aquí se consultaría InfluxDB con filtros
      // Por ahora retorno estructura de ejemplo
      const lecturas = [];

      logger.info(
        `Obteniendo lecturas para reporte: ${desde.toISOString()} a ${hasta.toISOString()}`
      );

      return lecturas;
    } catch (error) {
      logger.error(`Error obteniendo lecturas: ${error.message}`);
      return [];
    }
  }
}

module.exports = new ReportGenerator();
