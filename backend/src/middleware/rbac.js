const pool = require("../config/db");
const logger = require("../utils/logger");

/**
 * Definición de roles y permisos según documento (líneas 610-653)
 */
const ROLES = {
  ADMINISTRADOR: "administrador",
  OPERADOR: "operador",
  VISUALIZADOR: "visualizador",
};

const PERMISOS = {
  // Estaciones
  CREAR_ESTACION: "crear_estacion",
  EDITAR_ESTACION: "editar_estacion",
  ELIMINAR_ESTACION: "eliminar_estacion",
  VER_ESTACIONES: "ver_estaciones",

  // Control
  CONTROLAR_COMPUERTAS: "controlar_compuertas",
  CONTROLAR_BOMBAS: "controlar_bombas",

  // Usuarios
  CREAR_USUARIO: "crear_usuario",
  EDITAR_USUARIO: "editar_usuario",
  ELIMINAR_USUARIO: "eliminar_usuario",
  VER_USUARIOS: "ver_usuarios",
  GESTIONAR_USUARIOS: "gestionar_usuarios",

  // Reportes
  GENERAR_REPORTES: "generar_reportes",
  EXPORTAR_DATOS: "exportar_datos",
  VER_ESTADISTICAS: "ver_estadisticas",

  // Configuración
  MODIFICAR_CONFIGURACION: "modificar_configuracion",
  VER_LOGS_AUDITORIA: "ver_logs_auditoria",
  GESTIONAR_RESPALDOS: "gestionar_respaldos",
};

/**
 * Matriz de permisos por rol según documento (líneas 636-653)
 */
const PERMISOS_POR_ROL = {
  [ROLES.ADMINISTRADOR]: Object.values(PERMISOS), // Todos los permisos

  [ROLES.OPERADOR]: [
    PERMISOS.VER_ESTACIONES,
    PERMISOS.CONTROLAR_COMPUERTAS,
    PERMISOS.CONTROLAR_BOMBAS,
    PERMISOS.GENERAR_REPORTES,
    PERMISOS.VER_ESTADISTICAS,
    PERMISOS.EXPORTAR_DATOS,
  ],

  [ROLES.VISUALIZADOR]: [PERMISOS.VER_ESTACIONES, PERMISOS.VER_ESTADISTICAS],
};

/**
 * Middleware para verificar rol
 */
const requireRole = (...rolesPermitidos) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "No autenticado.",
      });
    }

    const userRole = req.user.rol;

    if (!rolesPermitidos.includes(userRole)) {
      logger.warn(
        `Acceso denegado: Usuario ${req.user.id} con rol ${userRole} intentó acceder a recurso que requiere roles: ${rolesPermitidos.join(", ")}`
      );

      return res.status(403).json({
        success: false,
        message: "No tienes permisos para realizar esta acción.",
        requiereRol: rolesPermitidos,
        tuRol: userRole,
      });
    }

    next();
  };
};

/**
 * Middleware para verificar permiso específico
 */
const requirePermission = (...permisosRequeridos) => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "No autenticado.",
      });
    }

    try {
      const userRole = req.user.rol;
      const permisosUsuario = PERMISOS_POR_ROL[userRole] || [];

      // Verificar si tiene al menos uno de los permisos requeridos
      const tienePermiso = permisosRequeridos.some((permiso) =>
        permisosUsuario.includes(permiso)
      );

      if (!tienePermiso) {
        logger.warn(
          `Permiso denegado: Usuario ${req.user.id} con rol ${userRole} intentó realizar acción que requiere: ${permisosRequeridos.join(", ")}`
        );

        return res.status(403).json({
          success: false,
          message: "No tienes permisos para realizar esta acción.",
          requierePermisos: permisosRequeridos,
        });
      }

      next();
    } catch (error) {
      logger.error(`Error verificando permisos: ${error.message}`);
      return res.status(500).json({
        success: false,
        message: "Error verificando permisos.",
      });
    }
  };
};

/**
 * Verificar si el usuario es propietario del recurso
 */
const isOwnerOrAdmin = (resourceUserIdField = "id_usuario") => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "No autenticado.",
      });
    }

    const isAdmin = req.user.rol === ROLES.ADMINISTRADOR;
    const resourceUserId = req.params[resourceUserIdField] || req.body[resourceUserIdField];
    const isOwner = parseInt(resourceUserId) === req.user.id;

    if (!isAdmin && !isOwner) {
      return res.status(403).json({
        success: false,
        message: "Solo puedes modificar tus propios recursos.",
      });
    }

    next();
  };
};

module.exports = {
  ROLES,
  PERMISOS,
  PERMISOS_POR_ROL,
  requireRole,
  requirePermission,
  isOwnerOrAdmin,
};
