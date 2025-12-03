-- ================================================
-- CREAR TABLAS FALTANTES PARA EL SISTEMA STA-SB
-- ================================================

-- Tabla de refresh tokens para autenticación
CREATE TABLE IF NOT EXISTS refresh_token (
    id_token SERIAL PRIMARY KEY,
    id_usuario INTEGER NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
    token VARCHAR(500) UNIQUE NOT NULL,
    expira_en TIMESTAMP NOT NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_refresh_token_usuario ON refresh_token(id_usuario);
CREATE INDEX IF NOT EXISTS idx_refresh_token_token ON refresh_token(token);

-- Tabla de auditoría para registro de acciones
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

CREATE INDEX IF NOT EXISTS idx_auditoria_usuario ON auditoria(id_usuario);
CREATE INDEX IF NOT EXISTS idx_auditoria_fecha ON auditoria(fecha_accion);
CREATE INDEX IF NOT EXISTS idx_auditoria_accion ON auditoria(accion);

-- Tabla de reportes DGA
CREATE TABLE IF NOT EXISTS reporte_dga (
    id_reporte SERIAL PRIMARY KEY,
    mes INTEGER NOT NULL,
    ano INTEGER NOT NULL,
    fecha_generacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    archivo_pdf VARCHAR(500),
    archivo_excel VARCHAR(500),
    datos_reporte JSONB,
    estado VARCHAR(50) DEFAULT 'generado',
    UNIQUE(mes, ano)
);

CREATE INDEX IF NOT EXISTS idx_reporte_dga_fecha ON reporte_dga(ano, mes);

-- Verificar si existen las tablas rol y crear si no existen
CREATE TABLE IF NOT EXISTS rol (
    id_rol SERIAL PRIMARY KEY,
    nombre_rol VARCHAR(50) UNIQUE NOT NULL,
    descripcion TEXT,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insertar roles si no existen
INSERT INTO rol (nombre_rol, descripcion) VALUES
    ('administrador', 'Acceso completo al sistema, puede gestionar usuarios y configuraciones'),
    ('operador', 'Puede monitorear y controlar dispositivos, generar reportes'),
    ('visualizador', 'Solo puede visualizar datos y estadísticas')
ON CONFLICT (nombre_rol) DO NOTHING;

-- Agregar columnas faltantes a la tabla usuario si no existen
DO $$
BEGIN
    -- Agregar columna activo si no existe
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name='usuario' AND column_name='activo') THEN
        ALTER TABLE usuario ADD COLUMN activo BOOLEAN DEFAULT true;
    END IF;

    -- Agregar columna fecha_creacion si no existe
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name='usuario' AND column_name='fecha_creacion') THEN
        ALTER TABLE usuario ADD COLUMN fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
    END IF;

    -- Agregar columna ultimo_acceso si no existe
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_name='usuario' AND column_name='ultimo_acceso') THEN
        ALTER TABLE usuario ADD COLUMN ultimo_acceso TIMESTAMP;
    END IF;
END $$;

-- Mostrar resumen
SELECT 'Tablas creadas exitosamente!' as mensaje;

-- Verificar tablas creadas
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('refresh_token', 'auditoria', 'reporte_dga', 'rol')
ORDER BY table_name;
