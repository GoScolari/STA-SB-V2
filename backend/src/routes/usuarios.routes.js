const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const bcrypt = require("bcryptjs");
const { authenticateToken } = require("../middleware/auth");
const { requirePermission, PERMISOS } = require("../middleware/rbac");
const { asyncHandler } = require("../middleware/errorHandler");
const logger = require("../utils/logger");
const { registrarAuditoria } = require("../services/auditService");

/**
 * @swagger
 * /api/usuarios:
 *   get:
 *     summary: Obtener todos los usuarios
 *     tags: [Usuarios]
 *     security:
 *       - bearerAuth: []
 */
router.get(
  "/",
  authenticateToken,
  requirePermission(PERMISOS.GESTIONAR_USUARIOS),
  asyncHandler(async (req, res) => {
    const { limit = 50, offset = 0 } = req.query;

    const result = await pool.query(
      `SELECT u.id_usuario, u.nombre_usuario, u.email, u.activo,
              u.id_rol, r.nombre_rol, u.fecha_creacion
       FROM usuario u
       LEFT JOIN rol r ON u.id_rol = r.id_rol
       ORDER BY u.id_usuario DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    const countResult = await pool.query("SELECT COUNT(*) FROM usuario");

    res.json({
      success: true,
      data: result.rows,
      total: parseInt(countResult.rows[0].count),
      limit: parseInt(limit),
      offset: parseInt(offset),
    });
  })
);

/**
 * @swagger
 * /api/usuarios/{id}:
 *   get:
 *     summary: Obtener un usuario por ID
 *     tags: [Usuarios]
 *     security:
 *       - bearerAuth: []
 */
router.get(
  "/:id",
  authenticateToken,
  requirePermission(PERMISOS.GESTIONAR_USUARIOS),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT u.id_usuario, u.nombre_usuario, u.email, u.activo,
              u.id_rol, r.nombre_rol, u.fecha_creacion
       FROM usuario u
       LEFT JOIN rol r ON u.id_rol = r.id_rol
       WHERE u.id_usuario = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Usuario no encontrado",
      });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  })
);

/**
 * @swagger
 * /api/usuarios:
 *   post:
 *     summary: Crear nuevo usuario
 *     tags: [Usuarios]
 *     security:
 *       - bearerAuth: []
 */
router.post(
  "/",
  authenticateToken,
  requirePermission(PERMISOS.GESTIONAR_USUARIOS),
  asyncHandler(async (req, res) => {
    const { nombre_usuario, email, password, id_rol, activo = true } = req.body;

    // Validaciones
    if (!nombre_usuario || !email || !password || !id_rol) {
      return res.status(400).json({
        success: false,
        message: "Todos los campos son obligatorios",
      });
    }

    // Verificar si el usuario ya existe
    const existingUser = await pool.query(
      "SELECT id_usuario FROM usuario WHERE email = $1 OR nombre_usuario = $2",
      [email, nombre_usuario]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: "El email o nombre de usuario ya existe",
      });
    }

    // Validar que el rol existe
    const rolResult = await pool.query(
      "SELECT id_rol FROM rol WHERE id_rol = $1",
      [id_rol]
    );

    if (rolResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "El rol especificado no existe",
      });
    }

    // Hash de la contraseña
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insertar nuevo usuario
    const result = await pool.query(
      `INSERT INTO usuario (nombre_usuario, email, password, id_rol, activo, fecha_creacion)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING id_usuario, nombre_usuario, email, id_rol, activo, fecha_creacion`,
      [nombre_usuario, email, hashedPassword, id_rol, activo]
    );

    // Registrar auditoría
    await registrarAuditoria(
      req.user.id_usuario,
      "crear_usuario",
      `Usuario creado: ${nombre_usuario}`,
      true
    );

    logger.info(`Usuario creado: ${nombre_usuario} por usuario ${req.user.id_usuario}`);

    res.status(201).json({
      success: true,
      message: "Usuario creado exitosamente",
      data: result.rows[0],
    });
  })
);

/**
 * @swagger
 * /api/usuarios/{id}:
 *   put:
 *     summary: Actualizar usuario
 *     tags: [Usuarios]
 *     security:
 *       - bearerAuth: []
 */
router.put(
  "/:id",
  authenticateToken,
  requirePermission(PERMISOS.GESTIONAR_USUARIOS),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { nombre_usuario, email, password, id_rol, activo } = req.body;

    // Verificar si el usuario existe
    const existingUser = await pool.query(
      "SELECT id_usuario FROM usuario WHERE id_usuario = $1",
      [id]
    );

    if (existingUser.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Usuario no encontrado",
      });
    }

    // Verificar email/nombre duplicado (excluyendo el usuario actual)
    const duplicateCheck = await pool.query(
      "SELECT id_usuario FROM usuario WHERE (email = $1 OR nombre_usuario = $2) AND id_usuario != $3",
      [email, nombre_usuario, id]
    );

    if (duplicateCheck.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: "El email o nombre de usuario ya existe",
      });
    }

    // Construir query de actualización
    let query = `UPDATE usuario SET nombre_usuario = $1, email = $2, id_rol = $3, activo = $4`;
    let params = [nombre_usuario, email, id_rol, activo];
    let paramCount = 4;

    // Si se proporciona nueva contraseña, incluirla
    if (password && password.trim() !== "") {
      paramCount++;
      const hashedPassword = await bcrypt.hash(password, 10);
      query += `, password = $${paramCount}`;
      params.push(hashedPassword);
    }

    paramCount++;
    query += ` WHERE id_usuario = $${paramCount} RETURNING id_usuario, nombre_usuario, email, id_rol, activo`;
    params.push(id);

    const result = await pool.query(query, params);

    // Registrar auditoría
    await registrarAuditoria(
      req.user.id_usuario,
      "actualizar_usuario",
      `Usuario actualizado: ${nombre_usuario}`,
      true
    );

    logger.info(`Usuario actualizado: ${id} por usuario ${req.user.id_usuario}`);

    res.json({
      success: true,
      message: "Usuario actualizado exitosamente",
      data: result.rows[0],
    });
  })
);

/**
 * @swagger
 * /api/usuarios/{id}:
 *   delete:
 *     summary: Eliminar usuario
 *     tags: [Usuarios]
 *     security:
 *       - bearerAuth: []
 */
router.delete(
  "/:id",
  authenticateToken,
  requirePermission(PERMISOS.GESTIONAR_USUARIOS),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    // No permitir eliminar el propio usuario
    if (parseInt(id) === req.user.id_usuario) {
      return res.status(400).json({
        success: false,
        message: "No puedes eliminar tu propio usuario",
      });
    }

    // Verificar si el usuario existe
    const existingUser = await pool.query(
      "SELECT nombre_usuario FROM usuario WHERE id_usuario = $1",
      [id]
    );

    if (existingUser.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Usuario no encontrado",
      });
    }

    const nombreUsuario = existingUser.rows[0].nombre_usuario;

    // Eliminar usuario
    await pool.query("DELETE FROM usuario WHERE id_usuario = $1", [id]);

    // Registrar auditoría
    await registrarAuditoria(
      req.user.id_usuario,
      "eliminar_usuario",
      `Usuario eliminado: ${nombreUsuario}`,
      true
    );

    logger.info(`Usuario eliminado: ${id} por usuario ${req.user.id_usuario}`);

    res.json({
      success: true,
      message: "Usuario eliminado exitosamente",
    });
  })
);

/**
 * @swagger
 * /api/usuarios/{id}/password:
 *   put:
 *     summary: Cambiar contraseña de usuario
 *     tags: [Usuarios]
 *     security:
 *       - bearerAuth: []
 */
router.put(
  "/:id/password",
  authenticateToken,
  requirePermission(PERMISOS.GESTIONAR_USUARIOS),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { nueva_password } = req.body;

    if (!nueva_password || nueva_password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "La contraseña debe tener al menos 8 caracteres",
      });
    }

    // Verificar si el usuario existe
    const existingUser = await pool.query(
      "SELECT nombre_usuario FROM usuario WHERE id_usuario = $1",
      [id]
    );

    if (existingUser.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Usuario no encontrado",
      });
    }

    const hashedPassword = await bcrypt.hash(nueva_password, 10);

    await pool.query(
      "UPDATE usuario SET password = $1 WHERE id_usuario = $2",
      [hashedPassword, id]
    );

    // Registrar auditoría
    await registrarAuditoria(
      req.user.id_usuario,
      "cambiar_password",
      `Contraseña cambiada para usuario: ${existingUser.rows[0].nombre_usuario}`,
      true
    );

    logger.info(`Contraseña cambiada para usuario ${id} por usuario ${req.user.id_usuario}`);

    res.json({
      success: true,
      message: "Contraseña actualizada exitosamente",
    });
  })
);

/**
 * @swagger
 * /api/usuarios/{id}/toggle-status:
 *   patch:
 *     summary: Activar/Desactivar usuario
 *     tags: [Usuarios]
 *     security:
 *       - bearerAuth: []
 */
router.patch(
  "/:id/toggle-status",
  authenticateToken,
  requirePermission(PERMISOS.GESTIONAR_USUARIOS),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    // No permitir desactivar el propio usuario
    if (parseInt(id) === req.user.id_usuario) {
      return res.status(400).json({
        success: false,
        message: "No puedes desactivar tu propio usuario",
      });
    }

    // Obtener estado actual
    const result = await pool.query(
      "SELECT activo, nombre_usuario FROM usuario WHERE id_usuario = $1",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Usuario no encontrado",
      });
    }

    const nuevoEstado = !result.rows[0].activo;
    const nombreUsuario = result.rows[0].nombre_usuario;

    await pool.query(
      "UPDATE usuario SET activo = $1 WHERE id_usuario = $2",
      [nuevoEstado, id]
    );

    // Registrar auditoría
    await registrarAuditoria(
      req.user.id_usuario,
      "toggle_usuario",
      `Usuario ${nombreUsuario} ${nuevoEstado ? "activado" : "desactivado"}`,
      true
    );

    logger.info(`Usuario ${id} ${nuevoEstado ? "activado" : "desactivado"} por usuario ${req.user.id_usuario}`);

    res.json({
      success: true,
      message: `Usuario ${nuevoEstado ? "activado" : "desactivado"} exitosamente`,
      data: { activo: nuevoEstado },
    });
  })
);

/**
 * @swagger
 * /api/roles:
 *   get:
 *     summary: Obtener todos los roles
 *     tags: [Usuarios]
 *     security:
 *       - bearerAuth: []
 */
router.get(
  "/roles/list",
  authenticateToken,
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      "SELECT id_rol, nombre_rol, descripcion FROM rol ORDER BY id_rol"
    );

    res.json({
      success: true,
      data: result.rows,
    });
  })
);

module.exports = router;
