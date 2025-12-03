-- Script para crear tabla de auditoría
-- Sistema: STA-SB - Telemetría y Automatización
-- Fecha: 2025-12-01

-- Crear tabla de auditoría
CREATE TABLE IF NOT EXISTS auditoria (
    id_auditoria SERIAL PRIMARY KEY,
    id_usuario INTEGER REFERENCES usuario(id_usuario) ON DELETE SET NULL,
    accion VARCHAR(100) NOT NULL,
    descripcion TEXT,
    exitoso BOOLEAN DEFAULT true,
    fecha TIMESTAMP DEFAULT NOW(),
    ip_address VARCHAR(45),
    user_agent TEXT,
    detalles JSONB,
    CONSTRAINT auditoria_accion_check CHECK (char_length(accion) > 0)
);

-- Crear índices para optimizar consultas
CREATE INDEX IF NOT EXISTS idx_auditoria_fecha ON auditoria(fecha DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_usuario ON auditoria(id_usuario);
CREATE INDEX IF NOT EXISTS idx_auditoria_accion ON auditoria(accion);
CREATE INDEX IF NOT EXISTS idx_auditoria_exitoso ON auditoria(exitoso);

-- Crear índice GIN para búsquedas en JSONB
CREATE INDEX IF NOT EXISTS idx_auditoria_detalles ON auditoria USING GIN (detalles);

-- Comentarios en tabla y columnas
COMMENT ON TABLE auditoria IS 'Registro de auditoría de todas las acciones críticas del sistema';
COMMENT ON COLUMN auditoria.id_auditoria IS 'Identificador único del registro de auditoría';
COMMENT ON COLUMN auditoria.id_usuario IS 'Usuario que realizó la acción (NULL si es sistema o anónimo)';
COMMENT ON COLUMN auditoria.accion IS 'Tipo de acción realizada (login, crear_usuario, etc.)';
COMMENT ON COLUMN auditoria.descripcion IS 'Descripción detallada de la acción';
COMMENT ON COLUMN auditoria.exitoso IS 'Indica si la acción fue exitosa';
COMMENT ON COLUMN auditoria.fecha IS 'Fecha y hora de la acción';
COMMENT ON COLUMN auditoria.ip_address IS 'Dirección IP desde donde se realizó la acción';
COMMENT ON COLUMN auditoria.user_agent IS 'User agent del navegador o cliente';
COMMENT ON COLUMN auditoria.detalles IS 'Detalles adicionales en formato JSON';

-- Insertar datos de ejemplo (opcional)
INSERT INTO auditoria (id_usuario, accion, descripcion, exitoso, fecha) VALUES
(1, 'login_exitoso', 'Login desde IP: 192.168.1.100', true, NOW() - INTERVAL '1 hour'),
(1, 'crear_usuario', 'Usuario creado: operador2', true, NOW() - INTERVAL '30 minutes'),
(NULL, 'login_fallido', 'Intento fallido para email: test@test.com', false, NOW() - INTERVAL '15 minutes');

-- Mostrar resultado
SELECT
    COUNT(*) as total_registros,
    COUNT(DISTINCT id_usuario) as usuarios_distintos,
    COUNT(DISTINCT accion) as acciones_distintas
FROM auditoria;

-- Script completado
SELECT 'Tabla auditoria creada exitosamente' as resultado;
