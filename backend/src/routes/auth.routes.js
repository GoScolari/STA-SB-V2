const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const SecurityUtils = require("../utils/security");
const logger = require("../utils/logger");
const { authValidators } = require("../middleware/validator");
const { authLimiter } = require("../middleware/rateLimiter");
const { authenticateToken } = require("../middleware/auth");
const { registrarAuditoria, ACCIONES_AUDITORIA } = require("../middleware/audit");

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Registrar nuevo usuario
 *     tags: [Autenticación]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - nombre_usuario
 *               - email
 *               - password
 *             properties:
 *               nombre_usuario:
 *                 type: string
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *               id_rol:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Usuario creado exitosamente
 */
router.post("/register", authValidators.register, async (req, res) => {
  try {
    const { nombre_usuario, email, password, id_rol } = req.body;

    // Verificar si el usuario ya existe
    const userExists = await pool.query(
      "SELECT id_usuario FROM usuario WHERE email = $1",
      [email]
    );

    if (userExists.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "El email ya está registrado.",
      });
    }

    // Validar fortaleza de contraseña
    const passwordValidation = SecurityUtils.validatePasswordStrength(password);
    if (!passwordValidation.isValid) {
      return res.status(400).json({
        success: false,
        message: "Contraseña débil",
        errors: passwordValidation.errors,
      });
    }

    // Hash de la contraseña
    const hashedPassword = await SecurityUtils.hashPassword(password);

    // Rol por defecto: visualizador (id_rol = 3)
    const rolId = id_rol || 3;

    // Crear usuario
    const result = await pool.query(
      `INSERT INTO usuario (nombre_usuario, email, password, id_rol, activo, fecha_creacion)
       VALUES ($1, $2, $3, $4, true, CURRENT_TIMESTAMP)
       RETURNING id_usuario, nombre_usuario, email, id_rol`,
      [nombre_usuario, email, hashedPassword, rolId]
    );

    const nuevoUsuario = result.rows[0];

    // Registrar auditoría
    await registrarAuditoria({
      accion: ACCIONES_AUDITORIA.CREAR_USUARIO,
      id_usuario: nuevoUsuario.id_usuario,
      id_entidad: nuevoUsuario.id_usuario,
      tipo_entidad: "usuario",
      detalles: { nombre_usuario, email, rol: rolId },
      ip: req.ip,
      user_agent: req.get("user-agent"),
    });

    logger.info(`Usuario registrado: ${email}`);

    res.status(201).json({
      success: true,
      message: "Usuario registrado exitosamente",
      data: {
        id: nuevoUsuario.id_usuario,
        nombre: nuevoUsuario.nombre_usuario,
        email: nuevoUsuario.email,
      },
    });
  } catch (error) {
    logger.error(`Error en registro: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error al registrar usuario",
    });
  }
});

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Iniciar sesión
 *     tags: [Autenticación]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Login exitoso
 */
router.post("/login", authLimiter, authValidators.login, async (req, res) => {
  try {
    const { email, password } = req.body;

    // Buscar usuario
    const result = await pool.query(
      `SELECT u.id_usuario, u.nombre_usuario, u.email,
              u.password as password_hash,
              u.activo, u.id_rol, r.nombre_rol
       FROM usuario u
       LEFT JOIN rol r ON u.id_rol = r.id_rol
       WHERE u.email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      // Registrar intento fallido
      await registrarAuditoria({
        accion: ACCIONES_AUDITORIA.LOGIN_FALLIDO,
        id_usuario: null,
        detalles: { email, razon: "usuario_no_existe" },
        ip: req.ip,
        user_agent: req.get("user-agent"),
        exitoso: false,
      });

      return res.status(401).json({
        success: false,
        message: "Credenciales inválidas",
      });
    }

    const usuario = result.rows[0];

    // Verificar si el usuario está activo
    if (!usuario.activo) {
      await registrarAuditoria({
        accion: ACCIONES_AUDITORIA.LOGIN_FALLIDO,
        id_usuario: usuario.id_usuario,
        detalles: { email, razon: "usuario_desactivado" },
        ip: req.ip,
        user_agent: req.get("user-agent"),
        exitoso: false,
      });

      return res.status(403).json({
        success: false,
        message: "Usuario desactivado. Contacta al administrador.",
      });
    }

    // Verificar contraseña
    const isPasswordValid = await SecurityUtils.comparePassword(
      password,
      usuario.password_hash
    );

    if (!isPasswordValid) {
      await registrarAuditoria({
        accion: ACCIONES_AUDITORIA.LOGIN_FALLIDO,
        id_usuario: usuario.id_usuario,
        detalles: { email, razon: "password_incorrecto" },
        ip: req.ip,
        user_agent: req.get("user-agent"),
        exitoso: false,
      });

      return res.status(401).json({
        success: false,
        message: "Credenciales inválidas",
      });
    }

    // Generar tokens
    const token = SecurityUtils.generateToken({
      userId: usuario.id_usuario,
      email: usuario.email,
      rol: usuario.nombre_rol,
    });

    const refreshToken = SecurityUtils.generateRefreshToken();

    // Guardar refresh token en BD
    await pool.query(
      `INSERT INTO refresh_token (id_usuario, token, expira_en)
       VALUES ($1, $2, NOW() + INTERVAL '30 days')`,
      [usuario.id_usuario, refreshToken]
    );

    // Actualizar último acceso
    await pool.query(
      "UPDATE usuario SET ultimo_acceso = CURRENT_TIMESTAMP WHERE id_usuario = $1",
      [usuario.id_usuario]
    );

    // Registrar login exitoso
    await registrarAuditoria({
      accion: ACCIONES_AUDITORIA.LOGIN,
      id_usuario: usuario.id_usuario,
      detalles: { email },
      ip: req.ip,
      user_agent: req.get("user-agent"),
      exitoso: true,
    });

    logger.info(`Login exitoso: ${email}`);

    res.json({
      success: true,
      message: "Login exitoso",
      data: {
        user: {
          id: usuario.id_usuario,
          nombre: usuario.nombre_usuario,
          email: usuario.email,
          rol: usuario.nombre_rol,
        },
        token,
        refreshToken,
        expiresIn: "24h",
      },
    });
  } catch (error) {
    logger.error(`Error en login: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error al iniciar sesión",
    });
  }
});

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Cerrar sesión
 *     tags: [Autenticación]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Logout exitoso
 */
router.post("/logout", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    // Invalidar todos los refresh tokens del usuario
    await pool.query("DELETE FROM refresh_token WHERE id_usuario = $1", [userId]);

    // Registrar logout
    await registrarAuditoria({
      accion: ACCIONES_AUDITORIA.LOGOUT,
      id_usuario: userId,
      ip: req.ip,
      user_agent: req.get("user-agent"),
    });

    logger.info(`Logout: Usuario ${userId}`);

    res.json({
      success: true,
      message: "Sesión cerrada exitosamente",
    });
  } catch (error) {
    logger.error(`Error en logout: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error al cerrar sesión",
    });
  }
});

/**
 * @swagger
 * /api/auth/refresh:
 *   post:
 *     summary: Renovar token de acceso
 *     tags: [Autenticación]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Token renovado
 */
router.post("/refresh", async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: "Refresh token requerido",
      });
    }

    // Buscar refresh token
    const result = await pool.query(
      `SELECT rt.id_usuario, u.nombre_usuario, u.email, r.nombre_rol
       FROM refresh_token rt
       JOIN usuario u ON rt.id_usuario = u.id_usuario
       LEFT JOIN rol r ON u.id_rol = r.id_rol
       WHERE rt.token = $1 AND rt.expira_en > NOW() AND u.activo = true`,
      [refreshToken]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Refresh token inválido o expirado",
      });
    }

    const usuario = result.rows[0];

    // Generar nuevo access token
    const newToken = SecurityUtils.generateToken({
      userId: usuario.id_usuario,
      email: usuario.email,
      rol: usuario.nombre_rol,
    });

    res.json({
      success: true,
      data: {
        token: newToken,
        expiresIn: "24h",
      },
    });
  } catch (error) {
    logger.error(`Error renovando token: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error al renovar token",
    });
  }
});

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Obtener información del usuario actual
 *     tags: [Autenticación]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Información del usuario
 */
router.get("/me", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      `SELECT u.id_usuario, u.nombre_usuario, u.email, u.activo,
              u.fecha_creacion, u.ultimo_acceso, r.nombre_rol
       FROM usuario u
       LEFT JOIN rol r ON u.id_rol = r.id_rol
       WHERE u.id_usuario = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Usuario no encontrado",
      });
    }

    const usuario = result.rows[0];

    res.json({
      success: true,
      data: {
        id: usuario.id_usuario,
        nombre: usuario.nombre_usuario,
        email: usuario.email,
        rol: usuario.nombre_rol,
        activo: usuario.activo,
        fechaCreacion: usuario.fecha_creacion,
        ultimoAcceso: usuario.ultimo_acceso,
      },
    });
  } catch (error) {
    logger.error(`Error obteniendo usuario: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error al obtener información del usuario",
    });
  }
});

/**
 * @swagger
 * /api/auth/change-password:
 *   post:
 *     summary: Cambiar contraseña
 *     tags: [Autenticación]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               currentPassword:
 *                 type: string
 *               newPassword:
 *                 type: string
 *     responses:
 *       200:
 *         description: Contraseña cambiada
 */
router.post("/change-password", authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    // Obtener contraseña actual
    const result = await pool.query(
      "SELECT password as password_hash FROM usuario WHERE id_usuario = $1",
      [userId]
    );

    const usuario = result.rows[0];

    // Verificar contraseña actual
    const isValid = await SecurityUtils.comparePassword(
      currentPassword,
      usuario.password_hash
    );

    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: "Contraseña actual incorrecta",
      });
    }

    // Validar nueva contraseña
    const validation = SecurityUtils.validatePasswordStrength(newPassword);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: "Nueva contraseña débil",
        errors: validation.errors,
      });
    }

    // Hash de nueva contraseña
    const newHash = await SecurityUtils.hashPassword(newPassword);

    // Actualizar contraseña
    await pool.query(
      "UPDATE usuario SET password = $1 WHERE id_usuario = $2",
      [newHash, userId]
    );

    // Invalidar todos los refresh tokens
    await pool.query("DELETE FROM refresh_token WHERE id_usuario = $1", [userId]);

    logger.info(`Contraseña cambiada: Usuario ${userId}`);

    res.json({
      success: true,
      message: "Contraseña actualizada exitosamente",
    });
  } catch (error) {
    logger.error(`Error cambiando contraseña: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error al cambiar contraseña",
    });
  }
});

module.exports = router;
