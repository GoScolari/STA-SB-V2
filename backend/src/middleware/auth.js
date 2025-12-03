const SecurityUtils = require("../utils/security");
const logger = require("../utils/logger");
const pool = require("../config/db");

/**
 * Middleware de autenticación JWT
 */
const authenticateToken = async (req, res, next) => {
  try {
    // Obtener token del header
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Acceso denegado. Token no proporcionado.",
      });
    }

    // Verificar token
    const decoded = SecurityUtils.verifyToken(token);

    // Verificar que el usuario existe y está activo
    const userResult = await pool.query(
      `SELECT u.id_usuario, u.nombre_usuario, u.email, u.activo,
              u.id_rol, r.nombre_rol
       FROM usuario u
       LEFT JOIN rol r ON u.id_rol = r.id_rol
       WHERE u.id_usuario = $1`,
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Usuario no encontrado.",
      });
    }

    const user = userResult.rows[0];

    if (!user.activo) {
      return res.status(403).json({
        success: false,
        message: "Usuario desactivado.",
      });
    }

    // Agregar información del usuario al request
    req.user = {
      id: user.id_usuario,
      nombre: user.nombre_usuario,
      email: user.email,
      rol: user.nombre_rol,
      rolId: user.id_rol,
    };

    // Actualizar último acceso
    await pool.query(
      "UPDATE usuario SET ultimo_acceso = CURRENT_TIMESTAMP WHERE id_usuario = $1",
      [user.id_usuario]
    );

    next();
  } catch (error) {
    logger.error(`Error en autenticación: ${error.message}`);

    if (error.message === "Token inválido o expirado") {
      return res.status(401).json({
        success: false,
        message: "Token inválido o expirado.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Error en la autenticación.",
    });
  }
};

/**
 * Middleware opcional de autenticación (no falla si no hay token)
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];

    if (token) {
      const decoded = SecurityUtils.verifyToken(token);
      const userResult = await pool.query(
        "SELECT id_usuario, nombre_usuario, email, id_rol FROM usuario WHERE id_usuario = $1 AND activo = true",
        [decoded.userId]
      );

      if (userResult.rows.length > 0) {
        req.user = userResult.rows[0];
      }
    }

    next();
  } catch (error) {
    // Continuar sin autenticación
    next();
  }
};

module.exports = {
  authenticateToken,
  optionalAuth,
};
