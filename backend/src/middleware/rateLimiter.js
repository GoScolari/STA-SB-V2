const rateLimit = require("express-rate-limit");
const logger = require("../utils/logger");

/**
 * Rate limiter general para API
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100, // Límite de 100 requests por ventana
  message: {
    success: false,
    message: "Demasiadas solicitudes desde esta IP, por favor intenta más tarde.",
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn(`Rate limit excedido desde IP: ${req.ip}`);
    res.status(429).json({
      success: false,
      message: "Demasiadas solicitudes, por favor intenta más tarde.",
    });
  },
});

/**
 * Rate limiter estricto para autenticación
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 5, // Límite de 5 intentos de login
  message: {
    success: false,
    message: "Demasiados intentos de inicio de sesión, por favor intenta más tarde.",
  },
  skipSuccessfulRequests: true, // No contar requests exitosos
  handler: (req, res) => {
    logger.warn(
      `Demasiados intentos de login desde IP: ${req.ip}, Email: ${req.body.email}`
    );
    res.status(429).json({
      success: false,
      message: "Demasiados intentos de inicio de sesión. Intenta en 15 minutos.",
    });
  },
});

/**
 * Rate limiter para comandos críticos (compuertas, bombas)
 */
const commandLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 10, // Máximo 10 comandos por minuto
  message: {
    success: false,
    message: "Demasiados comandos enviados, por favor espera un momento.",
  },
  handler: (req, res) => {
    logger.warn(
      `Límite de comandos excedido - Usuario: ${req.user?.id}, IP: ${req.ip}`
    );
    res.status(429).json({
      success: false,
      message: "Demasiados comandos en poco tiempo. Espera 1 minuto.",
    });
  },
});

/**
 * Rate limiter para reportes (operaciones costosas)
 */
const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hora
  max: 20, // Máximo 20 reportes por hora
  message: {
    success: false,
    message: "Límite de generación de reportes alcanzado.",
  },
  handler: (req, res) => {
    logger.warn(
      `Límite de reportes excedido - Usuario: ${req.user?.id}, IP: ${req.ip}`
    );
    res.status(429).json({
      success: false,
      message: "Has generado demasiados reportes. Intenta en 1 hora.",
    });
  },
});

module.exports = {
  apiLimiter,
  authLimiter,
  commandLimiter,
  reportLimiter,
};
