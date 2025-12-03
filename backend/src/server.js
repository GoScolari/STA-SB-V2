const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./config/swagger");
const routes = require("./routes");
const { errorHandler, notFound } = require("./middleware/errorHandler");
const { apiLimiter } = require("./middleware/rateLimiter");
const logger = require("./utils/logger");
const mqttHandler = require("./services/mqttHandler");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const app = express();

// ============ CONFIGURACIÓN DE SEGURIDAD ============

// Helmet - Security headers según documento (líneas 576-601)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "fonts.googleapis.com"],
        fontSrc: ["'self'", "fonts.gstatic.com"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'", "wss:"],
        frameSrc: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    noSniff: true,
    xssFilter: true,
    hidePoweredBy: true,
  })
);

// CORS configuración
app.use(
  cors({
    origin: process.env.ALLOWED_ORIGINS?.split(",") || "*",
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Body parser con límite de tamaño
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Rate limiting general
app.use("/api/", apiLimiter);

// Logging de requests
app.use((req, res, next) => {
  logger.http(`${req.method} ${req.url} - ${req.ip}`);
  next();
});

// ============ CREAR DIRECTORIOS NECESARIOS ============

const directorios = ["logs", "reportes", "uploads"];

directorios.forEach((dir) => {
  const dirPath = path.join(__dirname, "..", dir);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    logger.info(`Directorio creado: ${dir}`);
  }
});

// ============ DOCUMENTACIÓN SWAGGER ============

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// ============ RUTAS ============

app.use("/api", routes);

// Ruta principal
app.get("/", (req, res) => {
  res.json({
    mensaje: "API Telemetría Riego - San Javier",
    documentacion: "/api-docs",
    version: "2.0.0",
    estado: "operativo",
    timestamp: new Date().toISOString(),
  });
});

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memoria: process.memoryUsage(),
  });
});

// ============ MANEJO DE ERRORES ============

// 404 - Ruta no encontrada
app.use(notFound);

// Error handler global
app.use(errorHandler);

// ============ INICIALIZAR MQTT ============

mqttHandler.inicializarMQTT();
logger.info("Sistema MQTT inicializado");

// ============ MANEJO DE SEÑALES DE CIERRE ============

const gracefulShutdown = async () => {
  logger.info("Cerrando servidor gracefully...");

  // Cerrar servidor HTTP
  server.close(() => {
    logger.info("Servidor HTTP cerrado");
  });

  // Aquí se podrían cerrar otras conexiones (MQTT, InfluxDB, etc.)
  process.exit(0);
};

process.on("SIGTERM", gracefulShutdown);
process.on("SIGINT", gracefulShutdown);

// Manejar errores no capturados
process.on("unhandledRejection", (reason, promise) => {
  logger.error(`Unhandled Rejection at: ${promise}, reason: ${reason}`);
});

process.on("uncaughtException", (error) => {
  logger.error(`Uncaught Exception: ${error.message}`);
  logger.error(error.stack);
  process.exit(1);
});

// ============ INICIAR SERVIDOR ============

const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, () => {
  console.log("========================================");
  console.log("🚀 SERVIDOR STA-SB INICIADO");
  console.log("========================================");
  console.log(`📡 Puerto: ${PORT}`);
  console.log(`📚 Swagger: http://localhost:${PORT}/api-docs`);
  console.log(`🔐 Seguridad: Helmet habilitado`);
  console.log(`🌐 CORS: Habilitado`);
  console.log(`📊 Rate Limiting: Activo`);
  console.log(`📝 Logging: Winston configurado`);
  console.log(`🔌 MQTT: Conectado y escuchando`);
  console.log("========================================");
  logger.info(`Servidor iniciado en puerto ${PORT}`);
});
