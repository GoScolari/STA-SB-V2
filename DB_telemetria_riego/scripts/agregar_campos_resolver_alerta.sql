-- Script para agregar campos de resolución a la tabla alerta
-- Sistema: STA-SB - Telemetría y Automatización
-- Fecha: 2025-12-01

-- Agregar campo resuelto (boolean)
ALTER TABLE alerta
ADD COLUMN IF NOT EXISTS resuelto BOOLEAN DEFAULT false;

-- Agregar campo fecha_resolucion (timestamp)
ALTER TABLE alerta
ADD COLUMN IF NOT EXISTS fecha_resolucion TIMESTAMP;

-- Agregar campo id_usuario_resuelto (foreign key a usuario)
ALTER TABLE alerta
ADD COLUMN IF NOT EXISTS id_usuario_resuelto INTEGER REFERENCES usuario(id_usuario);

-- Crear índice para consultas de alertas no resueltas
CREATE INDEX IF NOT EXISTS idx_alerta_resuelto ON alerta(resuelto);

-- Crear índice para consultas por usuario que resolvió
CREATE INDEX IF NOT EXISTS idx_alerta_usuario_resuelto ON alerta(id_usuario_resuelto);

-- Comentarios en columnas
COMMENT ON COLUMN alerta.resuelto IS 'Indica si la alerta ha sido resuelta por un usuario';
COMMENT ON COLUMN alerta.fecha_resolucion IS 'Fecha y hora en que se resolvió la alerta';
COMMENT ON COLUMN alerta.id_usuario_resuelto IS 'Usuario que resolvió la alerta';

-- Mostrar resultado
SELECT
    COUNT(*) as total_alertas,
    SUM(CASE WHEN resuelto = true THEN 1 ELSE 0 END) as alertas_resueltas,
    SUM(CASE WHEN resuelto = false OR resuelto IS NULL THEN 1 ELSE 0 END) as alertas_pendientes
FROM alerta;

-- Script completado
SELECT 'Campos de resolución agregados exitosamente a tabla alerta' as resultado;
