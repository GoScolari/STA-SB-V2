-- ================================================
-- SCRIPT DE INICIALIZACIÓN DE BASE DE DATOS
-- Sistema de Telemetría - San Javier (STA-SB)
-- ================================================

-- Crear tablas faltantes para el sistema completo

-- Tabla de tokens de refresco
CREATE TABLE IF NOT EXISTS refresh_token (
    id_token SERIAL PRIMARY KEY,
    id_usuario INTEGER REFERENCES usuario(id_usuario) ON DELETE CASCADE,
    token VARCHAR(255) UNIQUE NOT NULL,
    expira_en TIMESTAMP NOT NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_refresh_token_usuario ON refresh_token(id_usuario);
CREATE INDEX idx_refresh_token_expiracion ON refresh_token(expira_en);

-- Tabla de auditoría
CREATE TABLE IF NOT EXISTS auditoria (
    id_auditoria SERIAL PRIMARY KEY,
    accion VARCHAR(100) NOT NULL,
    id_usuario INTEGER REFERENCES usuario(id_usuario),
    id_entidad INTEGER,
    tipo_entidad VARCHAR(50),
    detalles JSONB,
    ip VARCHAR(45),
    user_agent TEXT,
    exitoso BOOLEAN DEFAULT true,
    fecha_accion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_auditoria_usuario ON auditoria(id_usuario);
CREATE INDEX idx_auditoria_accion ON auditoria(accion);
CREATE INDEX idx_auditoria_fecha ON auditoria(fecha_accion DESC);

-- Tabla de reportes DGA
CREATE TABLE IF NOT EXISTS reporte_dga (
    id_reporte SERIAL PRIMARY KEY,
    periodo VARCHAR(20) NOT NULL,
    fecha_generacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    contenido JSONB NOT NULL,
    estado_envio VARCHAR(20) DEFAULT 'pendiente',
    fecha_envio TIMESTAMP,
    respuesta_dga TEXT
);

CREATE INDEX idx_reporte_dga_periodo ON reporte_dga(periodo);
CREATE INDEX idx_reporte_dga_estado ON reporte_dga(estado_envio);

-- Agregar columnas faltantes a tablas existentes si no existen

-- Agregar campo de fecha de resolución a alertas
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'alerta' AND column_name = 'fecha_resolucion'
    ) THEN
        ALTER TABLE alerta ADD COLUMN fecha_resolucion TIMESTAMP;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'alerta' AND column_name = 'resuelto_por'
    ) THEN
        ALTER TABLE alerta ADD COLUMN resuelto_por INTEGER REFERENCES usuario(id_usuario);
    END IF;
END $$;

-- Agregar última comunicación a estaciones
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'estacion' AND column_name = 'ultima_comunicacion'
    ) THEN
        ALTER TABLE estacion ADD COLUMN ultima_comunicacion TIMESTAMP;
    END IF;
END $$;

-- Agregar última lectura y actualización a sensores
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'sensor' AND column_name = 'ultima_lectura'
    ) THEN
        ALTER TABLE sensor ADD COLUMN ultima_lectura DECIMAL(10,4);
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'sensor' AND column_name = 'ultima_actualizacion'
    ) THEN
        ALTER TABLE sensor ADD COLUMN ultima_actualizacion TIMESTAMP;
    END IF;
END $$;

-- Agregar campos de control a compuertas
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'compuerta' AND column_name = 'posicion_actual'
    ) THEN
        ALTER TABLE compuerta ADD COLUMN posicion_actual INTEGER DEFAULT 0;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'compuerta' AND column_name = 'ultima_actualizacion'
    ) THEN
        ALTER TABLE compuerta ADD COLUMN ultima_actualizacion TIMESTAMP;
    END IF;
END $$;

-- Insertar roles si no existen
INSERT INTO rol (nombre_rol, descripcion)
VALUES
    ('administrador', 'Acceso completo al sistema'),
    ('operador', 'Puede monitorear y controlar dispositivos'),
    ('visualizador', 'Solo puede visualizar datos')
ON CONFLICT (nombre_rol) DO NOTHING;

-- Crear usuario administrador por defecto (contraseña: Admin123!)
-- IMPORTANTE: Cambiar esta contraseña en producción
INSERT INTO usuario (nombre_usuario, email, password_hash, id_rol, activo)
VALUES (
    'admin',
    'admin@sta-sb.cl',
    '$2a$10$YourHashedPasswordHere', -- Reemplazar con hash real
    (SELECT id_rol FROM rol WHERE nombre_rol = 'administrador'),
    true
)
ON CONFLICT (email) DO NOTHING;

-- ================================================
-- FUNCIONES Y TRIGGERS ÚTILES
-- ================================================

-- Función para actualizar timestamp de updated_at
CREATE OR REPLACE FUNCTION actualizar_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para estaciones (si tienen campo updated_at)
-- DROP TRIGGER IF EXISTS trigger_actualizar_estacion ON estacion;
-- CREATE TRIGGER trigger_actualizar_estacion
--     BEFORE UPDATE ON estacion
--     FOR EACH ROW
--     EXECUTE FUNCTION actualizar_timestamp();

-- Vista para obtener estado completo de estaciones
CREATE OR REPLACE VIEW vista_estado_estaciones AS
SELECT
    e.id_estacion,
    e.nombre_estacion,
    e.estado as estacion_activa,
    e.ultima_comunicacion,
    u.latitud,
    u.longitud,
    u.nombre_sector,
    COUNT(DISTINCT s.id_sensor) as total_sensores,
    COUNT(DISTINCT c.id_compuerta) as total_compuertas,
    COUNT(DISTINCT CASE WHEN a.notificacion = false THEN a.id_alerta END) as alertas_pendientes
FROM estacion e
LEFT JOIN ubicacion u ON e.id_ubicacion = u.id_ubicacion
LEFT JOIN sensor s ON e.id_estacion = s.id_estacion
LEFT JOIN compuerta c ON e.id_estacion = c.id_estacion
LEFT JOIN alerta a ON e.id_estacion = a.id_estacion
GROUP BY e.id_estacion, e.nombre_estacion, e.estado, e.ultima_comunicacion,
         u.latitud, u.longitud, u.nombre_sector;

-- ================================================
-- ÍNDICES ADICIONALES PARA OPTIMIZACIÓN
-- ================================================

CREATE INDEX IF NOT EXISTS idx_sensor_estacion ON sensor(id_estacion);
CREATE INDEX IF NOT EXISTS idx_compuerta_estacion ON compuerta(id_estacion);
CREATE INDEX IF NOT EXISTS idx_alerta_estacion ON alerta(id_estacion);
CREATE INDEX IF NOT EXISTS idx_alerta_notificacion ON alerta(notificacion);
CREATE INDEX IF NOT EXISTS idx_comando_fecha ON comando(fecha_emision DESC);
CREATE INDEX IF NOT EXISTS idx_comando_estado ON comando(estado);

-- ================================================
-- COMPLETADO
-- ================================================

SELECT 'Inicialización de base de datos completada exitosamente' as mensaje;
