const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const { authenticateToken } = require("../middleware/auth");
const { requirePermission, PERMISOS } = require("../middleware/rbac");
const { asyncHandler } = require("../middleware/errorHandler");
const logger = require("../utils/logger");
const { registrarAuditoria } = require("../services/auditService");

/**
 * @swagger
 * /api/sensores:
 *   get:
 *     summary: Obtener todos los sensores
 *     tags: [Sensores]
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
      SELECT s.*, e.nombre_estacion
      FROM sensor s
      JOIN estacion e ON s.id_estacion = e.id_estacion
    `;

    const params = [];

    if (id_estacion) {
      query += " WHERE s.id_estacion = $1";
      params.push(id_estacion);
      query += ` ORDER BY s.id_sensor LIMIT $2 OFFSET $3`;
      params.push(limit, offset);
    } else {
      query += ` ORDER BY s.id_sensor LIMIT $1 OFFSET $2`;
      params.push(limit, offset);
    }

    const result = await pool.query(query, params);

    const countQuery = id_estacion
      ? "SELECT COUNT(*) FROM sensor WHERE id_estacion = $1"
      : "SELECT COUNT(*) FROM sensor";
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
 * /api/sensores/{id}:
 *   get:
 *     summary: Obtener un sensor por ID
 *     tags: [Sensores]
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
      `SELECT s.*, e.nombre_estacion
       FROM sensor s
       JOIN estacion e ON s.id_estacion = e.id_estacion
       WHERE s.id_sensor = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Sensor no encontrado",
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
 * /api/sensores:
 *   post:
 *     summary: Crear nuevo sensor
 *     tags: [Sensores]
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
      tipo_sensor,
      unidad_medida,
      rango_min,
      rango_max,
      umbral_inferior,
      umbral_superior,
      frecuencia_lectura,
    } = req.body;

    // Validaciones
    if (!id_estacion || !tipo_sensor || !unidad_medida) {
      return res.status(400).json({
        success: false,
        message: "Campos obligatorios: id_estacion, tipo_sensor, unidad_medida",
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

    // Insertar sensor
    const result = await pool.query(
      `INSERT INTO sensor
       (id_estacion, tipo_sensor, unidad_medida, rango_min, rango_max,
        umbral_inferior, umbral_superior, frecuencia_lectura, estado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'activo')
       RETURNING *`,
      [
        id_estacion,
        tipo_sensor,
        unidad_medida,
        rango_min || 0,
        rango_max || 100,
        umbral_inferior,
        umbral_superior,
        frecuencia_lectura || 60,
      ]
    );

    // Registrar auditoría
    await registrarAuditoria(
      req.user.id_usuario,
      "crear_sensor",
      `Sensor creado: ${tipo_sensor} en estación ${id_estacion}`,
      true
    );

    logger.info(
      `Sensor creado: ${tipo_sensor} por usuario ${req.user.id_usuario}`
    );

    res.status(201).json({
      success: true,
      message: "Sensor creado exitosamente",
      data: result.rows[0],
    });
  })
);

/**
 * @swagger
 * /api/sensores/{id}:
 *   put:
 *     summary: Actualizar sensor
 *     tags: [Sensores]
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
      tipo_sensor,
      unidad_medida,
      rango_min,
      rango_max,
      umbral_inferior,
      umbral_superior,
      frecuencia_lectura,
      estado,
    } = req.body;

    // Verificar que el sensor existe
    const sensorResult = await pool.query(
      "SELECT * FROM sensor WHERE id_sensor = $1",
      [id]
    );

    if (sensorResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Sensor no encontrado",
      });
    }

    // Actualizar sensor
    const result = await pool.query(
      `UPDATE sensor
       SET tipo_sensor = $1, unidad_medida = $2, rango_min = $3,
           rango_max = $4, umbral_inferior = $5, umbral_superior = $6,
           frecuencia_lectura = $7, estado = $8
       WHERE id_sensor = $9
       RETURNING *`,
      [
        tipo_sensor,
        unidad_medida,
        rango_min,
        rango_max,
        umbral_inferior,
        umbral_superior,
        frecuencia_lectura,
        estado || "activo",
        id,
      ]
    );

    // Registrar auditoría
    await registrarAuditoria(
      req.user.id_usuario,
      "actualizar_sensor",
      `Sensor actualizado: ${tipo_sensor} (ID: ${id})`,
      true
    );

    logger.info(`Sensor actualizado: ${id} por usuario ${req.user.id_usuario}`);

    res.json({
      success: true,
      message: "Sensor actualizado exitosamente",
      data: result.rows[0],
    });
  })
);

/**
 * @swagger
 * /api/sensores/{id}:
 *   delete:
 *     summary: Eliminar sensor
 *     tags: [Sensores]
 *     security:
 *       - bearerAuth: []
 */
router.delete(
  "/:id",
  authenticateToken,
  requirePermission(PERMISOS.ELIMINAR_ESTACION),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    // Verificar que el sensor existe
    const sensorResult = await pool.query(
      "SELECT tipo_sensor FROM sensor WHERE id_sensor = $1",
      [id]
    );

    if (sensorResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Sensor no encontrado",
      });
    }

    const tipoSensor = sensorResult.rows[0].tipo_sensor;

    // Eliminar sensor
    await pool.query("DELETE FROM sensor WHERE id_sensor = $1", [id]);

    // Registrar auditoría
    await registrarAuditoria(
      req.user.id_usuario,
      "eliminar_sensor",
      `Sensor eliminado: ${tipoSensor} (ID: ${id})`,
      true
    );

    logger.info(`Sensor eliminado: ${id} por usuario ${req.user.id_usuario}`);

    res.json({
      success: true,
      message: "Sensor eliminado exitosamente",
    });
  })
);

/**
 * @swagger
 * /api/sensores/{id}/toggle-status:
 *   patch:
 *     summary: Activar/Desactivar sensor
 *     tags: [Sensores]
 *     security:
 *       - bearerAuth: []
 */
router.patch(
  "/:id/toggle-status",
  authenticateToken,
  requirePermission(PERMISOS.EDITAR_ESTACION),
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    // Obtener estado actual
    const result = await pool.query(
      "SELECT estado, tipo_sensor FROM sensor WHERE id_sensor = $1",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Sensor no encontrado",
      });
    }

    const nuevoEstado = result.rows[0].estado === "activo" ? "inactivo" : "activo";
    const tipoSensor = result.rows[0].tipo_sensor;

    await pool.query("UPDATE sensor SET estado = $1 WHERE id_sensor = $2", [
      nuevoEstado,
      id,
    ]);

    // Registrar auditoría
    await registrarAuditoria(
      req.user.id_usuario,
      "toggle_sensor",
      `Sensor ${tipoSensor} ${nuevoEstado === "activo" ? "activado" : "desactivado"}`,
      true
    );

    logger.info(
      `Sensor ${id} ${nuevoEstado} por usuario ${req.user.id_usuario}`
    );

    res.json({
      success: true,
      message: `Sensor ${nuevoEstado} exitosamente`,
      data: { estado: nuevoEstado },
    });
  })
);

module.exports = router;
