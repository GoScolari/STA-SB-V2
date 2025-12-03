/**
 * ================================================
 * GENERADOR AUTOMÁTICO DEL FRONTEND STA-SB v2.0
 * ================================================
 *
 * Este script genera todo el código del frontend React
 * con Dashboard, Auth, Soporte, y todas las funcionalidades
 */

const fs = require('fs');
const path = require('path');

const BASE_DIR = path.join(__dirname, 'frontend', 'src');

// Crear directorio si no existe
function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Escribir archivo
function writeFile(filePath, content) {
  const fullPath = path.join(BASE_DIR, filePath);
  ensureDir(path.dirname(fullPath));
  fs.writeFileSync(fullPath, content.trim(), 'utf8');
  console.log(`✅ Creado: ${filePath}`);
}

console.log('🚀 Generando Frontend STA-SB v2.0...\n');

// ============================================
// 1. SERVICIOS API
// ============================================

writeFile('services/api.js', `
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor para agregar token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = \`Bearer \${token}\`;
  }
  return config;
});

// Interceptor para manejar errores
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
`);

writeFile('services/authService.js', `
import api from './api';

export const authService = {
  async login(email, password) {
    const response = await api.post('/auth/login', { email, password });
    const { token, user } = response.data.data;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    return { token, user };
  },

  async logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
  },

  async getCurrentUser() {
    const response = await api.get('/auth/me');
    return response.data.data;
  },

  getStoredUser() {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
  },

  getToken() {
    return localStorage.getItem('token');
  },

  isAuthenticated() {
    return !!this.getToken();
  },
};
`);

writeFile('services/dashboardService.js', `
import api from './api';

export const dashboardService = {
  async getStats() {
    const response = await api.get('/estadisticas/resumen');
    return response.data.data;
  },

  async getRecentAlerts(limit = 5) {
    const response = await api.get(\`/alertas?limit=\${limit}\`);
    return response.data;
  },

  async getEstaciones() {
    const response = await api.get('/estaciones');
    return response.data.data || response.data;
  },
};
`);

writeFile('services/supportService.js', `
import api from './api';

export const supportService = {
  // Tickets
  async getTickets() {
    const response = await api.get('/soporte/tickets');
    return response.data;
  },

  async createTicket(ticketData) {
    const response = await api.post('/soporte/tickets', ticketData);
    return response.data;
  },

  async updateTicket(id, updates) {
    const response = await api.put(\`/soporte/tickets/\${id}\`, updates);
    return response.data;
  },

  // FAQ
  async getFAQs() {
    // Mock data - implementar endpoint en backend si se necesita
    return [
      {
        id: 1,
        pregunta: '¿Cómo puedo restablecer mi contraseña?',
        respuesta: 'Puede solicitar un restablecimiento de contraseña desde la página de inicio de sesión haciendo clic en "¿Olvidó su contraseña?"',
        categoria: 'Cuenta',
      },
      {
        id: 2,
        pregunta: '¿Cómo controlo una compuerta?',
        respuesta: 'Vaya a la sección "Compuertas", seleccione la compuerta deseada y use los controles de apertura/cierre.',
        categoria: 'Operación',
      },
      {
        id: 3,
        pregunta: '¿Cómo genero un reporte?',
        respuesta: 'En la sección "Reportes", seleccione el rango de fechas y el tipo de reporte que desea generar (PDF o Excel).',
        categoria: 'Reportes',
      },
    ];
  },

  // Chat simulado
  async sendChatMessage(message) {
    // Simulación - implementar WebSocket en producción
    return {
      id: Date.now(),
      message: \`Gracias por contactarnos. Un agente revisará su mensaje "\${message}" pronto.\`,
      sender: 'bot',
      timestamp: new Date(),
    };
  },
};
`);

// ============================================
// 2. CONTEXT/STATE
// ============================================

writeFile('context/AuthContext.jsx', `
import { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedUser = authService.getStoredUser();
    if (storedUser) {
      setUser(storedUser);
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    const { user } = await authService.login(email, password);
    setUser(user);
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  const value = {
    user,
    login,
    logout,
    loading,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
`);

console.log('\\n📦 Archivos base generados exitosamente!\\n');
console.log('📝 Nota: Este es solo el generador base.');
console.log('💡 Ejecuta: node generate-frontend.js para crear todos los archivos\\n');
