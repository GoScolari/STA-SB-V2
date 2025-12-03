const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

/**
 * Utilidades de seguridad
 */
class SecurityUtils {
  /**
   * Hash de contraseña con bcrypt
   */
  static async hashPassword(password) {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
  }

  /**
   * Comparar contraseña con hash
   */
  static async comparePassword(password, hash) {
    return bcrypt.compare(password, hash);
  }

  /**
   * Generar JWT token
   */
  static generateToken(payload, expiresIn = "24h") {
    return jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn,
      issuer: "STA-SB",
    });
  }

  /**
   * Verificar JWT token
   */
  static verifyToken(token) {
    try {
      return jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      throw new Error("Token inválido o expirado");
    }
  }

  /**
   * Generar token de refresh
   */
  static generateRefreshToken() {
    return crypto.randomBytes(64).toString("hex");
  }

  /**
   * Sanitizar datos para prevenir XSS
   */
  static sanitizeInput(input) {
    if (typeof input !== "string") return input;

    return input
      .replace(/[<>]/g, "") // Eliminar < y >
      .replace(/javascript:/gi, "") // Eliminar javascript:
      .replace(/on\w+=/gi, "") // Eliminar event handlers
      .trim();
  }

  /**
   * Validar fortaleza de contraseña
   */
  static validatePasswordStrength(password) {
    const minLength = 8;
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumbers = /\d/.test(password);
    const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

    const errors = [];

    if (password.length < minLength) {
      errors.push(`La contraseña debe tener al menos ${minLength} caracteres`);
    }
    if (!hasUpperCase) {
      errors.push("La contraseña debe contener al menos una mayúscula");
    }
    if (!hasLowerCase) {
      errors.push("La contraseña debe contener al menos una minúscula");
    }
    if (!hasNumbers) {
      errors.push("La contraseña debe contener al menos un número");
    }
    if (!hasSpecialChar) {
      errors.push("La contraseña debe contener al menos un carácter especial");
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Generar código de verificación
   */
  static generateVerificationCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Encriptar datos sensibles
   */
  static encrypt(text) {
    const algorithm = "aes-256-cbc";
    const key = crypto
      .createHash("sha256")
      .update(process.env.ENCRYPTION_KEY || "default-key")
      .digest();
    const iv = crypto.randomBytes(16);

    const cipher = crypto.createCipheriv(algorithm, key, iv);
    let encrypted = cipher.update(text, "utf8", "hex");
    encrypted += cipher.final("hex");

    return `${iv.toString("hex")}:${encrypted}`;
  }

  /**
   * Desencriptar datos
   */
  static decrypt(encryptedText) {
    const algorithm = "aes-256-cbc";
    const key = crypto
      .createHash("sha256")
      .update(process.env.ENCRYPTION_KEY || "default-key")
      .digest();

    const [ivHex, encrypted] = encryptedText.split(":");
    const iv = Buffer.from(ivHex, "hex");

    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    let decrypted = decipher.update(encrypted, "hex", "utf8");
    decrypted += decipher.final("utf8");

    return decrypted;
  }
}

module.exports = SecurityUtils;
