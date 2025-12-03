const pool = require("../config/db");
const logger = require("../utils/logger");

/**
 * Registrar acción de auditoría
 */
async function registrarAuditoria(id_usuario, accion, descripcion, exitoso = true) {
  try {
    // Si no existe la tabla auditoria, simplemente loguear
    await pool.query(
      `INSERT INTO auditoria (id_usuario, accion, descripcion, exitoso, fecha)
       VALUES ($1, $2, $3, $4, NOW())`,
      [id_usuario, accion, descripcion, exitoso]
    );
  } catch (error) {
    // Si falla (tabla no existe), solo loguear el evento
    logger.info(`[AUDIT] Usuario ${id_usuario} - ${accion}: ${descripcion} - Exitoso: ${exitoso}`);
  }
}

module.exports = {
  registrarAuditoria,
};
