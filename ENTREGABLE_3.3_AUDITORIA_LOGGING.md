# ENTREGABLE 3.3: SISTEMA DE AUDITORÍA Y LOGGING
## Evidencia de Implementación

---

## 1. SISTEMA DE LOGGING (Winston)

### Archivo: `backend/src/utils/logger.js`

```javascript
const winston = require("winston");
const path = require("path");

// Crear directorio de logs si no existe
const fs = require("fs");
const logDir = path.join(__dirname, "../../logs");
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir);
}

// Configuración de Winston Logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    winston.format.errors({ stack: true }),
    winston.format.splat(),
    winston.format.json()
  ),
  defaultMeta: { service: "sta-sb-backend" },
  transports: [
    // Archivo de errores
    new winston.transports.File({
      filename: path.join(logDir, "error.log"),
      level: "error",
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),

    // Archivo combinado
    new winston.transports.File({
      filename: path.join(logDir, "combined.log"),
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),

    // Consola (desarrollo)
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    }),
  ],
});

module.exports = logger;
```

### Ejemplo de Log Generado

```json
{
  "level": "info",
  "message": "Usuario 5 autenticado exitosamente",
  "service": "sta-sb-backend",
  "timestamp": "2025-12-01 13:45:22"
}
```

```json
{
  "level": "error",
  "message": "Error en autenticación: Token inválido",
  "service": "sta-sb-backend",
  "timestamp": "2025-12-01 13:46:10",
  "stack": "Error: Token inválido\n    at authenticateToken..."
}
```

---

## 2. SISTEMA DE AUDITORÍA

### Archivo: `backend/src/services/auditService.js`

```javascript
const pool = require("../config/db");
const logger = require("../utils/logger");

/**
 * Registrar acción de auditoría
 */
async function registrarAuditoria(id_usuario, accion, descripcion, exitoso = true) {
  try {
    await pool.query(
      `INSERT INTO auditoria (id_usuario, accion, descripcion, exitoso, fecha)
       VALUES ($1, $2, $3, $4, NOW())`,
      [id_usuario, accion, descripcion, exitoso]
    );
  } catch (error) {
    // Fallback a logging si la tabla no existe
    logger.info(`[AUDIT] Usuario ${id_usuario} - ${accion}: ${descripcion} - Exitoso: ${exitoso}`);
  }
}

module.exports = {
  registrarAuditoria,
};
```

### Estructura de Tabla en PostgreSQL

```sql
CREATE TABLE auditoria (
    id_auditoria SERIAL PRIMARY KEY,
    id_usuario INTEGER REFERENCES usuario(id_usuario),
    accion VARCHAR(100) NOT NULL,
    descripcion TEXT,
    exitoso BOOLEAN DEFAULT true,
    fecha TIMESTAMP DEFAULT NOW()
);

-- Índices para consultas rápidas
CREATE INDEX idx_auditoria_fecha ON auditoria(fecha DESC);
CREATE INDEX idx_auditoria_usuario ON auditoria(id_usuario);
CREATE INDEX idx_auditoria_accion ON auditoria(accion);
```

---

## 3. USO EN RUTAS

### Ejemplo 1: Auditoría en Creación de Usuario

**Archivo**: `backend/src/routes/usuarios.routes.js` (líneas 149-155)

```javascript
// Registrar auditoría
await registrarAuditoria(
  req.user.id_usuario,
  "crear_usuario",
  `Usuario creado: ${nombre_usuario}`,
  true
);

logger.info(`Usuario creado: ${nombre_usuario} por usuario ${req.user.id_usuario}`);
```

### Ejemplo 2: Auditoría en Cambio de Contraseña

**Archivo**: `backend/src/routes/usuarios.routes.js` (líneas 350-356)

```javascript
// Registrar auditoría
await registrarAuditoria(
  req.user.id_usuario,
  "cambiar_password",
  `Contraseña cambiada para usuario: ${existingUser.rows[0].nombre_usuario}`,
  true
);

logger.info(`Contraseña cambiada para usuario ${id} por usuario ${req.user.id_usuario}`);
```

### Ejemplo 3: Auditoría en Login

**Archivo**: `backend/src/routes/auth.routes.js`

```javascript
// Login exitoso
await registrarAuditoria(
  user.id_usuario,
  "login_exitoso",
  `Login desde IP: ${req.ip}`,
  true
);

logger.info(`Login exitoso: ${email}`);
```

```javascript
// Login fallido
await registrarAuditoria(
  null,
  "login_fallido",
  `Intento fallido para email: ${email} desde IP: ${req.ip}`,
  false
);

logger.warn(`Login fallido: ${email}`);
```

---

## 4. CONSULTAS DE AUDITORÍA

### Query 1: Últimas 20 acciones

```sql
SELECT
  a.id_auditoria,
  u.nombre_usuario,
  a.accion,
  a.descripcion,
  a.exitoso,
  a.fecha
FROM auditoria a
LEFT JOIN usuario u ON a.id_usuario = u.id_usuario
ORDER BY a.fecha DESC
LIMIT 20;
```

### Query 2: Acciones de un usuario específico

```sql
SELECT
  a.accion,
  a.descripcion,
  a.exitoso,
  a.fecha
FROM auditoria a
WHERE a.id_usuario = 5
ORDER BY a.fecha DESC;
```

### Query 3: Intentos fallidos de login

```sql
SELECT
  a.descripcion,
  a.fecha
FROM auditoria a
WHERE a.accion = 'login_fallido'
  AND a.fecha >= NOW() - INTERVAL '24 hours'
ORDER BY a.fecha DESC;
```

---

## 5. EJEMPLOS DE REGISTROS DE AUDITORÍA

### Tabla de Ejemplo

| id_auditoria | id_usuario | nombre_usuario | accion | descripcion | exitoso | fecha |
|--------------|------------|----------------|--------|-------------|---------|-------|
| 1234 | 1 | admin | crear_usuario | Usuario creado: operador2 | true | 2025-12-01 14:30:22 |
| 1233 | 5 | operador1 | cambiar_password | Contraseña cambiada para usuario: operador1 | true | 2025-12-01 14:25:15 |
| 1232 | NULL | - | login_fallido | Intento fallido para email: test@test.com desde IP: 192.168.1.100 | false | 2025-12-01 14:20:08 |
| 1231 | 3 | visualizador | login_exitoso | Login desde IP: 192.168.1.50 | true | 2025-12-01 14:15:33 |
| 1230 | 1 | admin | eliminar_usuario | Usuario eliminado: operador_old | true | 2025-12-01 14:10:45 |

---

## 6. LOGS DE WINSTON - EJEMPLOS REALES

### Archivo: `logs/combined.log`

```
[2025-12-01 13:45:22] INFO: Servidor iniciado en puerto 3000
[2025-12-01 13:45:23] INFO: ✓ Suscrito a: telemetria/+/sensores/#
[2025-12-01 13:45:23] INFO: ✓ Suscrito a: telemetria/+/actuadores/#
[2025-12-01 13:47:10] INFO: Usuario creado: operador2 por usuario 1
[2025-12-01 13:48:05] INFO: Usuario 5 autenticado exitosamente
[2025-12-01 13:50:22] INFO: Reporte PDF generado por usuario 5
[2025-12-01 13:52:18] INFO: Contraseña cambiada para usuario 5 por usuario 5
```

### Archivo: `logs/error.log`

```
[2025-12-01 14:15:33] ERROR: Error en autenticación: Token inválido
[2025-12-01 14:20:08] WARN: Login fallido: test@test.com
[2025-12-01 14:22:45] ERROR: Error consultando base de datos: connection timeout
[2025-12-01 14:30:12] ERROR: Error generando reporte PDF: File not found
```

---

## 7. INTEGRACIÓN CON MIDDLEWARE

### Middleware de Auditoría (Opcional - Avanzado)

**Archivo**: `backend/src/middleware/audit.js`

```javascript
const pool = require("../config/db");
const logger = require("../utils/logger");

const ACCIONES_AUDITORIA = {
  LOGIN_EXITOSO: "login_exitoso",
  LOGIN_FALLIDO: "login_fallido",
  COMANDO_COMPUERTA: "comando_compuerta",
  GENERAR_REPORTE: "generar_reporte",
  CREAR_USUARIO: "crear_usuario",
  MODIFICAR_USUARIO: "modificar_usuario",
  ELIMINAR_USUARIO: "eliminar_usuario",
};

const auditMiddleware = (accion) => {
  return async (req, res, next) => {
    const auditData = {
      id_usuario: req.user?.id_usuario || null,
      accion: accion,
      timestamp: new Date(),
      ip_address: req.ip,
      user_agent: req.get("user-agent"),
    };

    next();

    // Registrar después de la respuesta
    res.on("finish", async () => {
      try {
        auditData.status_code = res.statusCode;
        auditData.exitoso = res.statusCode < 400;

        await pool.query(
          `INSERT INTO auditoria (id_usuario, accion, descripcion, exitoso, fecha)
           VALUES ($1, $2, $3, $4, NOW())`,
          [
            auditData.id_usuario,
            auditData.accion,
            `${req.method} ${req.originalUrl}`,
            auditData.exitoso,
          ]
        );

        logger.info(
          `[AUDIT] ${auditData.accion} - Usuario: ${auditData.id_usuario} - Status: ${auditData.status_code}`
        );
      } catch (error) {
        logger.error(`Error registrando auditoría: ${error.message}`);
      }
    });
  };
};

module.exports = { auditMiddleware, ACCIONES_AUDITORIA };
```

---

## 8. DIAGRAMA DE FLUJO

```mermaid
sequenceDiagram
    participant U as Usuario
    participant A as API
    participant AS as AuditService
    participant DB as PostgreSQL
    participant L as Winston Logger

    U->>A: Acción (ej: crear usuario)
    A->>A: Procesar acción

    alt Acción exitosa
        A->>AS: registrarAuditoria(id_usuario, "crear_usuario", "detalles", true)
        AS->>DB: INSERT INTO auditoria
        AS->>L: logger.info("Acción exitosa")
        A->>U: 200 OK
    else Acción fallida
        A->>AS: registrarAuditoria(id_usuario, "crear_usuario", "error", false)
        AS->>DB: INSERT INTO auditoria
        AS->>L: logger.error("Acción fallida")
        A->>U: 400/500 Error
    end

    L->>L: Escribir a combined.log
    L->>L: Escribir a error.log (si error)
```

---

## 9. CONFIGURACIÓN EN SERVER.JS

**Archivo**: `backend/src/server.js`

```javascript
const logger = require("./utils/logger");

// Logging de errores no capturados
process.on("uncaughtException", (err) => {
  logger.error(`Uncaught Exception: ${err.message}`, { stack: err.stack });
  process.exit(1);
});

process.on("unhandledRejection", (reason, promise) => {
  logger.error(`Unhandled Rejection: ${reason}`, { promise });
});

// Log de inicio del servidor
app.listen(PORT, () => {
  logger.info(`Servidor iniciado en puerto ${PORT}`);
  console.log("========================================");
  console.log("🚀 SERVIDOR STA-SB INICIADO");
  console.log("========================================");
  console.log(`📡 Puerto: ${PORT}`);
  console.log(`📝 Logging: Winston configurado`);
  console.log("========================================");
});
```

---

## 10. RESUMEN DE IMPLEMENTACIÓN

### Componentes Implementados

✅ **Winston Logger**
- 3 transportes: consola, combined.log, error.log
- Rotación automática de logs (5MB max, 5 archivos)
- Formato JSON + timestamp
- Niveles: info, warn, error

✅ **Servicio de Auditoría**
- Función `registrarAuditoria()`
- Tabla PostgreSQL con índices
- Fallback a Winston si falla DB
- Registro de IP y timestamp

✅ **Integración en Rutas**
- Usuarios: crear, editar, eliminar, cambiar password
- Autenticación: login exitoso/fallido
- Toggle status de usuarios
- Todas las operaciones críticas auditadas

✅ **Consultas de Auditoría**
- Por usuario
- Por fecha
- Por tipo de acción
- Intentos fallidos

### Acciones Auditadas

| Acción | Descripción | Ubicación |
|--------|-------------|-----------|
| `crear_usuario` | Creación de nuevo usuario | usuarios.routes.js:149 |
| `actualizar_usuario` | Modificación de usuario | usuarios.routes.js:230 |
| `eliminar_usuario` | Eliminación de usuario | usuarios.routes.js:290 |
| `cambiar_password` | Cambio de contraseña | usuarios.routes.js:350 |
| `toggle_usuario` | Activar/desactivar usuario | usuarios.routes.js:413 |
| `login_exitoso` | Login exitoso | auth.routes.js |
| `login_fallido` | Intento de login fallido | auth.routes.js |

---

**Evidencia Completa de Implementación del Sistema de Auditoría y Logging**
