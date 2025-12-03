const pool = require("../config/db");
const { queryApi, bucket } = require("../config/influx");
const logger = require("../utils/logger");

/**
 * Módulo de Cumplimiento DGA según documento (líneas 662-690)
 * Dirección General de Aguas - Normativas Chile
 */
class CumplimientoDGA {
  constructor() {
    this.normativas = {
      RESOLUCION_DGA_2018: {
        codigo: "RES-DGA-2018-001",
        titulo: "Norma de Telemetría para Sistemas de Riego",
        vigencia: "2018-06-01",
        articulos: [
          {
            numero: "Art. 5",
            descripcion: "Frecuencia mínima de lectura de datos",
            requisito: "Lectura cada 5 minutos máximo",
            frecuencia_minutos: 5,
          },
          {
            numero: "Art. 8",
            descripcion: "Retención de datos históricos",
            requisito: "Mínimo 5 años de historia",
            retencion_anos: 5,
          },
          {
            numero: "Art. 12",
            descripcion: "Reporte mensual obligatorio",
            requisito: "Envío antes del día 10 del mes siguiente",
            dia_limite: 10,
          },
          {
            numero: "Art. 15",
            descripcion: "Precisión de mediciones",
            requisito: "±2% para caudal, ±5cm para nivel",
            precision: {
              caudal: 0.02,
              nivel_agua: 5,
            },
          },
        ],
      },
    };
  }

  /**
   * Validar cumplimiento de frecuencia de lectura (Art. 5)
   */
  async validarFrecuenciaLectura(estacion_id, desde, hasta) {
    try {
      const query = `
        from(bucket: "${bucket}")
          |> range(start: ${desde}, stop: ${hasta})
          |> filter(fn: (r) => r._measurement == "datos_sensor")
          |> filter(fn: (r) => r.estacion_id == "${estacion_id}")
          |> aggregateWindow(every: 5m, fn: count)
      `;

      const resultados = [];
      await queryApi.queryRows(query, {
        next(row, tableMeta) {
          const o = tableMeta.toObject(row);
          resultados.push(o);
        },
        complete() {
          logger.info(
            `Validación frecuencia lectura completada para estación ${estacion_id}`
          );
        },
      });

      const intervalos_sin_lectura = resultados.filter((r) => r._value === 0).length;
      const cumple = intervalos_sin_lectura === 0;

      return {
        cumple,
        articulo: "Art. 5",
        estacion_id,
        intervalos_validados: resultados.length,
        intervalos_sin_lectura,
        mensaje: cumple
          ? "Cumple con frecuencia mínima de lectura (cada 5 min)"
          : `No cumple: ${intervalos_sin_lectura} intervalos sin lectura`,
      };
    } catch (error) {
      logger.error(`Error validando frecuencia de lectura: ${error.message}`);
      throw error;
    }
  }

  /**
   * Generar reporte mensual DGA (Art. 12)
   */
  async generarReporteMensual(mes, ano) {
    try {
      logger.info(`Generando reporte DGA para ${mes}/${ano}`);

      // Calcular fechas
      const fecha_inicio = new Date(ano, mes - 1, 1);
      const fecha_fin = new Date(ano, mes, 0, 23, 59, 59);

      // Obtener todas las estaciones activas
      const estacionesResult = await pool.query(
        "SELECT id_estacion, nombre_estacion FROM estacion WHERE estado = true"
      );

      const estaciones = estacionesResult.rows;

      const reportesPorEstacion = [];

      for (const estacion of estaciones) {
        const datosEstacion = await this.obtenerDatosEstacionMes(
          estacion.id_estacion,
          fecha_inicio,
          fecha_fin
        );

        reportesPorEstacion.push({
          id_estacion: estacion.id_estacion,
          nombre: estacion.nombre_estacion,
          ...datosEstacion,
        });
      }

      const reporte = {
        periodo: `${mes}/${ano}`,
        fecha_generacion: new Date(),
        total_estaciones: estaciones.length,
        estaciones: reportesPorEstacion,
        cumplimiento_normativo: await this.evaluarCumplimientoGeneral(
          reportesPorEstacion
        ),
      };

      // Guardar reporte en BD
      await this.guardarReporteDGA(reporte);

      logger.info(`Reporte DGA ${mes}/${ano} generado exitosamente`);

      return reporte;
    } catch (error) {
      logger.error(`Error generando reporte mensual DGA: ${error.message}`);
      throw error;
    }
  }

  /**
   * Obtener datos de estación para el mes
   */
  async obtenerDatosEstacionMes(estacion_id, fecha_inicio, fecha_fin) {
    try {
      const query = `
        from(bucket: "${bucket}")
          |> range(start: ${fecha_inicio.toISOString()}, stop: ${fecha_fin.toISOString()})
          |> filter(fn: (r) => r._measurement == "datos_sensor")
          |> filter(fn: (r) => r.estacion_id == "${estacion_id}")
          |> filter(fn: (r) => r._field == "valor")
          |> group(columns: ["tipo_sensor"])
          |> aggregateWindow(every: 1d, fn: mean, createEmpty: false)
      `;

      const lecturasPorTipo = {};

      await queryApi.queryRows(query, {
        next(row, tableMeta) {
          const o = tableMeta.toObject(row);
          const tipo = o.tipo_sensor;

          if (!lecturasPorTipo[tipo]) {
            lecturasPorTipo[tipo] = {
              lecturas: [],
              promedio: 0,
              minimo: Number.MAX_VALUE,
              maximo: Number.MIN_VALUE,
            };
          }

          lecturasPorTipo[tipo].lecturas.push({
            fecha: o._time,
            valor: o._value,
          });

          lecturasPorTipo[tipo].minimo = Math.min(
            lecturasPorTipo[tipo].minimo,
            o._value
          );
          lecturasPorTipo[tipo].maximo = Math.max(
            lecturasPorTipo[tipo].maximo,
            o._value
          );
        },
        complete() {},
      });

      // Calcular promedios
      Object.keys(lecturasPorTipo).forEach((tipo) => {
        const lecturas = lecturasPorTipo[tipo].lecturas;
        const suma = lecturas.reduce((acc, l) => acc + l.valor, 0);
        lecturasPorTipo[tipo].promedio = suma / lecturas.length;
        lecturasPorTipo[tipo].total_lecturas = lecturas.length;
      });

      // Obtener alertas del periodo
      const alertasResult = await pool.query(
        `SELECT COUNT(*) as total, severidad
         FROM alerta
         WHERE id_estacion = $1
         AND fecha_alerta BETWEEN $2 AND $3
         GROUP BY severidad`,
        [estacion_id, fecha_inicio, fecha_fin]
      );

      return {
        periodo: {
          desde: fecha_inicio,
          hasta: fecha_fin,
        },
        sensores: lecturasPorTipo,
        alertas: alertasResult.rows,
      };
    } catch (error) {
      logger.error(
        `Error obteniendo datos de estación ${estacion_id}: ${error.message}`
      );
      throw error;
    }
  }

  /**
   * Evaluar cumplimiento general
   */
  async evaluarCumplimientoGeneral(reportesPorEstacion) {
    const total = reportesPorEstacion.length;
    let cumpliendo = 0;

    reportesPorEstacion.forEach((estacion) => {
      // Verificar que tenga lecturas de todos los sensores requeridos
      const sensoresRequeridos = ["nivel_agua", "caudal"];
      const tieneTodasLecturas = sensoresRequeridos.every(
        (tipo) =>
          estacion.sensores[tipo] && estacion.sensores[tipo].total_lecturas > 0
      );

      if (tieneTodasLecturas) {
        cumpliendo++;
      }
    });

    const porcentaje = (cumpliendo / total) * 100;

    return {
      total_estaciones: total,
      estaciones_cumpliendo: cumpliendo,
      estaciones_no_cumpliendo: total - cumpliendo,
      porcentaje_cumplimiento: porcentaje.toFixed(2),
      estado:
        porcentaje >= 95
          ? "Excelente"
          : porcentaje >= 80
            ? "Bueno"
            : porcentaje >= 60
              ? "Regular"
              : "Deficiente",
    };
  }

  /**
   * Guardar reporte DGA en base de datos
   */
  async guardarReporteDGA(reporte) {
    try {
      await pool.query(
        `INSERT INTO reporte_dga (periodo, fecha_generacion, contenido, estado_envio)
         VALUES ($1, $2, $3, 'pendiente')`,
        [reporte.periodo, reporte.fecha_generacion, JSON.stringify(reporte)]
      );

      logger.info(`Reporte DGA guardado para periodo ${reporte.periodo}`);
    } catch (error) {
      logger.error(`Error guardando reporte DGA: ${error.message}`);
      throw error;
    }
  }

  /**
   * Verificar retención de datos (Art. 8)
   */
  async verificarRetencionDatos() {
    try {
      const anos_requeridos = this.normativas.RESOLUCION_DGA_2018.articulos[1].retencion_anos;
      const fecha_limite = new Date();
      fecha_limite.setFullYear(fecha_limite.getFullYear() - anos_requeridos);

      const query = `
        from(bucket: "${bucket}")
          |> range(start: ${fecha_limite.toISOString()})
          |> filter(fn: (r) => r._measurement == "datos_sensor")
          |> first()
      `;

      let primeraLectura = null;

      await queryApi.queryRows(query, {
        next(row, tableMeta) {
          const o = tableMeta.toObject(row);
          primeraLectura = new Date(o._time);
        },
        complete() {},
      });

      const cumple = primeraLectura && primeraLectura <= fecha_limite;

      return {
        cumple,
        articulo: "Art. 8",
        anos_requeridos,
        fecha_limite,
        primera_lectura: primeraLectura,
        mensaje: cumple
          ? `Cumple retención de ${anos_requeridos} años`
          : `No cumple: datos disponibles solo desde ${primeraLectura}`,
      };
    } catch (error) {
      logger.error(`Error verificando retención de datos: ${error.message}`);
      throw error;
    }
  }
}

module.exports = new CumplimientoDGA();
