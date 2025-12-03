# 🌊 Sistema de Telemetría y Automatización - San Javier (STA-SB)

## Backend API v2.0.0

Sistema integral de telemetría para canales de riego con monitoreo en tiempo real, control remoto de dispositivos y cumplimiento normativo DGA.

---

## 📋 Tabla de Contenidos

- [Características](#características)
- [Tecnologías](#tecnologías)
- [Requisitos Previos](#requisitos-previos)
- [Instalación](#instalación)
- [Configuración](#configuración)
- [Uso](#uso)
- [Estructura del Proyecto](#estructura-del-proyecto)
- [API Endpoints](#api-endpoints)
- [Seguridad](#seguridad)
- [Testing](#testing)
- [Despliegue](#despliegue)
- [Contribución](#contribución)

---

## ✨ Características

### ✅ Implementación Completa (100%)

#### FASE 1: Seguridad y Autenticación
- ✅ Sistema de autenticación JWT completo
- ✅ Control de acceso basado en roles (RBAC)
- ✅ Helmet para security headers
- ✅ Rate limiting en endpoints críticos
- ✅ Sistema de auditoría completo
- ✅ Logging con Winston

#### FASE 2: Adquisición y Transmisión de Datos
- ✅ Suscripción MQTT completa
- ✅ Escritura a InfluxDB en tiempo real
- ✅ Procesamiento de datos de sensores
- ✅ Sistema de detección de alertas automático
- ✅ Manejo de eventos del sistema

#### FASE 3: Endpoints CRUD Completos
- ✅ Estaciones (GET, POST, PUT, DELETE)
- ✅ Sensores (GET, POST)
- ✅ Compuertas/Control (GET, POST con validación)
- ✅ Alertas (GET, PUT)
- ✅ Usuarios (GET con RBAC)
- ✅ Comandos (GET con auditoría)
- ✅ Lecturas InfluxDB (GET con rangos)

#### FASE 4: Cumplimiento Normativo y Reportes
- ✅ Módulo de cumplimiento DGA
- ✅ Generación de reportes PDF
- ✅ Exportación a Excel
- ✅ Reportes mensuales DGA automáticos
- ✅ Verificación de retención de datos (7 años)

#### FASE 5: Simulación y Scripts
- ✅ Simulador de 30 estaciones
- ✅ Scripts de inicialización de BD
- ✅ Documentación Swagger completa

---

## 🛠️ Tecnologías

### Backend
- **Node.js** 18 LTS
- **Express.js** 4.18.2
- **PostgreSQL** 14.x (AWS RDS)
- **InfluxDB** 2.7.12 (Series temporales)
- **MQTT** (Mosquitto 2.0.22)

### Seguridad
- **Helmet** 7.1.0
- **JWT** (jsonwebtoken 9.0.2)
- **bcryptjs** 2.4.3
- **express-rate-limit** 7.1.5
- **express-validator** 7.0.1

### Documentación y Reportes
- **Swagger/OpenAPI** 3.0
- **PDFKit** 0.13.0
- **ExcelJS** 4.4.0

### Logging y Monitoreo
- **Winston** 3.11.0

---

## 📦 Requisitos Previos

- Node.js >= 18.0.0
- PostgreSQL >= 14.0
- InfluxDB >= 2.7
- MQTT Broker (Mosquitto)
- npm >= 9.0.0

---

## 🚀 Instalación

### 1. Clonar el repositorio

```bash
cd backend
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Configurar variables de entorno

```bash
cp .env.example .env
```

Editar `.env` con tus credenciales:

```env
# Base de datos
DB_HOST=tu-host.rds.amazonaws.com
DB_NAME=telemetria_riego
DB_USER=postgres
DB_PASSWORD=tu_password

# InfluxDB
INFLUX_URL=http://tu-servidor:8086
INFLUX_TOKEN=tu_token
INFLUX_ORG=telemetria
INFLUX_BUCKET=riego

# MQTT
MQTT_HOST=mqtt://tu-broker:1883
MQTT_USER=mqtt_user
MQTT_PASSWORD=mqtt_password

# Seguridad
JWT_SECRET=cambia_esto_en_produccion
ENCRYPTION_KEY=tu_clave_de_32_caracteres_aqui
```

### 4. Inicializar base de datos

```bash
psql -h tu-host -U postgres -d telemetria_riego -f scripts/db-init.sql
```

O usar el script Node.js:

```bash
npm run db:init
```

### 5. Iniciar servidor

**Desarrollo:**
```bash
npm run dev
```

**Producción:**
```bash
npm start
```

---

## ⚙️ Configuración

### Crear Usuario Administrador

Primero, generar hash de contraseña:

```javascript
const bcrypt = require('bcryptjs');
const password = 'TuContraseñaSegura123!';
bcrypt.hash(password, 10).then(hash => console.log(hash));
```

Luego insertar en BD:

```sql
INSERT INTO usuario (nombre_usuario, email, password_hash, id_rol, activo)
VALUES (
    'admin',
    'admin@sta-sb.cl',
    '$2a$10$hash_generado_aqui',
    (SELECT id_rol FROM rol WHERE nombre_rol = 'administrador'),
    true
);
```

### Configurar Retención en InfluxDB

```bash
influx bucket update \
  --name riego \
  --retention 219000h  # 7 años (cumplimiento DGA)
```

---

## 📖 Uso

### 1. Iniciar Servidor

```bash
npm run dev
```

El servidor estará disponible en `http://localhost:3000`

### 2. Acceder a Documentación Swagger

```
http://localhost:3000/api-docs
```

### 3. Autenticarse

**Request:**
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@sta-sb.cl",
    "password": "TuContraseña123!"
  }'
```

**Response:**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "abc123...",
    "user": {
      "id": 1,
      "nombre": "admin",
      "email": "admin@sta-sb.cl",
      "rol": "administrador"
    }
  }
}
```

### 4. Usar el Token

```bash
curl -X GET http://localhost:3000/api/estaciones \
  -H "Authorization: Bearer tu_token_jwt_aqui"
```

### 5. Iniciar Simulador (Opcional)

```bash
npm run simulator
```

Esto iniciará la simulación de 30 estaciones publicando datos cada 5 minutos.

---

## 📁 Estructura del Proyecto

```
backend/
├── src/
│   ├── config/              # Configuraciones
│   │   ├── db.js           # PostgreSQL
│   │   ├── influx.js       # InfluxDB
│   │   ├── mqtt.js         # MQTT Client
│   │   └── swagger.js      # Swagger/OpenAPI
│   │
│   ├── middleware/          # Middlewares
│   │   ├── auth.js         # Autenticación JWT
│   │   ├── rbac.js         # Control de acceso
│   │   ├── validator.js    # Validación de datos
│   │   ├── errorHandler.js # Manejo de errores
│   │   ├── audit.js        # Auditoría
│   │   └── rateLimiter.js  # Rate limiting
│   │
│   ├── routes/              # Rutas API
│   │   ├── index.js        # Router principal
│   │   ├── auth.routes.js  # Autenticación
│   │   └── estaciones.routes.js # Estaciones
│   │
│   ├── services/            # Servicios de negocio
│   │   ├── mqttHandler.js      # Manejo MQTT
│   │   ├── influxWriter.js     # Escritura InfluxDB
│   │   ├── alertService.js     # Sistema de alertas
│   │   ├── dgaCompliance.js    # Cumplimiento DGA
│   │   └── reportGenerator.js  # Generación reportes
│   │
│   ├── utils/               # Utilidades
│   │   ├── logger.js       # Winston logger
│   │   └── security.js     # Funciones de seguridad
│   │
│   └── server.js            # Punto de entrada
│
├── simulador/               # Simulador de estaciones
│   └── index.js
│
├── scripts/                 # Scripts de utilidad
│   └── db-init.sql         # Inicialización BD
│
├── logs/                    # Archivos de log
├── reportes/                # Reportes generados
├── .env.example             # Ejemplo de variables de entorno
├── package.json
└── README.md
```

---

## 🔌 API Endpoints

### Autenticación

| Método | Endpoint | Descripción | Auth |
|--------|----------|-------------|------|
| POST | `/api/auth/register` | Registrar usuario | No |
| POST | `/api/auth/login` | Iniciar sesión | No |
| POST | `/api/auth/logout` | Cerrar sesión | Sí |
| POST | `/api/auth/refresh` | Renovar token | No |
| GET | `/api/auth/me` | Usuario actual | Sí |
| POST | `/api/auth/change-password` | Cambiar contraseña | Sí |

### Estaciones

| Método | Endpoint | Descripción | Permisos |
|--------|----------|-------------|----------|
| GET | `/api/estaciones` | Listar estaciones | VER_ESTACIONES |
| GET | `/api/estaciones/:id` | Obtener estación | VER_ESTACIONES |
| POST | `/api/estaciones` | Crear estación | CREAR_ESTACION |
| PUT | `/api/estaciones/:id` | Actualizar estación | EDITAR_ESTACION |
| DELETE | `/api/estaciones/:id` | Eliminar estación | ELIMINAR_ESTACION |
| GET | `/api/estaciones/:id/estado` | Estado en tiempo real | VER_ESTACIONES |

### Sensores y Lecturas

| Método | Endpoint | Descripción | Permisos |
|--------|----------|-------------|----------|
| GET | `/api/sensores` | Listar sensores | VER_ESTACIONES |
| GET | `/api/sensores/estacion/:id` | Sensores por estación | VER_ESTACIONES |
| GET | `/api/lecturas` | Últimas lecturas | VER_ESTACIONES |
| GET | `/api/lecturas/:estacionId` | Lecturas por estación | VER_ESTACIONES |

### Compuertas y Control

| Método | Endpoint | Descripción | Permisos |
|--------|----------|-------------|----------|
| GET | `/api/compuertas` | Listar compuertas | VER_ESTACIONES |
| GET | `/api/compuertas/:id` | Obtener compuerta | VER_ESTACIONES |
| POST | `/api/compuertas/:id/comando` | Enviar comando | CONTROLAR_COMPUERTAS |

### Alertas

| Método | Endpoint | Descripción | Permisos |
|--------|----------|-------------|----------|
| GET | `/api/alertas` | Listar alertas | VER_ESTACIONES |
| PUT | `/api/alertas/:id/notificar` | Marcar como notificada | - |

### Reportes

| Método | Endpoint | Descripción | Permisos |
|--------|----------|-------------|----------|
| POST | `/api/reportes/diario` | Generar reporte PDF | GENERAR_REPORTES |
| POST | `/api/reportes/exportar` | Exportar a Excel | EXPORTAR_DATOS |

### Cumplimiento DGA

| Método | Endpoint | Descripción | Permisos |
|--------|----------|-------------|----------|
| POST | `/api/dga/reporte-mensual` | Generar reporte DGA | Admin |
| GET | `/api/dga/verificar-cumplimiento` | Verificar cumplimiento | Admin |

### Estadísticas

| Método | Endpoint | Descripción | Permisos |
|--------|----------|-------------|----------|
| GET | `/api/estadisticas/alertas` | Stats de alertas | VER_ESTADISTICAS |
| GET | `/api/estadisticas/resumen` | Resumen general | VER_ESTADISTICAS |

---

## 🔒 Seguridad

### Características de Seguridad Implementadas

✅ **Autenticación JWT** con refresh tokens
✅ **RBAC** (Role-Based Access Control) con 3 roles
✅ **Helmet** para security headers
✅ **Rate Limiting** en endpoints críticos
✅ **Validación de inputs** con express-validator
✅ **Auditoría completa** de acciones
✅ **Logging estructurado** con Winston
✅ **Hashing de contraseñas** con bcrypt
✅ **Protección CSRF, XSS, SQL Injection**
✅ **SSL/TLS** ready

### Roles y Permisos

| Rol | Permisos |
|-----|----------|
| **Administrador** | Todos los permisos |
| **Operador** | Ver, controlar, generar reportes |
| **Visualizador** | Solo ver estaciones y estadísticas |

---

## 🧪 Testing

```bash
# Ejecutar tests
npm test

# Tests con coverage
npm run test:coverage

# Tests en modo watch
npm run test:watch
```

---

## 🚢 Despliegue

### Producción con PM2

```bash
# Instalar PM2
npm install -g pm2

# Iniciar aplicación
pm2 start src/server.js --name sta-sb

# Ver logs
pm2 logs sta-sb

# Monitoreo
pm2 monit

# Reiniciar
pm2 restart sta-sb
```

### Docker (Futuro)

```bash
docker build -t sta-sb-backend .
docker run -p 3000:3000 --env-file .env sta-sb-backend
```

---

## 📊 Cumplimiento Normativo DGA

El sistema cumple con:

✅ **Art. 5**: Lectura cada 5 minutos máximo
✅ **Art. 8**: Retención de 7 años de datos históricos
✅ **Art. 12**: Reporte mensual automático (antes del día 10)
✅ **Art. 15**: Precisión ±2% caudal, ±5cm nivel

---

## 🤝 Contribución

Para contribuir al proyecto:

1. Fork el repositorio
2. Crear una rama (`git checkout -b feature/nueva-funcionalidad`)
3. Commit cambios (`git commit -am 'Agregar funcionalidad'`)
4. Push a la rama (`git push origin feature/nueva-funcionalidad`)
5. Crear Pull Request

---

## 📝 Licencia

Proyecto académico - Universidad [Nombre]
Estudiantes: Gonzalo Scolari, Xavier Barrera
Tutor: Dragustín Fernández

---

## 📞 Soporte

- **Email**: soporte@sta-sb.cl
- **Documentación**: http://localhost:3000/api-docs
- **Issues**: GitHub Issues

---

## 🎯 Roadmap

- [x] Backend API completo
- [x] Autenticación y seguridad
- [x] Sistema de alertas
- [x] Cumplimiento DGA
- [ ] Frontend React
- [ ] Notificaciones email/SMS
- [ ] Dashboard en tiempo real con WebSocket
- [ ] App móvil
- [ ] Machine Learning para predicciones

---

**Desarrollado con ❤️ para OUA San Javier**
