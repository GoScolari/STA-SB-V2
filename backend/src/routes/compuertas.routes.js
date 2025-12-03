const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const mqttClient = require("../config/mqtt");
const { authenticateToken } = require("../middleware/auth");
const { requirePermission, PERMISOS } = require("../middleware/rbac");
const { asyncHandler } = require("../middleware/errorHandler");
const { comandoValidators } = require("../middleware/validator");
const { auditMiddleware, ACCIONES_AUDITORIA } = require("../middleware/audit");
const { commandLimiter } = require("../middleware/rateLimiter");
const logger = require("../utils/logger");
const { registrarAuditoria } = require("../services/auditService");

/**
 * @swagger
 * /api/compuertas:
 *   get:
 *     summary: Obtener todas las compuertas
 *     tags: [Compuertas]
 *     security:
 *       - bearerAuth: []
 */
router.get(
  "/",
  authenticateToken,
  requirePermission(PERMISOS.VER_ESTACIONES),
  asyncHandler(async (req, res) => {
    const { limit = 50, offset = 0, id_estacion } = req.query;

    let query = `
      SELECT c.*, e.nombre_estacion
      FROM compuerta c
      JOIN estacion e ON c.id_estacion = e.id_estacion
    `;

    const params = [];

    if (id_estacion) {
      query += " WHERE c.id_estacion = $1";
      params.push(id_estacion);
      query += ` ORDER BY c.id_compuerta LIMIT $2 OFFSET $3`;
      params.push(limit, offset);
    } else {
      query += ` ORDER BY c.id_compuerta LIMIT $1 OFFSET $2`;
      params.push(limit, offset);
    }

    const result = await pool.query(query, params);

    const countQuery = id_estacion
      ? "SELECT COUNT(*) FROM compuerta WHERE id_estacion = $1"
      : "SELECT COUNT(*) FROM compuerta";
    const countParams = id_estacion ? [id_estacion] : [];
    const countResult = await pool.query(countQuery, countParams);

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
 * /api/compuertas/{id}:
 *   get:
 *     summary: Obtener una compuerta por ID
 *     tags: [Compuertas]
 *     security:
 *       - bearerAuth: []
 */
router.get(
  "/:id",
  authenticateToken,
  requirePermission(PERMISOS.VER_ESTACIONES),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT c.*, e.nombre_estacion
       FROM compuerta c
       JOIN estacion e ON c.id_estacion = e.id_estacion
       WHERE c.id_compuerta = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Compuerta no encontrada",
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
 * /api/compuertas:
 *   post:
 *     summary: Crear nueva compuerta
 *     tags: [Compuertas]
 *     security:
 *       - bearerAuth: []
 */
router.post(
  "/",
  authenticateToken,
  requirePermission(PERMISOS.CREAR_ESTACION),
  asyncHandler(async (req, res) => {
    const {
      id_estacion,
      caudal_diseno,
      ancho,
      alto,
      material,
    } = req.body;

    // Validaciones
    if (!id_estacion) {
      return res.status(400).json({
        success: false,
        message: "Campo obligatorio: id_estacion",
      });
    }

    // Verificar que la estación existe
    const estacionResult = await pool.query(
      "SELECT id_estacion FROM estacion WHERE id_estacion = $1",
      [id_estacion]
    );

    if (estacionResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Estación no encontrada",
      });
    }

    // Insertar compuerta
    const result = await pool.query(
      `INSERT INTO compuerta
       (id_estacion, estado_actual, porcentaje_apertura, caudal_diseno, ancho, alto, material)
       VALUES ($1, 'cerrada', 0, $2, $3, $4, $5)
       RETURNING *`,
      [
        id_estacion,
        caudal_diseno || null,
        ancho || null,
        alto || null,
        material || null,
      ]
    );

    // Registrar auditoría
    await registrarAuditoria(
      req.user.id_usuario,
      "crear_compuerta",
      `Compuerta creada en estación ${id_estacion}`,
      true
    );

    logger.info(
      `Compuerta creada en estación ${id_estacion} por usuario ${req.user.id_usuario}`
    );

    res.status(201).json({
      success: true,
      message: "Compuerta creada exitosamente",
      data: result.rows[0],
    });
  })
);

/**
 * @swagger
 * /api/compuertas/{id}:
 *   put:
 *     summary: Actualizar compuerta
 *     tags: [Compuertas]
 *     security:
 *       - bearerAuth: []
 */
router.put(
  "/:id",
  authenticateToken,
  requirePermission(PERMISOS.EDITAR_ESTACION),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const {
      estado_actual,
      porcentaje_apertura,
      caudal_diseno,
      ancho,
      alto,
      material,
    } = req.body;

    // Verificar que la compuerta existe
    const compuertaResult = await pool.query(
      "SELECT * FROM compuerta WHERE id_compuerta = $1",
      [id]
    );

    if (compuertaResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Compuerta no encontrada",
      });
    }

    // Actualizar compuerta
    const result = await pool.query(
      `UPDATE compuerta
       SET estado_actual = $1, porcentaje_apertura = $2, caudal_diseno = $3,
           ancho = $4, alto = $5, material = $6
       WHERE id_compuerta = $7
       RETURNING *`,
      [
        estado_actual || compuertaResult.rows[0].estado_actual,
        porcentaje_apertura !== undefined ? porcentaje_apertura : compuertaResult.rows[0].porcentaje_apertura,
        caudal_diseno !== undefined ? caudal_diseno : compuertaResult.rows[0].caudal_diseno,
        ancho !== undefined ? ancho : compuertaResult.rows[0].ancho,
        alto !== undefined ? alto : compuertaResult.rows[0].alto,
        material !== undefined ? material : compuertaResult.rows[0].material,
        id,
      ]
    );

    // Registrar auditoría
    await registrarAuditoria(
      req.user.id_usuario,
      "actualizar_compuerta",
      `Compuerta actualizada (ID: ${id})`,
      true
    );

    logger.info(`Compuerta actualizada: ${id} por usuario ${req.user.id_usuario}`);

    res.json({
      success: true,
      message: "Compuerta actualizada exitosamente",
      data: result.rows[0],
    });
  })
);

/**
 * @swagger
 * /api/compuertas/{id}:
 *   delete:
 *     summary: Eliminar compuerta
 *     tags: [Compuertas]
 *     security:
 *       - bearerAuth: []
 */
router.delete(
  "/:id",
  authenticateToken,
  requirePermission(PERMISOS.ELIMINAR_ESTACION),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    // Verificar que la compuerta existe
    const compuertaResult = await pool.query(
      "SELECT id_estacion FROM compuerta WHERE id_compuerta = $1",
      [id]
    );

    if (compuertaResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Compuerta no encontrada",
      });
    }

    const idEstacion = compuertaResult.rows[0].id_estacion;

    // Verificar si hay comandos asociados
    const comandosResult = await pool.query(
      "SELECT COUNT(*) as total FROM comando WHERE id_compuerta = $1",
      [id]
    );

    const totalComandos = parseInt(comandosResult.rows[0].total);

    if (totalComandos > 0) {
      return res.status(400).json({
        success: false,
        message: `No se puede eliminar la compuerta. Tiene ${totalComandos} comando(s) asociado(s)`,
      });
    }

    // Eliminar compuerta
    await pool.query("DELETE FROM compuerta WHERE id_compuerta = $1", [id]);

    // Registrar auditoría
    await registrarAuditoria(
      req.user.id_usuario,
      "eliminar_compuerta",
      `Compuerta eliminada (ID: ${id}) de estación ${idEstacion}`,
      true
    );

    logger.info(`Compuerta eliminada: ${id} por usuario ${req.user.id_usuario}`);

    res.json({
      success: true,
      message: "Compuerta eliminada exitosamente",
    });
  })
);

/**
 * @swagger
 * /api/compuertas/{id}/toggle-status:
 *   patch:
 *     summary: Cambiar estado de compuerta (abierta/cerrada)
 *     tags: [Compuertas]
 *     security:
 *       - bearerAuth: []
 */
router.patch(
  "/:id/toggle-status",
  authenticateToken,
  requirePermission(PERMISOS.CONTROLAR_COMPUERTAS),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    // Obtener estado actual
    const result = await pool.query(
      "SELECT estado_actual FROM compuerta WHERE id_compuerta = $1",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Compuerta no encontrada",
      });
    }

    const estadoActual = result.rows[0].estado_actual;
    const nuevoEstado = estadoActual === "abierta" ? "cerrada" : "abierta";
    const nuevoPorcentaje = nuevoEstado === "abierta" ? 100 : 0;

    await pool.query(
      "UPDATE compuerta SET estado_actual = $1, porcentaje_apertura = $2 WHERE id_compuerta = $3",
      [nuevoEstado, nuevoPorcentaje, id]
    );

    // Registrar auditoría
    await registrarAuditoria(
      req.user.id_usuario,
      "toggle_compuerta",
      `Compuerta ${id} ${nuevoEstado === "abierta" ? "abierta" : "cerrada"}`,
      true
    );

    logger.info(
      `Compuerta ${id} ${nuevoEstado} por usuario ${req.user.id_usuario}`
    );

    res.json({
      success: true,
      message: `Compuerta ${nuevoEstado} exitosamente`,
      data: { estado_actual: nuevoEstado, porcentaje_apertura: nuevoPorcentaje },
    });
  })
);

/**
 * @swagger
 * /api/compuertas/{id}/comando:
 *   post:
 *     summary: Enviar comando a una compuerta
 *     tags: [Compuertas]
 *     security:
 *       - bearerAuth: []
 */
router.post(
  "/:id/comando",
  authenticateToken,
  requirePermission(PERMISOS.CONTROLAR_COMPUERTAS),
  commandLimiter,
  comandoValidators.create,
  auditMiddleware(ACCIONES_AUDITORIA.COMANDO_COMPUERTA),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { tipo_comando, parametro, id_usuario } = req.body;

    // Verificar que la compuerta existe
    const compuertaResult = await pool.query(
      "SELECT id_estacion FROM compuerta WHERE id_compuerta = $1",
      [id]
    );

    if (compuertaResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Compuerta no encontrada",
      });
    }

    const result = await pool.query(
      `INSERT INTO comando (id_compuerta, id_usuario, tipo_comando, parametro, estado)
       VALUES ($1, $2, $3, $4, 'pendiente')
       RETURNING id_comando`,
      [id, id_usuario, tipo_comando, parametro || "0"]
    );

    const id_comando = result.rows[0].id_comando;

    const mensaje = JSON.stringify({
      id_comando,
      compuerta: id,
      tipo: tipo_comando,
      parametro: parametro || "0",
      timestamp: new Date().toISOString(),
    });

    mqttClient.publish(`riego/estacion${id}/comando`, mensaje);

    // Registrar auditoría
    await registrarAuditoria(
      id_usuario,
      "enviar_comando",
      `Comando ${tipo_comando} enviado a compuerta ${id}`,
      true
    );

    logger.info(
      `Comando ${tipo_comando} enviado a compuerta ${id} por usuario ${id_usuario}`
    );

    res.json({
      success: true,
      message: "Comando enviado exitosamente",
      data: { id_comando },
    });
  })
);

module.exports = router;
