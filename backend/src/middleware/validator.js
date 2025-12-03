const { body, param, query, validationResult } = require("express-validator");
const logger = require("../utils/logger");

/**
 * Middleware para manejar errores de validación
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    logger.warn(`Validación fallida: ${JSON.stringify(errors.array())}`);

    return res.status(400).json({
      success: false,
      message: "Errores de validación",
      errors: errors.array().map((err) => ({
        campo: err.path,
        mensaje: err.msg,
        valor: err.value,
      })),
    });
  }

  next();
};

/**
 * Validaciones para autenticación
 */
const authValidators = {
  login: [
    body("email")
      .trim()
      .isEmail()
      .withMessage("Email inválido")
      .normalizeEmail(),
    body("password")
      .notEmpty()
      .withMessage("La contraseña es requerida")
      .isLength({ min: 6 })
      .withMessage("La contraseña debe tener al menos 6 caracteres"),
    handleValidationErrors,
  ],

  register: [
    body("nombre_usuario")
      .trim()
      .notEmpty()
      .withMessage("El nombre de usuario es requerido")
      .isLength({ min: 3, max: 50 })
      .withMessage("El nombre debe tener entre 3 y 50 caracteres"),
    body("email")
      .trim()
      .isEmail()
      .withMessage("Email inválido")
      .normalizeEmail(),
    body("password")
      .notEmpty()
      .withMessage("La contraseña es requerida")
      .isLength({ min: 8 })
      .withMessage("La contraseña debe tener al menos 8 caracteres")
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
      .withMessage(
        "La contraseña debe contener mayúsculas, minúsculas, números y caracteres especiales"
      ),
    body("id_rol")
      .optional()
      .isInt({ min: 1 })
      .withMessage("ID de rol inválido"),
    handleValidationErrors,
  ],
};

/**
 * Validaciones para estaciones
 */
const estacionValidators = {
  create: [
    body("nombre_estacion")
      .trim()
      .notEmpty()
      .withMessage("El nombre de la estación es requerido")
      .isLength({ max: 100 })
      .withMessage("El nombre no puede exceder 100 caracteres"),
    body("descripcion")
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage("La descripción no puede exceder 500 caracteres"),
    body("id_ubicacion")
      .notEmpty()
      .withMessage("La ubicación es requerida")
      .isInt({ min: 1 })
      .withMessage("ID de ubicación inválido"),
    body("estado")
      .optional()
      .isBoolean()
      .withMessage("El estado debe ser true o false"),
    handleValidationErrors,
  ],

  update: [
    param("id").isInt({ min: 1 }).withMessage("ID de estación inválido"),
    body("nombre_estacion")
      .optional()
      .trim()
      .isLength({ max: 100 })
      .withMessage("El nombre no puede exceder 100 caracteres"),
    body("descripcion")
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage("La descripción no puede exceder 500 caracteres"),
    body("id_ubicacion")
      .optional()
      .isInt({ min: 1 })
      .withMessage("ID de ubicación inválido"),
    body("estado")
      .optional()
      .isBoolean()
      .withMessage("El estado debe ser true o false"),
    handleValidationErrors,
  ],

  getById: [
    param("id").isInt({ min: 1 }).withMessage("ID de estación inválido"),
    handleValidationErrors,
  ],
};

/**
 * Validaciones para sensores
 */
const sensorValidators = {
  create: [
    body("id_estacion")
      .notEmpty()
      .withMessage("La estación es requerida")
      .isInt({ min: 1 })
      .withMessage("ID de estación inválido"),
    body("tipo_sensor")
      .trim()
      .notEmpty()
      .withMessage("El tipo de sensor es requerido")
      .isIn(["nivel_agua", "temperatura", "caudal", "presion"])
      .withMessage(
        "Tipo de sensor inválido. Debe ser: nivel_agua, temperatura, caudal o presion"
      ),
    body("marca").optional().trim().isLength({ max: 50 }),
    body("modelo").optional().trim().isLength({ max: 50 }),
    body("unidad_medida")
      .optional()
      .trim()
      .isLength({ max: 20 })
      .withMessage("La unidad de medida no puede exceder 20 caracteres"),
    body("rango_min").optional().isFloat().withMessage("Rango mínimo inválido"),
    body("rango_max").optional().isFloat().withMessage("Rango máximo inválido"),
    handleValidationErrors,
  ],
};

/**
 * Validaciones para comandos de compuertas
 */
const comandoValidators = {
  create: [
    param("id").isInt({ min: 1 }).withMessage("ID de compuerta inválido"),
    body("tipo_comando")
      .trim()
      .notEmpty()
      .withMessage("El tipo de comando es requerido")
      .isIn(["abrir", "cerrar", "posicionar"])
      .withMessage(
        "Tipo de comando inválido. Debe ser: abrir, cerrar o posicionar"
      ),
    body("parametro")
      .optional()
      .isNumeric()
      .withMessage("El parámetro debe ser numérico"),
    body("id_usuario")
      .notEmpty()
      .withMessage("El ID de usuario es requerido")
      .isInt({ min: 1 })
      .withMessage("ID de usuario inválido"),
    handleValidationErrors,
  ],
};

/**
 * Validaciones para alertas
 */
const alertaValidators = {
  query: [
    query("limit")
      .optional()
      .isInt({ min: 1, max: 1000 })
      .withMessage("El límite debe estar entre 1 y 1000"),
    query("severidad")
      .optional()
      .isIn(["baja", "media", "alta", "critica"])
      .withMessage("Severidad inválida"),
    handleValidationErrors,
  ],
};

/**
 * Validaciones para lecturas de InfluxDB
 */
const lecturaValidators = {
  query: [
    param("estacionId")
      .optional()
      .isInt({ min: 1 })
      .withMessage("ID de estación inválido"),
    query("rango")
      .optional()
      .isIn(["1h", "6h", "12h", "24h", "7d", "30d"])
      .withMessage("Rango de tiempo inválido"),
    handleValidationErrors,
  ],
};

module.exports = {
  handleValidationErrors,
  authValidators,
  estacionValidators,
  sensorValidators,
  comandoValidators,
  alertaValidators,
  lecturaValidators,
};
