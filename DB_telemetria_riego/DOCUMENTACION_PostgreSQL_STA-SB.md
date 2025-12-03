# DOCUMENTACIÓN BASE DE DATOS POSTGRESQL
## Sistema de Telemetría y Automatización San Javier (STA-SB)

**Proyecto:** STA-SB - Sistema de Telemetría y Automatización
**Estudiantes:** Gonzalo Scolari, Xavier Barrera
**Cliente:** OUA San Javier
**Empresa:** CEA Project SPA
**Fecha:** Noviembre 2025
**Versión PostgreSQL:** 18.1

---

## 📋 INFORMACIÓN GENERAL

### Conexión a la Base de Datos

```
Host: localhost
Puerto: 5555
Base de Datos: telemetria_riego
Usuario: telemetria
Password: telemetria
Esquema: public
```

### Comando de Conexión

```bash
psql -h localhost -p 5555 -U telemetria -d telemetria_riego
```

---

## 🏗️ ARQUITECTURA DE LA BASE DE DATOS

### Propósito

PostgreSQL almacena los **datos estructurados y configuraciones** del sistema de telemetría:
- Información de estaciones y sensores
- Configuración de usuarios y roles
- Registro de comandos y alertas
- Datos de ubicación geográfica
- Configuraciones del sistema

### Arquitectura Complementaria

- **PostgreSQL:** Datos estructurados, configuraciones, relaciones
- **InfluxDB:** Series temporales, lecturas de sensores en tiempo real

---

## 📊 MODELO ENTIDAD-RELACIÓN

### Diagrama de Relaciones

```
ubicacion (1) ──→ (N) estacion
                      │
                      ├──→ (N) sensor
                      │
                      └──→ (1) compuerta
                            │
                            └──→ (N) comando
                                    │
                                    └──← (N) usuario
                                            │
                                            ├──→ (N) sesion
                                            ├──→ (N) configuracion_alerta
                                            └──← (1) rol

sensor ──→ (N) alerta
configuracion_alerta ──→ (N) alerta
estacion ──→ (N) alerta
```

---

## 📁 TABLAS DE LA BASE DE DATOS

### Resumen de Tablas

| # | Tabla | Registros | Descripción | Estado |
|---|-------|-----------|-------------|--------|
| 1 | ubicacion | 30 | Sectores geográficos | ✅ Operativa |
| 2 | estacion | 30 | Estaciones de telemetría | ✅ Operativa |
| 3 | sensor | 90 | Sensores por estación | ✅ Operativa |
| 4 | compuerta | 30 | Compuertas controlables | ✅ Operativa |
| 5 | rol | 3 | Roles de usuario | ✅ Operativa |
| 6 | usuario | 1 | Usuarios del sistema | ✅ Operativa |
| 7 | alerta | 145 | Alertas generadas | ✅ Operativa |
| 8 | comando | 22 | Comandos ejecutados | ✅ Operativa |
| 9 | configuracion_alerta | 0 | Config. de alertas | ⚠️ Vacía |
| 10 | reporte | 0 | Reportes generados | ⚠️ Vacía |
| 11 | sesion | 0 | Sesiones JWT activas | ⚠️ Vacía |

**Total de registros:** 347 registros

---

## 📋 ESTRUCTURA DETALLADA DE TABLAS

### 1. Tabla: `ubicacion`

**Propósito:** Almacenar información geográfica de los sectores donde se ubican las estaciones.

**Estructura:**

| Columna | Tipo | Longitud | Nullable | Default | Descripción |
|---------|------|----------|----------|---------|-------------|
| id_ubicacion | INTEGER | - | NO | nextval | PK - Identificador único |
| nombre_sector | VARCHAR | 100 | NO | - | Nombre del sector |
| latitud | NUMERIC | - | YES | - | Coordenada latitud |
| longitud | NUMERIC | - | YES | - | Coordenada longitud |
| descripcion | TEXT | - | YES | - | Descripción del sector |

**Constraints:**
- **PRIMARY KEY:** `id_ubicacion`

**SQL de Creación:**

```sql
CREATE TABLE ubicacion (
    id_ubicacion SERIAL PRIMARY KEY,
    nombre_sector VARCHAR(100) NOT NULL,
    latitud NUMERIC,
    longitud NUMERIC,
    descripcion TEXT
);
```

**Datos de Ejemplo:**

```sql
SELECT * FROM ubicacion LIMIT 5;
```

| id | nombre_sector | latitud | longitud | descripcion |
|----|---------------|---------|----------|-------------|
| 1 | Sector 1 | -35.490000 | -71.690000 | Sector de riego 1 - Canal principal |
| 2 | Sector 2 | -35.480000 | -71.680000 | Sector de riego 2 - Canal principal |
| 3 | Sector 3 | -35.470000 | -71.670000 | Sector de riego 3 - Canal principal |

**Relaciones:**
- **1:N con `estacion`** - Una ubicación puede tener múltiples estaciones

**Índices Recomendados:**

```sql
CREATE INDEX idx_ubicacion_nombre ON ubicacion(nombre_sector);
CREATE INDEX idx_ubicacion_coords ON ubicacion(latitud, longitud);
```

---

### 2. Tabla: `estacion`

**Propósito:** Registrar las estaciones de telemetría instaladas en el sistema de canales.

**Estructura:**

| Columna | Tipo | Longitud | Nullable | Default | Descripción |
|---------|------|----------|----------|---------|-------------|
| id_estacion | INTEGER | - | NO | nextval | PK - Identificador único |
| id_ubicacion | INTEGER | - | YES | - | FK - Ubicación de la estación |
| nombre_estacion | VARCHAR | 100 | NO | - | Nombre de la estación |
| activa | BOOLEAN | - | YES | true | Estado de la estación |
| fecha_instalacion | TIMESTAMP | - | YES | - | Fecha de instalación |
| ultima_comunicacion | TIMESTAMP | - | YES | - | Última comunicación recibida |

**Constraints:**
- **PRIMARY KEY:** `id_estacion`
- **FOREIGN KEY:** `id_ubicacion` → `ubicacion(id_ubicacion)`

**SQL de Creación:**

```sql
CREATE TABLE estacion (
    id_estacion SERIAL PRIMARY KEY,
    id_ubicacion INTEGER REFERENCES ubicacion(id_ubicacion),
    nombre_estacion VARCHAR(100) NOT NULL,
    activa BOOLEAN DEFAULT true,
    fecha_instalacion TIMESTAMP,
    ultima_comunicacion TIMESTAMP
);
```

**Datos de Ejemplo:**

```sql
SELECT * FROM estacion LIMIT 5;
```

| id | id_ubicacion | nombre_estacion | activa | fecha_instalacion | ultima_comunicacion |
|----|--------------|-----------------|--------|-------------------|---------------------|
| 1 | 1 | Estacion 1 | true | 2025-11-27 20:35:27 | 2025-11-30 20:52:57 |
| 2 | 2 | Estacion 2 | true | 2025-11-27 20:35:27 | 2025-11-30 20:52:57 |
| 3 | 3 | Estacion 3 | true | 2025-11-27 20:35:27 | 2025-11-30 20:52:57 |

**Relaciones:**
- **N:1 con `ubicacion`** - Cada estación pertenece a una ubicación
- **1:N con `sensor`** - Una estación puede tener múltiples sensores
- **1:1 con `compuerta`** - Una estación tiene una compuerta
- **1:N con `alerta`** - Una estación puede generar múltiples alertas

**Índices Recomendados:**

```sql
CREATE INDEX idx_estacion_ubicacion ON estacion(id_ubicacion);
CREATE INDEX idx_estacion_activa ON estacion(activa);
CREATE INDEX idx_estacion_ultima_com ON estacion(ultima_comunicacion);
```

**Queries Útiles:**

```sql
-- Estaciones activas por ubicación
SELECT u.nombre_sector, COUNT(e.id_estacion) as total_estaciones
FROM ubicacion u
LEFT JOIN estacion e ON u.id_ubicacion = e.id_ubicacion
WHERE e.activa = true
GROUP BY u.nombre_sector;

-- Estaciones sin comunicación reciente (más de 1 hora)
SELECT id_estacion, nombre_estacion, ultima_comunicacion
FROM estacion
WHERE ultima_comunicacion < NOW() - INTERVAL '1 hour'
AND activa = true;
```

---

### 3. Tabla: `sensor`

**Propósito:** Registrar los sensores instalados en cada estación para medición de variables.

**Estructura:**

| Columna | Tipo | Longitud | Nullable | Default | Descripción |
|---------|------|----------|----------|---------|-------------|
| id_sensor | INTEGER | - | NO | nextval | PK - Identificador único |
| id_estacion | INTEGER | - | YES | - | FK - Estación a la que pertenece |
| tipo_sensor | VARCHAR | 50 | NO | - | Tipo: caudal, temperatura, nivel |
| unidad_medida | VARCHAR | 20 | NO | - | Unidad: L/s, °C, m |
| rango_min | DOUBLE PRECISION | - | YES | - | Valor mínimo del rango |
| rango_max | DOUBLE PRECISION | - | YES | - | Valor máximo del rango |
| fecha_calibracion | TIMESTAMP | - | YES | - | Última calibración |
| fecha_instalacion | TIMESTAMP | - | YES | - | Fecha de instalación |
| ultima_comunicacion | TIMESTAMP | - | YES | - | Última lectura recibida |

**Constraints:**
- **PRIMARY KEY:** `id_sensor`
- **FOREIGN KEY:** `id_estacion` → `estacion(id_estacion)`

**SQL de Creación:**

```sql
CREATE TABLE sensor (
    id_sensor SERIAL PRIMARY KEY,
    id_estacion INTEGER REFERENCES estacion(id_estacion),
    tipo_sensor VARCHAR(50) NOT NULL,
    unidad_medida VARCHAR(20) NOT NULL,
    rango_min DOUBLE PRECISION,
    rango_max DOUBLE PRECISION,
    fecha_calibracion TIMESTAMP,
    fecha_instalacion TIMESTAMP,
    ultima_comunicacion TIMESTAMP
);
```

**Tipos de Sensores:**

| Tipo | Unidad | Rango Min | Rango Max | Cantidad |
|------|--------|-----------|-----------|----------|
| caudal | L/s | 0 | 200 | 30 |
| temperatura | °C | -10 | 50 | 30 |
| nivel | m | 0 | 5 | 30 |

**Datos de Ejemplo:**

```sql
SELECT * FROM sensor WHERE id_estacion = 1;
```

| id | estacion | tipo | unidad | rango_min | rango_max |
|----|----------|------|--------|-----------|-----------|
| 1 | 1 | caudal | L/s | 0 | 200 |
| 2 | 1 | temperatura | °C | -10 | 50 |
| 3 | 1 | nivel | m | 0 | 5 |

**Relaciones:**
- **N:1 con `estacion`** - Cada sensor pertenece a una estación
- **1:N con `alerta`** - Un sensor puede generar múltiples alertas

**Índices Recomendados:**

```sql
CREATE INDEX idx_sensor_estacion ON sensor(id_estacion);
CREATE INDEX idx_sensor_tipo ON sensor(tipo_sensor);
CREATE INDEX idx_sensor_ultima_com ON sensor(ultima_comunicacion);
```

**Queries Útiles:**

```sql
-- Sensores por estación
SELECT e.nombre_estacion, 
       COUNT(CASE WHEN s.tipo_sensor = 'caudal' THEN 1 END) as caudal,
       COUNT(CASE WHEN s.tipo_sensor = 'temperatura' THEN 1 END) as temperatura,
       COUNT(CASE WHEN s.tipo_sensor = 'nivel' THEN 1 END) as nivel
FROM estacion e
LEFT JOIN sensor s ON e.id_estacion = s.id_estacion
GROUP BY e.nombre_estacion
ORDER BY e.id_estacion;

-- Sensores que requieren calibración (más de 6 meses)
SELECT s.id_sensor, e.nombre_estacion, s.tipo_sensor, s.fecha_calibracion
FROM sensor s
JOIN estacion e ON s.id_estacion = e.id_estacion
WHERE s.fecha_calibracion < NOW() - INTERVAL '6 months'
OR s.fecha_calibracion IS NULL;
```

---

### 4. Tabla: `compuerta`

**Propósito:** Registrar las compuertas controlables remotamente en cada estación.

**Estructura:**

| Columna | Tipo | Longitud | Nullable | Default | Descripción |
|---------|------|----------|----------|---------|-------------|
| id_compuerta | INTEGER | - | NO | nextval | PK - Identificador único |
| id_estacion | INTEGER | - | YES | - | FK - Estación a la que pertenece |
| estado_actual | VARCHAR | 20 | YES | - | Estado: abierta, cerrada, parcial |
| posicion_actual | INTEGER | - | YES | - | Posición en centímetros |
| finales_carrera | BOOLEAN | - | YES | false | Estado de finales de carrera |
| operativa | BOOLEAN | - | YES | true | Estado operativo |

**Constraints:**
- **PRIMARY KEY:** `id_compuerta`
- **FOREIGN KEY:** `id_estacion` → `estacion(id_estacion)`

**SQL de Creación:**

```sql
CREATE TABLE compuerta (
    id_compuerta SERIAL PRIMARY KEY,
    id_estacion INTEGER REFERENCES estacion(id_estacion),
    estado_actual VARCHAR(20),
    posicion_actual INTEGER,
    finales_carrera BOOLEAN DEFAULT false,
    operativa BOOLEAN DEFAULT true
);
```

**Estados Posibles:**
- `abierta`: Compuerta totalmente abierta
- `cerrada`: Compuerta totalmente cerrada
- `parcial`: Compuerta en posición intermedia

**Datos de Ejemplo:**

```sql
SELECT c.*, e.nombre_estacion 
FROM compuerta c
JOIN estacion e ON c.id_estacion = e.id_estacion
LIMIT 5;
```

**Relaciones:**
- **1:1 con `estacion`** - Cada compuerta pertenece a una estación
- **1:N con `comando`** - Una compuerta puede recibir múltiples comandos

**Índices Recomendados:**

```sql
CREATE INDEX idx_compuerta_estacion ON compuerta(id_estacion);
CREATE INDEX idx_compuerta_operativa ON compuerta(operativa);
CREATE INDEX idx_compuerta_estado ON compuerta(estado_actual);
```

**Queries Útiles:**

```sql
-- Estado de todas las compuertas
SELECT e.nombre_estacion, 
       c.estado_actual, 
       c.posicion_actual,
       c.operativa
FROM compuerta c
JOIN estacion e ON c.id_estacion = e.id_estacion
ORDER BY e.id_estacion;

-- Compuertas con problemas
SELECT e.nombre_estacion, c.*
FROM compuerta c
JOIN estacion e ON c.id_estacion = e.id_estacion
WHERE c.operativa = false OR c.finales_carrera = true;
```

---

### 5. Tabla: `rol`

**Propósito:** Definir los roles de usuario para control de acceso basado en roles (RBAC).

**Estructura:**

| Columna | Tipo | Longitud | Nullable | Default | Descripción |
|---------|------|----------|----------|---------|-------------|
| id_rol | INTEGER | - | NO | nextval | PK - Identificador único |
| nombre_rol | VARCHAR | 50 | NO | - | Nombre del rol (UNIQUE) |
| descripcion | TEXT | - | YES | - | Descripción del rol |

**Constraints:**
- **PRIMARY KEY:** `id_rol`
- **UNIQUE:** `nombre_rol`

**SQL de Creación:**

```sql
CREATE TABLE rol (
    id_rol SERIAL PRIMARY KEY,
    nombre_rol VARCHAR(50) UNIQUE NOT NULL,
    descripcion TEXT
);
```

**Roles Implementados:**

| id_rol | nombre_rol | descripcion |
|--------|------------|-------------|
| 1 | operador | Puede visualizar datos y operar compuertas |
| 2 | supervisor | Puede configurar alertas y generar reportes |
| 3 | administrador | Acceso completo al sistema |

**Permisos por Rol:**

| Funcionalidad | Operador | Supervisor | Administrador |
|---------------|----------|------------|---------------|
| Ver dashboard | ✅ | ✅ | ✅ |
| Ver datos sensores | ✅ | ✅ | ✅ |
| Controlar compuertas | ✅ | ✅ | ✅ |
| Configurar alertas | ❌ | ✅ | ✅ |
| Generar reportes | ❌ | ✅ | ✅ |
| Gestionar usuarios | ❌ | ❌ | ✅ |
| Configurar sistema | ❌ | ❌ | ✅ |

**Relaciones:**
- **1:N con `usuario`** - Un rol puede tener múltiples usuarios

**SQL de Inserción:**

```sql
INSERT INTO rol (nombre_rol, descripcion) VALUES
('operador', 'Puede visualizar datos y operar compuertas'),
('supervisor', 'Puede configurar alertas y generar reportes'),
('administrador', 'Acceso completo al sistema');
```

---

### 6. Tabla: `usuario`

**Propósito:** Almacenar información de usuarios del sistema con autenticación.

**Estructura:**

| Columna | Tipo | Longitud | Nullable | Default | Descripción |
|---------|------|----------|----------|---------|-------------|
| id_usuario | INTEGER | - | NO | nextval | PK - Identificador único |
| nombre_usuario | VARCHAR | 100 | NO | - | Nombre de usuario (UNIQUE) |
| password | VARCHAR | 255 | NO | - | Hash de contraseña |
| email | VARCHAR | 150 | NO | - | Email (UNIQUE) |
| id_rol | INTEGER | - | YES | - | FK - Rol del usuario |
| activo | BOOLEAN | - | YES | true | Usuario activo |
| fecha_creacion | TIMESTAMP | - | YES | CURRENT_TIMESTAMP | Fecha de creación |
| ultimo_acceso | TIMESTAMP | - | YES | - | Último acceso |
| intento_fallido | INTEGER | - | YES | 0 | Intentos fallidos de login |

**Constraints:**
- **PRIMARY KEY:** `id_usuario`
- **FOREIGN KEY:** `id_rol` → `rol(id_rol)`
- **UNIQUE:** `nombre_usuario`, `email`

**SQL de Creación:**

```sql
CREATE TABLE usuario (
    id_usuario SERIAL PRIMARY KEY,
    nombre_usuario VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    id_rol INTEGER REFERENCES rol(id_rol),
    activo BOOLEAN DEFAULT true,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso TIMESTAMP,
    intento_fallido INTEGER DEFAULT 0
);
```

**Usuario Actual:**

```sql
SELECT id_usuario, nombre_usuario, email, id_rol, activo, fecha_creacion
FROM usuario;
```

| id | nombre_usuario | email | id_rol | activo | fecha_creacion |
|----|----------------|-------|--------|--------|----------------|
| 1 | operador1 | operador1@telemetria.cl | 1 | true | 2025-11-29 22:37:01 |

**Relaciones:**
- **N:1 con `rol`** - Cada usuario tiene un rol
- **1:N con `sesion`** - Un usuario puede tener múltiples sesiones
- **1:N con `comando`** - Un usuario puede ejecutar múltiples comandos
- **1:N con `configuracion_alerta`** - Un usuario puede crear configuraciones de alerta
- **1:N con `reporte`** - Un usuario puede generar múltiples reportes

**Índices Recomendados:**

```sql
CREATE INDEX idx_usuario_rol ON usuario(id_rol);
CREATE INDEX idx_usuario_email ON usuario(email);
CREATE INDEX idx_usuario_activo ON usuario(activo);
```

**Queries Útiles:**

```sql
-- Usuarios por rol
SELECT r.nombre_rol, COUNT(u.id_usuario) as total_usuarios
FROM rol r
LEFT JOIN usuario u ON r.id_rol = u.id_rol
WHERE u.activo = true
GROUP BY r.nombre_rol;

-- Usuarios con múltiples intentos fallidos
SELECT nombre_usuario, email, intento_fallido, ultimo_acceso
FROM usuario
WHERE intento_fallido >= 3
AND activo = true;
```

**Seguridad:**
- Contraseñas almacenadas con hash (bcrypt recomendado)
- Bloqueo automático después de 5 intentos fallidos
- Sesiones con JWT con expiración

---

### 7. Tabla: `alerta`

**Propósito:** Registrar alertas generadas por el sistema basadas en valores de sensores.

**Estructura:**

| Columna | Tipo | Longitud | Nullable | Default | Descripción |
|---------|------|----------|----------|---------|-------------|
| id_alerta | INTEGER | - | NO | nextval | PK - Identificador único |
| id_estacion | INTEGER | - | YES | - | FK - Estación que generó la alerta |
| id_sensor | INTEGER | - | YES | - | FK - Sensor que generó la alerta |
| id_configuracion | INTEGER | - | YES | - | FK - Configuración aplicada |
| severidad | VARCHAR | 20 | YES | - | Nivel: baja, media, alta, crítica |
| valor_medido | DOUBLE PRECISION | - | YES | - | Valor que generó la alerta |
| fecha_alerta | TIMESTAMP | - | YES | CURRENT_TIMESTAMP | Fecha de generación |
| notificacion | BOOLEAN | - | YES | false | Notificación enviada |

**Constraints:**
- **PRIMARY KEY:** `id_alerta`
- **FOREIGN KEY:** `id_estacion` → `estacion(id_estacion)`
- **FOREIGN KEY:** `id_sensor` → `sensor(id_sensor)`
- **FOREIGN KEY:** `id_configuracion` → `configuracion_alerta(id_configuracion)`

**SQL de Creación:**

```sql
CREATE TABLE alerta (
    id_alerta SERIAL PRIMARY KEY,
    id_estacion INTEGER REFERENCES estacion(id_estacion),
    id_sensor INTEGER REFERENCES sensor(id_sensor),
    id_configuracion INTEGER REFERENCES configuracion_alerta(id_configuracion),
    severidad VARCHAR(20),
    valor_medido DOUBLE PRECISION,
    fecha_alerta TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notificacion BOOLEAN DEFAULT false
);
```

**Niveles de Severidad:**

| Severidad | Descripción | Color | Acción |
|-----------|-------------|-------|--------|
| baja | Advertencia menor | 🟡 Amarillo | Log |
| media | Requiere atención | 🟠 Naranja | Notificación |
| alta | Problema significativo | 🔴 Rojo | Notificación + Email |
| crítica | Emergencia | 🔴 Rojo Parpadeante | Notificación + Email + SMS |

**Estadísticas Actuales:**

```sql
SELECT COUNT(*) as total_alertas FROM alerta;
-- Resultado: 145 alertas
```

**Relaciones:**
- **N:1 con `estacion`** - Cada alerta pertenece a una estación
- **N:1 con `sensor`** - Cada alerta es generada por un sensor
- **N:1 con `configuracion_alerta`** - Cada alerta sigue una configuración

**Índices Recomendados:**

```sql
CREATE INDEX idx_alerta_estacion ON alerta(id_estacion);
CREATE INDEX idx_alerta_sensor ON alerta(id_sensor);
CREATE INDEX idx_alerta_fecha ON alerta(fecha_alerta DESC);
CREATE INDEX idx_alerta_severidad ON alerta(severidad);
CREATE INDEX idx_alerta_notificacion ON alerta(notificacion);
```

**Queries Útiles:**

```sql
-- Alertas por severidad
SELECT severidad, COUNT(*) as total
FROM alerta
GROUP BY severidad
ORDER BY 
    CASE severidad
        WHEN 'crítica' THEN 1
        WHEN 'alta' THEN 2
        WHEN 'media' THEN 3
        WHEN 'baja' THEN 4
    END;

-- Alertas recientes (últimas 24 horas)
SELECT a.id_alerta, e.nombre_estacion, s.tipo_sensor, 
       a.severidad, a.valor_medido, a.fecha_alerta
FROM alerta a
JOIN estacion e ON a.id_estacion = e.id_estacion
JOIN sensor s ON a.id_sensor = s.id_sensor
WHERE a.fecha_alerta >= NOW() - INTERVAL '24 hours'
ORDER BY a.fecha_alerta DESC;

-- Alertas pendientes de notificación
SELECT COUNT(*) as alertas_pendientes
FROM alerta
WHERE notificacion = false
AND severidad IN ('alta', 'crítica');
```

---

### 8. Tabla: `comando`

**Propósito:** Registrar comandos enviados a las compuertas para control remoto.

**Estructura:**

| Columna | Tipo | Longitud | Nullable | Default | Descripción |
|---------|------|----------|----------|---------|-------------|
| id_comando | INTEGER | - | NO | nextval | PK - Identificador único |
| id_compuerta | INTEGER | - | YES | - | FK - Compuerta destino |
| id_usuario | INTEGER | - | YES | - | FK - Usuario que ejecuta |
| tipo_comando | VARCHAR | 20 | NO | - | Tipo: abrir, cerrar, parcial |
| parametro | VARCHAR | 50 | YES | - | Parámetro del comando |
| fecha_emision | TIMESTAMP | - | YES | CURRENT_TIMESTAMP | Fecha de emisión |
| fecha_ejecucion | TIMESTAMP | - | YES | - | Fecha de ejecución |
| estado | VARCHAR | 20 | YES | 'pendiente' | Estado del comando |

**Constraints:**
- **PRIMARY KEY:** `id_comando`
- **FOREIGN KEY:** `id_compuerta` → `compuerta(id_compuerta)`
- **FOREIGN KEY:** `id_usuario` → `usuario(id_usuario)`

**SQL de Creación:**

```sql
CREATE TABLE comando (
    id_comando SERIAL PRIMARY KEY,
    id_compuerta INTEGER REFERENCES compuerta(id_compuerta),
    id_usuario INTEGER REFERENCES usuario(id_usuario),
    tipo_comando VARCHAR(20) NOT NULL,
    parametro VARCHAR(50),
    fecha_emision TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_ejecucion TIMESTAMP,
    estado VARCHAR(20) DEFAULT 'pendiente'
);
```

**Tipos de Comando:**

| Tipo | Parámetro | Descripción |
|------|-----------|-------------|
| abrir | - | Abrir compuerta completamente |
| cerrar | - | Cerrar compuerta completamente |
| parcial | posicion (0-100) | Abrir parcialmente a X% |
| stop | - | Detener movimiento inmediatamente |

**Estados del Comando:**

| Estado | Descripción |
|--------|-------------|
| pendiente | Esperando ejecución |
| ejecutando | En proceso de ejecución |
| completado | Ejecutado exitosamente |
| fallido | Ejecución fallida |
| cancelado | Cancelado por usuario |

**Estadísticas Actuales:**

```sql
SELECT COUNT(*) as total_comandos FROM comando;
-- Resultado: 22 comandos
```

**Relaciones:**
- **N:1 con `compuerta`** - Cada comando va a una compuerta
- **N:1 con `usuario`** - Cada comando es ejecutado por un usuario

**Índices Recomendados:**

```sql
CREATE INDEX idx_comando_compuerta ON comando(id_compuerta);
CREATE INDEX idx_comando_usuario ON comando(id_usuario);
CREATE INDEX idx_comando_fecha_emision ON comando(fecha_emision DESC);
CREATE INDEX idx_comando_estado ON comando(estado);
```

**Queries Útiles:**

```sql
-- Comandos por usuario
SELECT u.nombre_usuario, COUNT(c.id_comando) as total_comandos
FROM usuario u
LEFT JOIN comando c ON u.id_usuario = c.id_usuario
GROUP BY u.nombre_usuario;

-- Historial de comandos por compuerta
SELECT e.nombre_estacion, c.tipo_comando, c.estado, 
       c.fecha_emision, c.fecha_ejecucion,
       u.nombre_usuario
FROM comando c
JOIN compuerta co ON c.id_compuerta = co.id_compuerta
JOIN estacion e ON co.id_estacion = e.id_estacion
JOIN usuario u ON c.id_usuario = u.id_usuario
WHERE co.id_compuerta = 1
ORDER BY c.fecha_emision DESC;

-- Comandos fallidos
SELECT c.*, e.nombre_estacion, u.nombre_usuario
FROM comando c
JOIN compuerta co ON c.id_compuerta = co.id_compuerta
JOIN estacion e ON co.id_estacion = e.id_estacion
JOIN usuario u ON c.id_usuario = u.id_usuario
WHERE c.estado = 'fallido'
ORDER BY c.fecha_emision DESC;
```

---

### 9. Tabla: `configuracion_alerta`

**Propósito:** Almacenar configuraciones de umbrales y condiciones para generar alertas.

**Estructura:**

| Columna | Tipo | Longitud | Nullable | Default | Descripción |
|---------|------|----------|----------|---------|-------------|
| id_configuracion | INTEGER | - | NO | nextval | PK - Identificador único |
| id_usuario | INTEGER | - | YES | - | FK - Usuario que configuró |
| nombre_alerta | VARCHAR | 100 | NO | - | Nombre descriptivo |
| tipo_alerta | VARCHAR | 50 | YES | - | Tipo de alerta |
| umbral_min | DOUBLE PRECISION | - | YES | - | Umbral mínimo |
| umbral_max | DOUBLE PRECISION | - | YES | - | Umbral máximo |
| activa | BOOLEAN | - | YES | true | Configuración activa |

**Constraints:**
- **PRIMARY KEY:** `id_configuracion`
- **FOREIGN KEY:** `id_usuario` → `usuario(id_usuario)`

**SQL de Creación:**

```sql
CREATE TABLE configuracion_alerta (
    id_configuracion SERIAL PRIMARY KEY,
    id_usuario INTEGER REFERENCES usuario(id_usuario),
    nombre_alerta VARCHAR(100) NOT NULL,
    tipo_alerta VARCHAR(50),
    umbral_min DOUBLE PRECISION,
    umbral_max DOUBLE PRECISION,
    activa BOOLEAN DEFAULT true
);
```

**⚠️ ESTADO ACTUAL:** Tabla vacía (0 registros)

**Configuraciones Recomendadas:**

```sql
-- Insertar configuraciones de ejemplo
INSERT INTO configuracion_alerta 
(id_usuario, nombre_alerta, tipo_alerta, umbral_min, umbral_max, activa) VALUES
(1, 'Caudal bajo', 'caudal', 0, 10, true),
(1, 'Caudal alto', 'caudal', 180, 200, true),
(1, 'Temperatura alta', 'temperatura', 40, 50, true),
(1, 'Nivel crítico bajo', 'nivel', 0, 0.5, true),
(1, 'Nivel crítico alto', 'nivel', 4.5, 5, true);
```

**Relaciones:**
- **N:1 con `usuario`** - Cada configuración es creada por un usuario
- **1:N con `alerta`** - Una configuración puede generar múltiples alertas

---

### 10. Tabla: `reporte`

**Propósito:** Registrar reportes generados por el sistema.

**Estructura:**

| Columna | Tipo | Longitud | Nullable | Default | Descripción |
|---------|------|----------|----------|---------|-------------|
| id_reporte | INTEGER | - | NO | nextval | PK - Identificador único |
| id_usuario | INTEGER | - | YES | - | FK - Usuario que generó |
| nombre_reporte | VARCHAR | 100 | NO | - | Nombre del reporte |
| tipo_reporte | VARCHAR | 50 | YES | - | Tipo de reporte |
| fecha_inicio | TIMESTAMP | - | YES | - | Fecha inicio del período |
| fecha_fin | TIMESTAMP | - | YES | - | Fecha fin del período |
| ruta_archivo | VARCHAR | 255 | YES | - | Ruta del archivo generado |
| fecha_generacion | TIMESTAMP | - | YES | CURRENT_TIMESTAMP | Fecha de generación |

**Constraints:**
- **PRIMARY KEY:** `id_reporte`
- **FOREIGN KEY:** `id_usuario` → `usuario(id_usuario)`

**SQL de Creación:**

```sql
CREATE TABLE reporte (
    id_reporte SERIAL PRIMARY KEY,
    id_usuario INTEGER REFERENCES usuario(id_usuario),
    nombre_reporte VARCHAR(100) NOT NULL,
    tipo_reporte VARCHAR(50),
    fecha_inicio TIMESTAMP,
    fecha_fin TIMESTAMP,
    ruta_archivo VARCHAR(255),
    fecha_generacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**⚠️ ESTADO ACTUAL:** Tabla vacía (0 registros) - Normal, se llenan cuando se generan reportes

**Tipos de Reporte:**

| Tipo | Descripción | Formato |
|------|-------------|---------|
| caudal_diario | Reporte diario de caudales | PDF, Excel |
| alertas_periodo | Alertas en período específico | PDF, Excel |
| comandos_ejecutados | Historial de comandos | PDF, Excel |
| cumplimiento_dga | Reporte para DGA | PDF |
| mantenimiento | Reporte de mantenimiento | PDF |

**Relaciones:**
- **N:1 con `usuario`** - Cada reporte es generado por un usuario

---

### 11. Tabla: `sesion`

**Propósito:** Gestionar sesiones JWT de usuarios autenticados.

**Estructura:**

| Columna | Tipo | Longitud | Nullable | Default | Descripción |
|---------|------|----------|----------|---------|-------------|
| id_sesion | INTEGER | - | NO | nextval | PK - Identificador único |
| id_usuario | INTEGER | - | YES | - | FK - Usuario de la sesión |
| token_jwt | VARCHAR | 512 | NO | - | Token JWT |
| fecha | TIMESTAMP | - | YES | CURRENT_TIMESTAMP | Fecha de creación |

**Constraints:**
- **PRIMARY KEY:** `id_sesion`
- **FOREIGN KEY:** `id_usuario` → `usuario(id_usuario)`

**SQL de Creación:**

```sql
CREATE TABLE sesion (
    id_sesion SERIAL PRIMARY KEY,
    id_usuario INTEGER REFERENCES usuario(id_usuario),
    token_jwt VARCHAR(512) NOT NULL,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**⚠️ ESTADO ACTUAL:** Tabla vacía (0 registros) - Normal, las sesiones son temporales

**Gestión de Sesiones:**

- Tokens JWT con expiración de 24 horas
- Se eliminan tokens expirados automáticamente
- Un usuario puede tener múltiples sesiones activas

**Relaciones:**
- **N:1 con `usuario`** - Cada sesión pertenece a un usuario

---

## 🔄 DIAGRAMA DE RELACIONES COMPLETO

```
┌─────────────┐
│  ubicacion  │
└──────┬──────┘
       │ 1:N
       ▼
┌─────────────┐         ┌─────────────┐
│  estacion   │◄────────│  compuerta  │
└──────┬──────┘    1:1  └──────┬──────┘
       │                       │
       │ 1:N                   │ 1:N
       ▼                       ▼
┌─────────────┐         ┌─────────────┐
│   sensor    │         │   comando   │
└──────┬──────┘         └──────┬──────┘
       │                       │
       │ 1:N                   │ N:1
       ▼                       ▼
┌─────────────┐         ┌─────────────┐
│   alerta    │◄────┬───│   usuario   │
└─────────────┘     │   └──────┬──────┘
       ▲            │          │
       │ 1:N        │ N:1      │ 1:N
       │            │          ▼
┌──────────────────┐   ┌─────────────┐
│configuracion_    │   │   sesion    │
│     alerta       │   └─────────────┘
└──────────────────┘          │
                              │ N:1
                              ▼
                       ┌─────────────┐
                       │     rol     │
                       └─────────────┘
```

---

## 📊 CONSULTAS ÚTILES DEL SISTEMA

### Dashboard Principal

```sql
-- Resumen general del sistema
SELECT 
    (SELECT COUNT(*) FROM estacion WHERE activa = true) as estaciones_activas,
    (SELECT COUNT(*) FROM sensor) as total_sensores,
    (SELECT COUNT(*) FROM compuerta WHERE operativa = true) as compuertas_operativas,
    (SELECT COUNT(*) FROM alerta WHERE fecha_alerta >= NOW() - INTERVAL '24 hours') as alertas_24h,
    (SELECT COUNT(*) FROM comando WHERE estado = 'pendiente') as comandos_pendientes;
```

### Estaciones con Problemas

```sql
-- Estaciones sin comunicación reciente
SELECT 
    e.id_estacion,
    e.nombre_estacion,
    e.ultima_comunicacion,
    EXTRACT(EPOCH FROM (NOW() - e.ultima_comunicacion))/3600 as horas_sin_comunicacion
FROM estacion e
WHERE e.ultima_comunicacion < NOW() - INTERVAL '1 hour'
AND e.activa = true
ORDER BY e.ultima_comunicacion ASC;
```

### Sensores por Estación

```sql
-- Listado completo de sensores por estación
SELECT 
    e.nombre_estacion,
    s.tipo_sensor,
    s.unidad_medida,
    s.rango_min,
    s.rango_max,
    s.ultima_comunicacion
FROM estacion e
LEFT JOIN sensor s ON e.id_estacion = s.id_estacion
ORDER BY e.id_estacion, s.tipo_sensor;
```

### Historial de Comandos

```sql
-- Últimos 20 comandos ejecutados
SELECT 
    c.fecha_emision,
    e.nombre_estacion,
    c.tipo_comando,
    c.estado,
    u.nombre_usuario,
    EXTRACT(EPOCH FROM (c.fecha_ejecucion - c.fecha_emision)) as segundos_ejecucion
FROM comando c
JOIN compuerta co ON c.id_compuerta = co.id_compuerta
JOIN estacion e ON co.id_estacion = e.id_estacion
JOIN usuario u ON c.id_usuario = u.id_usuario
ORDER BY c.fecha_emision DESC
LIMIT 20;
```

### Alertas por Severidad y Estación

```sql
-- Distribución de alertas
SELECT 
    e.nombre_estacion,
    a.severidad,
    COUNT(*) as total_alertas
FROM alerta a
JOIN estacion e ON a.id_estacion = e.id_estacion
GROUP BY e.nombre_estacion, a.severidad
ORDER BY e.nombre_estacion, 
    CASE a.severidad
        WHEN 'crítica' THEN 1
        WHEN 'alta' THEN 2
        WHEN 'media' THEN 3
        WHEN 'baja' THEN 4
    END;
```

---

## 🔧 MANTENIMIENTO Y OPTIMIZACIÓN

### Índices Recomendados

```sql
-- Índices en estacion
CREATE INDEX IF NOT EXISTS idx_estacion_ubicacion ON estacion(id_ubicacion);
CREATE INDEX IF NOT EXISTS idx_estacion_activa ON estacion(activa);
CREATE INDEX IF NOT EXISTS idx_estacion_ultima_com ON estacion(ultima_comunicacion);

-- Índices en sensor
CREATE INDEX IF NOT EXISTS idx_sensor_estacion ON sensor(id_estacion);
CREATE INDEX IF NOT EXISTS idx_sensor_tipo ON sensor(tipo_sensor);
CREATE INDEX IF NOT EXISTS idx_sensor_ultima_com ON sensor(ultima_comunicacion);

-- Índices en alerta
CREATE INDEX IF NOT EXISTS idx_alerta_estacion ON alerta(id_estacion);
CREATE INDEX IF NOT EXISTS idx_alerta_sensor ON alerta(id_sensor);
CREATE INDEX IF NOT EXISTS idx_alerta_fecha ON alerta(fecha_alerta DESC);
CREATE INDEX IF NOT EXISTS idx_alerta_severidad ON alerta(severidad);

-- Índices en comando
CREATE INDEX IF NOT EXISTS idx_comando_compuerta ON comando(id_compuerta);
CREATE INDEX IF NOT EXISTS idx_comando_usuario ON comando(id_usuario);
CREATE INDEX IF NOT EXISTS idx_comando_fecha ON comando(fecha_emision DESC);
CREATE INDEX IF NOT EXISTS idx_comando_estado ON comando(estado);
```

### Limpieza de Datos Antiguos

```sql
-- Eliminar alertas antiguas (más de 1 año)
DELETE FROM alerta 
WHERE fecha_alerta < NOW() - INTERVAL '1 year';

-- Eliminar sesiones expiradas
DELETE FROM sesion 
WHERE fecha < NOW() - INTERVAL '7 days';

-- Archivar comandos antiguos (opcional)
-- Crear tabla de archivo antes
CREATE TABLE IF NOT EXISTS comando_archivo AS 
SELECT * FROM comando WHERE 1=0;

-- Mover comandos a archivo
INSERT INTO comando_archivo 
SELECT * FROM comando 
WHERE fecha_emision < NOW() - INTERVAL '6 months';

DELETE FROM comando 
WHERE fecha_emision < NOW() - INTERVAL '6 months';
```

### Backup y Recuperación

```bash
# Backup completo
pg_dump -h localhost -p 5555 -U telemetria -d telemetria_riego > backup_$(date +%Y%m%d).sql

# Backup solo esquema
pg_dump -h localhost -p 5555 -U telemetria -d telemetria_riego --schema-only > schema_backup.sql

# Backup solo datos
pg_dump -h localhost -p 5555 -U telemetria -d telemetria_riego --data-only > data_backup.sql

# Restaurar
psql -h localhost -p 5555 -U telemetria -d telemetria_riego < backup_20251130.sql
```

---

## 📈 ESTADÍSTICAS ACTUALES

```sql
-- Resumen estadístico completo
SELECT 
    'ubicacion' as tabla, COUNT(*) as registros FROM ubicacion
UNION ALL
SELECT 'estacion', COUNT(*) FROM estacion
UNION ALL
SELECT 'sensor', COUNT(*) FROM sensor
UNION ALL
SELECT 'compuerta', COUNT(*) FROM compuerta
UNION ALL
SELECT 'rol', COUNT(*) FROM rol
UNION ALL
SELECT 'usuario', COUNT(*) FROM usuario
UNION ALL
SELECT 'alerta', COUNT(*) FROM alerta
UNION ALL
SELECT 'comando', COUNT(*) FROM comando
UNION ALL
SELECT 'configuracion_alerta', COUNT(*) FROM configuracion_alerta
UNION ALL
SELECT 'reporte', COUNT(*) FROM reporte
UNION ALL
SELECT 'sesion', COUNT(*) FROM sesion
ORDER BY tabla;
```

**Resultados:**

| Tabla | Registros |
|-------|-----------|
| alerta | 145 |
| comando | 22 |
| compuerta | 30 |
| configuracion_alerta | 0 ⚠️ |
| estacion | 30 |
| reporte | 0 |
| rol | 3 |
| sensor | 90 |
| sesion | 0 |
| ubicacion | 30 |
| usuario | 1 |
| **TOTAL** | **347** |

---

## 🔐 SEGURIDAD

### Buenas Prácticas Implementadas

1. **Autenticación:**
   - Passwords hasheados (bcrypt)
   - Tokens JWT con expiración
   - Control de intentos fallidos

2. **Autorización:**
   - RBAC (Role-Based Access Control)
   - 3 niveles de permisos
   - Foreign keys para integridad

3. **Auditoría:**
   - Timestamps en todas las operaciones
   - Usuario registrado en comandos
   - Historial de alertas

### Recomendaciones Adicionales

```sql
-- Crear usuario de solo lectura
CREATE USER telemetria_readonly WITH PASSWORD 'readonly_password';
GRANT CONNECT ON DATABASE telemetria_riego TO telemetria_readonly;
GRANT USAGE ON SCHEMA public TO telemetria_readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO telemetria_readonly;

-- Política de retención
-- Configurar pg_cron para limpieza automática
-- O ejecutar manualmente cada mes
```

---

## 📝 CONCLUSIONES

### Estado Actual

✅ **Estructura Sólida:** 11 tablas bien diseñadas y relacionadas
✅ **Datos Operativos:** 347 registros reales del sistema en producción
✅ **Relaciones Íntegras:** Foreign keys correctamente implementadas
⚠️ **Tablas Vacías:** 3 tablas sin datos (normal para configuración y temporales)

### Próximos Pasos

1. **Poblar `configuracion_alerta`** - 5 configuraciones básicas
2. **Agregar usuarios** - Al menos 1 supervisor y 1 administrador
3. **Crear índices** - Optimizar consultas frecuentes
4. **Implementar backup** - Automatizar respaldos diarios
5. **Documentar procedures** - Stored procedures para operaciones comunes

---

**Documento generado:** 30 de Noviembre, 2025
**Versión:** 1.0
**Proyecto:** STA-SB - Sistema de Telemetría San Javier
**Elaborado por:** Tutor Guía del Proyecto
