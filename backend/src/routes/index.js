// Routes index - fixed estado column issue
const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const { queryApi, bucket } = require("../config/influx");
const mqttClient = require("../config/mqtt");

// ============ IMPORTAR NUEVAS RUTAS ============
const authRoutes = require("./auth.routes");
const estacionesRoutes = require("./estaciones.routes");
const sensoresRoutes = require("./sensores.routes");
const compuertasRoutes = require("./compuertas.routes");
const usuariosRoutes = require("./usuarios.routes");
const reportesRoutes = require("./reportes.routes");

// ============ IMPORTAR MIDDLEWARES ============
const { authenticateToken } = require("../middleware/auth");
const { requirePermission, PERMISOS, requireRole, ROLES } = require("../middleware/rbac");
const {
  comandoValidators,
  alertaValidators,
  lecturaValidators,
} = require("../middleware/validator");
const { auditMiddleware, ACCIONES_AUDITORIA } = require("../middleware/audit");
const { commandLimiter, reportLimiter } = require("../middleware/rateLimiter");
const { asyncHandler } = require("../middleware/errorHandler");
const logger = require("../utils/logger");

// ============ SERVICIOS ============
const influxWriter = require("../services/influxWriter");
const alertService = require("../services/alertService");
const reportGenerator = require("../services/reportGenerator");
const dgaCompliance = require("../services/dgaCompliance");

// ============ USAR RUTAS MODULARES ============
router.use("/auth", authRoutes);
router.use("/estaciones", estacionesRoutes);
router.use("/sensores", sensoresRoutes);
router.use("/compuertas", compuertasRoutes);
router.use("/usuarios", usuariosRoutes);
router.use("/reportes", reportesRoutes);

// ============ LEGACY ROUTES ============
// Las rutas modulares completas están en archivos separados:
// - estaciones.routes.js
// - sensores.routes.js
// - compuertas.routes.js
// - usuarios.routes.js
// - reportes.routes.js

// ============ ALERTAS ============

/**
 * @swagger
 * /api/alertas:
 *   get:
 *     summary: Obtener últimas alertas
 *     tags: [Alertas]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 100
 *       - in: query
 *         name: severidad
 *         schema:
 *           type: string
 *           enum: [baja, media, alta, critica]
 *     responses:
 *       200:
 *         description: Lista de alertas
 */
router.get("/alertas", authenticateToken, requirePermission(PERMISOS.VER_ESTACIONES), alertaValidators.query, async (req, res) => {
  try {
    const { limit = 100, severidad } = req.query;

    let query = `
            SELECT a.*, e.nombre_estacion, s.tipo_sensor
            FROM alerta a
            JOIN estacion e ON a.id_estacion = e.id_estacion
            JOIN sensor s ON a.id_sensor = s.id_sensor
        `;

    const params = [];
    if (severidad) {
      query += " WHERE a.severidad = $1";
      params.push(severidad);
    }

    query += ` ORDER BY a.fecha_alerta DESC LIMIT $${params.length + 1}`;
    params.push(limit);

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /api/alertas/{id}/notificar:
 *   put:
 *     summary: Marcar alerta como notificada
 *     tags: [Alertas]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Alerta actualizada
 */
router.put("/alertas/:id/notificar", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      "UPDATE alerta SET notificacion = true WHERE id_alerta = $1",
      [id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /api/alertas/{id}/resolver:
 *   put:
 *     summary: Marcar alerta como resuelta
 *     tags: [Alertas]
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
 *         description: Alerta resuelta
 *       404:
 *         description: Alerta no encontrada
 */
router.put(
  "/alertas/:id/resolver",
  authenticateToken,
  requirePermission(PERMISOS.VER_ESTACIONES),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const id_usuario = req.user.id_usuario;

    // Verificar que la alerta existe
    const alertaResult = await pool.query(
      "SELECT * FROM alerta WHERE id_alerta = $1",
      [id]
    );

    if (alertaResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Alerta no encontrada",
      });
    }

    const alerta = alertaResult.rows[0];

    // Verificar si ya está resuelta
    if (alerta.resuelto) {
      return res.status(400).json({
        success: false,
        message: "La alerta ya ha sido resuelta",
      });
    }

    // Marcar como resuelta
    await pool.query(
      `UPDATE alerta
       SET resuelto = true, fecha_resolucion = NOW(), id_usuario_resuelto = $1
       WHERE id_alerta = $2`,
      [id_usuario, id]
    );

    // Registrar auditoría
    await require("../services/auditService").registrarAuditoria(
      id_usuario,
      "resolver_alerta",
      `Alerta ${id} resuelta - Severidad: ${alerta.severidad}`,
      true
    );

    logger.info(
      `Alerta ${id} resuelta por usuario ${id_usuario}`
    );

    res.json({
      success: true,
      message: "Alerta resuelta exitosamente",
      data: {
        id_alerta: id,
        resuelto: true,
        fecha_resolucion: new Date(),
        id_usuario_resuelto: id_usuario,
      },
    });
  })
);

// ============ COMANDOS ============

/**
 * @swagger
 * /api/comandos:
 *   get:
 *     summary: Obtener historial de comandos
 *     tags: [Comandos]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 100
 *       - in: query
 *         name: estado
 *         schema:
 *           type: string
 *           enum: [pendiente, completado, fallido, timeout]
 *     responses:
 *       200:
 *         description: Lista de comandos
 */
router.get("/comandos", authenticateToken, async (req, res) => {
  try {
    const { limit = 100, estado } = req.query;

    let query = `
            SELECT c.*, comp.id_estacion, u.nombre_usuario
            FROM comando c
            JOIN compuerta comp ON c.id_compuerta = comp.id_compuerta
            LEFT JOIN usuario u ON c.id_usuario = u.id_usuario
        `;

    const params = [];
    if (estado) {
      query += " WHERE c.estado = $1";
      params.push(estado);
    }

    query += ` ORDER BY c.fecha_emision DESC LIMIT $${params.length + 1}`;
    params.push(limit);

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ LECTURAS (INFLUXDB) ============

/**
 * @swagger
 * /api/lecturas:
 *   get:
 *     summary: Obtener últimas lecturas
 *     tags: [Lecturas]
 *     responses:
 *       200:
 *         description: Últimas lecturas por sensor
 */
router.get("/lecturas", authenticateToken, requirePermission(PERMISOS.VER_ESTACIONES), async (req, res) => {
  try {
    const query = `
            from(bucket: "${bucket}")
            |> range(start: -1h)
            |> filter(fn: (r) => r._measurement == "lecturas")
            |> filter(fn: (r) => r._field == "valor_medida")
            |> last()
        `;

    const data = [];
    await queryApi.queryRows(query, {
      next(row, tableMeta) {
        const o = tableMeta.toObject(row);
        data.push({
          estacion: o.id_estacion,
          tipo_sensor: o.tipo_sensor,
          valor: o._value,
          timestamp: o._time,
        });
      },
      error(error) {
        res.status(500).json({ error: error.message });
      },
      complete() {
        res.json(data);
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /api/lecturas/{estacionId}:
 *   get:
 *     summary: Obtener lecturas de una estación
 *     tags: [Lecturas]
 *     parameters:
 *       - in: path
 *         name: estacionId
 *         required: true
 *         schema:
 *           type: integer
 *       - in: query
 *         name: rango
 *         schema:
 *           type: string
 *           default: 1h
 *         description: Rango de tiempo (1h, 6h, 24h, 7d)
 *     responses:
 *       200:
 *         description: Historial de lecturas
 */
router.get("/lecturas/:estacionId", authenticateToken, requirePermission(PERMISOS.VER_ESTACIONES), lecturaValidators.query, async (req, res) => {
  try {
    const { estacionId } = req.params;
    const { rango = "1h" } = req.query;

    const query = `
            from(bucket: "${bucket}")
            |> range(start: -${rango})
            |> filter(fn: (r) => r._measurement == "lecturas")
            |> filter(fn: (r) => r.id_estacion == "${estacionId}")
            |> filter(fn: (r) => r._field == "valor_medida")
        `;

    const data = [];
    await queryApi.queryRows(query, {
      next(row, tableMeta) {
        const o = tableMeta.toObject(row);
        data.push({
          tipo_sensor: o.tipo_sensor,
          valor: o._value,
          timestamp: o._time,
        });
      },
      error(error) {
        res.status(500).json({ error: error.message });
      },
      complete() {
        res.json(data);
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ USUARIOS ============

/**
 * @swagger
 * /api/usuarios:
 *   get:
 *     summary: Obtener todos los usuarios
 *     tags: [Usuarios]
 *     responses:
 *       200:
 *         description: Lista de usuarios
 */
router.get("/usuarios", authenticateToken, requirePermission(PERMISOS.VER_USUARIOS), async (req, res) => {
  try {
    const result = await pool.query(`
            SELECT u.id_usuario, u.nombre_usuario, u.email, u.activo, 
                   u.fecha_creacion, u.ultimo_acceso, r.nombre_rol
            FROM usuario u
            LEFT JOIN rol r ON u.id_rol = r.id_rol
            ORDER BY u.id_usuario
        `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ REPORTES ============

/**
 * @swagger
 * /api/reportes/diario:
 *   post:
 *     summary: Generar reporte diario en PDF
 *     tags: [Reportes]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fecha:
 *                 type: string
 *                 format: date
 *     responses:
 *       200:
 *         description: Reporte generado
 */
router.post(
  "/reportes/diario",
  authenticateToken,
  requirePermission(PERMISOS.GENERAR_REPORTES),
  reportLimiter,
  auditMiddleware(ACCIONES_AUDITORIA.GENERAR_REPORTE),
  asyncHandler(async (req, res) => {
    const { fecha } = req.body;
    const fechaReporte = fecha ? new Date(fecha) : new Date();

    const resultado = await reportGenerator.generarReporteDiarioPDF(fechaReporte);

    logger.info(`Reporte diario generado por usuario ${req.user.id}`);

    res.json({
      success: true,
      message: "Reporte diario generado exitosamente",
      data: {
        filename: resultado.filename,
        filepath: resultado.filepath,
        fecha: fechaReporte,
      },
    });
  })
);

/**
 * @swagger
 * /api/reportes/exportar:
 *   post:
 *     summary: Exportar datos a Excel
 *     tags: [Reportes]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               desde:
 *                 type: string
 *                 format: date
 *               hasta:
 *                 type: string
 *                 format: date
 *     responses:
 *       200:
 *         description: Datos exportados
 */
router.post(
  "/reportes/exportar",
  authenticateToken,
  requirePermission(PERMISOS.EXPORTAR_DATOS),
  reportLimiter,
  auditMiddleware(ACCIONES_AUDITORIA.EXPORTAR_DATOS),
  asyncHandler(async (req, res) => {
    const { desde, hasta, estaciones, tiposDato } = req.body;

    const resultado = await reportGenerator.generarReporteExcel({
      desde: new Date(desde),
      hasta: new Date(hasta),
      estaciones,
      tiposDato,
    });

    logger.info(`Datos exportados a Excel por usuario ${req.user.id}`);

    res.json({
      success: true,
      message: "Datos exportados exitosamente",
      data: {
        filename: resultado.filename,
        filepath: resultado.filepath,
      },
    });
  })
);

// ============ CUMPLIMIENTO DGA ============

/**
 * @swagger
 * /api/dga/reporte-mensual:
 *   post:
 *     summary: Generar reporte mensual para DGA
 *     tags: [Cumplimiento DGA]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               mes:
 *                 type: integer
 *               ano:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Reporte DGA generado
 */
router.post(
  "/dga/reporte-mensual",
  authenticateToken,
  requireRole(ROLES.ADMINISTRADOR),
  asyncHandler(async (req, res) => {
    const { mes, ano } = req.body;

    const reporte = await dgaCompliance.generarReporteMensual(mes, ano);

    logger.info(`Reporte DGA ${mes}/${ano} generado por usuario ${req.user.id}`);

    res.json({
      success: true,
      message: "Reporte DGA generado exitosamente",
      data: reporte,
    });
  })
);

/**
 * @swagger
 * /api/dga/verificar-cumplimiento:
 *   get:
 *     summary: Verificar cumplimiento normativo DGA
 *     tags: [Cumplimiento DGA]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Estado de cumplimiento
 */
router.get(
  "/dga/verificar-cumplimiento",
  authenticateToken,
  requireRole(ROLES.ADMINISTRADOR),
  asyncHandler(async (req, res) => {
    const retencion = await dgaCompliance.verificarRetencionDatos();

    res.json({
      success: true,
      data: {
        retencion_datos: retencion,
        normativa: "RES-DGA-2018-001",
        fecha_verificacion: new Date(),
      },
    });
  })
);

// ============ ESTADÍSTICAS Y ANALÍTICAS ============

/**
 * @swagger
 * /api/estadisticas/alertas:
 *   get:
 *     summary: Obtener estadísticas de alertas
 *     tags: [Estadísticas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: desde
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: hasta
 *         schema:
 *           type: string
 *           format: date
 *     responses:
 *       200:
 *         description: Estadísticas de alertas
 */
router.get(
  "/estadisticas/alertas",
  authenticateToken,
  requirePermission(PERMISOS.VER_ESTADISTICAS),
  asyncHandler(async (req, res) => {
    const { desde, hasta } = req.query;

    const estadisticas = await alertService.obtenerEstadisticasAlertas({
      desde: desde ? new Date(desde) : null,
      hasta: hasta ? new Date(hasta) : null,
    });

    res.json({
      success: true,
      data: estadisticas,
    });
  })
);

/**
 * @swagger
 * /api/estadisticas/resumen:
 *   get:
 *     summary: Obtener resumen general del sistema
 *     tags: [Estadísticas]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Resumen general
 */
router.get(
  "/estadisticas/resumen",
  authenticateToken,
  requirePermission(PERMISOS.VER_ESTADISTICAS),
  asyncHandler(async (req, res) => {
    // Obtener resumen general
    const [estaciones, sensores, alertasActivas, comandosHoy] = await Promise.all([
      pool.query("SELECT COUNT(*) as total FROM estacion"),
      pool.query("SELECT COUNT(*) as total FROM sensor"),
      pool.query(
        "SELECT COUNT(*) as total FROM alerta WHERE notificacion = false"
      ),
      pool.query(
        "SELECT COUNT(*) as total FROM comando WHERE DATE(fecha_emision) = CURRENT_DATE"
      ),
    ]);

    res.json({
      success: true,
      data: {
        estaciones_activas: parseInt(estaciones.rows[0].total),
        sensores_activos: parseInt(sensores.rows[0].total),
        alertas_pendientes: parseInt(alertasActivas.rows[0].total),
        comandos_hoy: parseInt(comandosHoy.rows[0].total),
        timestamp: new Date(),
      },
    });
  })
);

// ============ ROLES ============

/**
 * @swagger
 * /api/roles:
 *   get:
 *     summary: Obtener todos los roles
 *     tags: [Roles]
 *     security:
 *       - bearerAuth: []
 */
router.get(
  "/roles",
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
