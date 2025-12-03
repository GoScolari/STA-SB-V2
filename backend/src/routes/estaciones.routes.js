const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const { authenticateToken } = require("../middleware/auth");
const { requirePermission, PERMISOS } = require("../middleware/rbac");
const { estacionValidators } = require("../middleware/validator");
const { auditMiddleware, ACCIONES_AUDITORIA } = require("../middleware/audit");
const { asyncHandler } = require("../middleware/errorHandler");
const logger = require("../utils/logger");

/**
 * @swagger
 * /api/estaciones:
 *   get:
 *     summary: Obtener todas las estaciones
 *     tags: [Estaciones]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: activo
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Lista de estaciones
 */
router.get(
  "/",
  authenticateToken,
  requirePermission(PERMISOS.VER_ESTACIONES),
  asyncHandler(async (req, res) => {
    const { activo, limit = 50, offset = 0 } = req.query;

    let query = `
      SELECT e.*, u.nombre_sector, u.latitud, u.longitud
      FROM estacion e
      LEFT JOIN ubicacion u ON e.id_ubicacion = u.id_ubicacion
      WHERE 1=1
    `;

    const params = [];

    // Note: 'activo' filter removed as 'estado' column doesn't exist in current schema
    // if (activo !== undefined) {
    //   params.push(activo === "true");
    //   query += ` AND e.estado = $${params.length}`;
    // }

    query += ` ORDER BY e.id_estacion LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);

    // Obtener total de registros
    const countResult = await pool.query("SELECT COUNT(*) FROM estacion");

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
 * /api/estaciones/{id}:
 *   get:
 *     summary: Obtener una estación por ID
 *     tags: [Estaciones]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Datos de la estación
 */
router.get(
  "/:id",
  authenticateToken,
  requirePermission(PERMISOS.VER_ESTACIONES),
  estacionValidators.getById,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT e.*, u.nombre_sector, u.latitud, u.longitud
       FROM estacion e
       LEFT JOIN ubicacion u ON e.id_ubicacion = u.id_ubicacion
       WHERE e.id_estacion = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Estación no encontrada",
      });
    }

    // Obtener sensores de la estación
    const sensoresResult = await pool.query(
      "SELECT * FROM sensor WHERE id_estacion = $1",
      [id]
    );

    // Obtener compuertas de la estación
    const compuertasResult = await pool.query(
      "SELECT * FROM compuerta WHERE id_estacion = $1",
      [id]
    );

    res.json({
      success: true,
      data: {
        ...result.rows[0],
        sensores: sensoresResult.rows,
        compuertas: compuertasResult.rows,
      },
    });
  })
);

/**
 * @swagger
 * /api/estaciones:
 *   post:
 *     summary: Crear nueva estación
 *     tags: [Estaciones]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nombre_estacion:
 *                 type: string
 *               descripcion:
 *                 type: string
 *               id_ubicacion:
 *                 type: integer
 *               estado:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Estación creada
 */
router.post(
  "/",
  authenticateToken,
  requirePermission(PERMISOS.CREAR_ESTACION),
  estacionValidators.create,
  auditMiddleware(ACCIONES_AUDITORIA.CREAR_ESTACION),
  asyncHandler(async (req, res) => {
    const { nombre_estacion, descripcion, id_ubicacion, estado = true } = req.body;

    const result = await pool.query(
      `INSERT INTO estacion (nombre_estacion, descripcion, id_ubicacion, estado, fecha_instalacion)
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
       RETURNING *`,
      [nombre_estacion, descripcion, id_ubicacion, estado]
    );

    logger.info(`Estación creada: ${nombre_estacion} por usuario ${req.user.id}`);

    res.status(201).json({
      success: true,
      message: "Estación creada exitosamente",
      data: result.rows[0],
    });
  })
);

/**
 * @swagger
 * /api/estaciones/{id}:
 *   put:
 *     summary: Actualizar estación
 *     tags: [Estaciones]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nombre_estacion:
 *                 type: string
 *               descripcion:
 *                 type: string
 *               estado:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Estación actualizada
 */
router.put(
  "/:id",
  authenticateToken,
  requirePermission(PERMISOS.EDITAR_ESTACION),
  estacionValidators.update,
  auditMiddleware(ACCIONES_AUDITORIA.EDITAR_ESTACION),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { nombre_estacion, descripcion, id_ubicacion, estado } = req.body;

    // Verificar que existe
    const exists = await pool.query(
      "SELECT id_estacion FROM estacion WHERE id_estacion = $1",
      [id]
    );

    if (exists.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Estación no encontrada",
      });
    }

    // Construir query dinámicamente
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (nombre_estacion !== undefined) {
      updates.push(`nombre_estacion = $${paramCount++}`);
      values.push(nombre_estacion);
    }
    if (descripcion !== undefined) {
      updates.push(`descripcion = $${paramCount++}`);
      values.push(descripcion);
    }
    if (id_ubicacion !== undefined) {
      updates.push(`id_ubicacion = $${paramCount++}`);
      values.push(id_ubicacion);
    }
    if (estado !== undefined) {
      updates.push(`estado = $${paramCount++}`);
      values.push(estado);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No hay campos para actualizar",
      });
    }

    values.push(id);

    const result = await pool.query(
      `UPDATE estacion SET ${updates.join(", ")} WHERE id_estacion = $${paramCount} RETURNING *`,
      values
    );

    logger.info(`Estación ${id} actualizada por usuario ${req.user.id}`);

    res.json({
      success: true,
      message: "Estación actualizada exitosamente",
      data: result.rows[0],
    });
  })
);

/**
 * @swagger
 * /api/estaciones/{id}:
 *   delete:
 *     summary: Eliminar estación (soft delete)
 *     tags: [Estaciones]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Estación eliminada
 */
router.delete(
  "/:id",
  authenticateToken,
  requirePermission(PERMISOS.ELIMINAR_ESTACION),
  auditMiddleware(ACCIONES_AUDITORIA.ELIMINAR_ESTACION),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    // Verificar que existe
    const exists = await pool.query(
      "SELECT id_estacion FROM estacion WHERE id_estacion = $1",
      [id]
    );

    if (exists.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Estación no encontrada",
      });
    }

    // Soft delete - marcar como inactiva
    await pool.query("UPDATE estacion SET estado = false WHERE id_estacion = $1", [id]);

    logger.info(`Estación ${id} eliminada (soft delete) por usuario ${req.user.id}`);

    res.json({
      success: true,
      message: "Estación eliminada exitosamente",
    });
  })
);

/**
 * @swagger
 * /api/estaciones/{id}/estado:
 *   get:
 *     summary: Obtener estado en tiempo real de una estación
 *     tags: [Estaciones]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Estado de la estación
 */
router.get(
  "/:id/estado",
  authenticateToken,
  requirePermission(PERMISOS.VER_ESTACIONES),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    // Obtener estado de sensores
    const sensoresResult = await pool.query(
      `SELECT id_sensor, tipo_sensor, estado, ultima_lectura, ultima_actualizacion
       FROM sensor
       WHERE id_estacion = $1`,
      [id]
    );

    // Obtener estado de compuertas
    const compuertasResult = await pool.query(
      `SELECT id_compuerta, estado, posicion_actual, ultima_actualizacion
       FROM compuerta
       WHERE id_estacion = $1`,
      [id]
    );

    // Obtener alertas activas
    const alertasResult = await pool.query(
      `SELECT id_alerta, severidad, mensaje, fecha_alerta
       FROM alerta
       WHERE id_estacion = $1 AND notificacion = false
       ORDER BY fecha_alerta DESC
       LIMIT 10`,
      [id]
    );

    res.json({
      success: true,
      data: {
        sensores: sensoresResult.rows,
        compuertas: compuertasResult.rows,
        alertas: alertasResult.rows,
        timestamp: new Date(),
      },
    });
  })
);

module.exports = router;
