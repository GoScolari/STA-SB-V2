const swaggerJsdoc = require("swagger-jsdoc");

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "API Telemetría Riego - San Javier",
      version: "2.0.0",
      description: "Sistema Integral de Telemetría para Canales de Riego con Autenticación JWT",
      contact: {
        name: "Equipo STA-SB",
        email: "soporte@sta-sb.cl",
      },
    },
    servers: [
      {
        url: "http://localhost:3000",
        description: "Servidor de desarrollo",
      },
      {
        url: "https://api-sta-sb.com",
        description: "Servidor de producción",
      },
    ],
    tags: [
      { name: "Autenticación", description: "Endpoints de autenticación y gestión de sesión" },
      { name: "Estaciones", description: "Gestión de estaciones de monitoreo" },
      { name: "Sensores", description: "Gestión de sensores" },
      { name: "Compuertas", description: "Control remoto de compuertas" },
      { name: "Alertas", description: "Sistema de alertas y notificaciones" },
      { name: "Comandos", description: "Historial de comandos ejecutados" },
      { name: "Lecturas", description: "Lecturas de sensores desde InfluxDB" },
      { name: "Usuarios", description: "Gestión de usuarios del sistema" },
      { name: "Reportes", description: "Generación de reportes PDF y Excel" },
      { name: "Cumplimiento DGA", description: "Cumplimiento normativo DGA" },
      { name: "Estadísticas", description: "Estadísticas y analíticas del sistema" },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Ingrese el token JWT obtenido desde /api/auth/login",
        },
      },
      schemas: {
        Error: {
          type: "object",
          properties: {
            success: {
              type: "boolean",
              example: false,
            },
            message: {
              type: "string",
              example: "Error al procesar la solicitud",
            },
          },
        },
        Usuario: {
          type: "object",
          properties: {
            id: { type: "integer" },
            nombre: { type: "string" },
            email: { type: "string" },
            rol: { type: "string" },
          },
        },
        LoginRequest: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: {
              type: "string",
              format: "email",
              example: "admin@sta-sb.cl",
            },
            password: {
              type: "string",
              format: "password",
              example: "Admin123!",
            },
          },
        },
        LoginResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            message: { type: "string" },
            data: {
              type: "object",
              properties: {
                user: { $ref: "#/components/schemas/Usuario" },
                token: { type: "string" },
                refreshToken: { type: "string" },
                expiresIn: { type: "string" },
              },
            },
          },
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ["./src/routes/*.js"],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
