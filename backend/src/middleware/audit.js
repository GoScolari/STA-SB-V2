const pool = require("../config/db");
const logger = require("../utils/logger");

/**
 * Tipos de acciones auditables
 */
const ACCIONES_AUDITORIA = {
  // Autenticación
  LOGIN: "login",
  LOGOUT: "logout",
  LOGIN_FALLIDO: "login_fallido",

  // CRUD Estaciones
  CREAR_ESTACION: "crear_estacion",
  EDITAR_ESTACION: "editar_estacion",
  ELIMINAR_ESTACION: "eliminar_estacion",

  // CRUD Sensores
  CREAR_SENSOR: "crear_sensor",
  EDITAR_SENSOR: "editar_sensor",
  ELIMINAR_SENSOR: "eliminar_sensor",

  // Control de compuertas
  COMANDO_COMPUERTA: "comando_compuerta",
  COMANDO_BOMBA: "comando_bomba",

  // Usuarios
  CREAR_USUARIO: "crear_usuario",
  EDITAR_USUARIO: "editar_usuario",
  ELIMINAR_USUARIO: "eliminar_usuario",
  CAMBIO_ROL: "cambio_rol",

  // Configuración
  MODIFICAR_CONFIGURACION: "modificar_configuracion",

  // Reportes
  GENERAR_REPORTE: "generar_reporte",
  EXPORTAR_DATOS: "exportar_datos",

  // Alertas
  CREAR_ALERTA: "crear_alerta",
  RESOLVER_ALERTA: "resolver_alerta",
};

/**
 * Registrar acción de auditoría en la base de datos
 */
async function registrarAuditoria({
  accion,
  id_usuario,
  id_entidad = null,
  tipo_entidad = null,
  detalles = null,
  ip = null,
  user_agent = null,
  exitoso = true,
}) {
  try {
    await pool.query(
      `INSERT INTO auditoria
       (accion, id_usuario, id_entidad, tipo_entidad, detalles, ip, user_agent, exitoso, fecha_accion)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)`,
      [
        accion,
        id_usuario,
        id_entidad,
        tipo_entidad,
        detalles ? JSON.stringify(detalles) : null,
        ip,
        user_agent,
        exitoso,
      ]
    );

    logger.info(
      `Auditoría registrada: ${accion} por usuario ${id_usuario} - Exitoso: ${exitoso}`
    );
  } catch (error) {
    logger.error(`Error registrando auditoría: ${error.message}`);
    // No lanzar error para no interrumpir el flujo normal
  }
}

/**
 * Middleware de auditoría automática
 */
const auditMiddleware = (accion, obtenerEntidad = null) => {
  return async (req, res, next) => {
    // Guardar el método original res.json
    const originalJson = res.json.bind(res);

    // Sobrescribir res.json para interceptar la respuesta
    res.json = function (data) {
      // Registrar auditoría solo si fue exitoso (status 200-299)
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const id_usuario = req.user?.id || null;
        const ip = req.ip || req.connection.remoteAddress;
        const user_agent = req.get("user-agent");

        let id_entidad = null;
        let tipo_entidad = null;

        // Intentar obtener ID de entidad desde parámetros o cuerpo
        if (obtenerEntidad && typeof obtenerEntidad === "function") {
          const entidad = obtenerEntidad(req, data);
          id_entidad = entidad?.id;
          tipo_entidad = entidad?.tipo;
        } else if (req.params.id) {
          id_entidad = req.params.id;
        } else if (data?.data?.id) {
          id_entidad = data.data.id;
        }

        // Detalles de la acción
        const detalles = {
          metodo: req.method,
          ruta: req.path,
          parametros: req.params,
          query: req.query,
          // No incluir passwords ni tokens en los detalles
          body: req.body
            ? Object.keys(req.body).reduce((acc, key) => {
                if (!["password", "token", "refresh_token"].includes(key)) {
                  acc[key] = req.body[key];
                }
                return acc;
              }, {})
            : null,
        };

        registrarAuditoria({
          accion,
          id_usuario,
          id_entidad,
          tipo_entidad,
          detalles,
          ip,
          user_agent,
          exitoso: true,
        });
      }

      // Llamar al método original
      return originalJson(data);
    };

    next();
  };
};

/**
 * Middleware para auditar cambios en datos sensibles
 */
const auditDataChange = (tabla) => {
  return async (req, res, next) => {
    if (req.method === "PUT" || req.method === "PATCH" || req.method === "DELETE") {
      try {
        // Obtener estado anterior
        const id = req.params.id;
        if (id) {
          const result = await pool.query(`SELECT * FROM ${tabla} WHERE id = $1`, [id]);
          req.estadoAnterior = result.rows[0];
        }
      } catch (error) {
        logger.error(`Error obteniendo estado anterior: ${error.message}`);
      }
    }
    next();
  };
};

module.exports = {
  ACCIONES_AUDITORIA,
  registrarAuditoria,
  auditMiddleware,
  auditDataChange,
};
