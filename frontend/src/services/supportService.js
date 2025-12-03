import api from './api';

export const supportService = {
  // ============ TICKETS ============
  async getTickets(filters = {}) {
    const response = await api.get('/soporte/tickets', { params: filters });
    return response.data;
  },

  async getTicketById(id) {
    const response = await api.get(`/soporte/tickets/${id}`);
    return response.data;
  },

  async createTicket(ticketData) {
    const response = await api.post('/soporte/tickets', ticketData);
    return response.data;
  },

  async updateTicket(id, updates) {
    const response = await api.put(`/soporte/tickets/${id}`, updates);
    return response.data;
  },

  async addComment(ticketId, comment) {
    const response = await api.post(`/soporte/tickets/${ticketId}/comments`, {
      comment,
    });
    return response.data;
  },

  // ============ FAQ ============
  async getFAQs(categoria = null) {
    // Mock data - implementar endpoint en backend
    const faqs = [
      {
        id: 1,
        pregunta: '¿Cómo puedo restablecer mi contraseña?',
        respuesta:
          'Puede solicitar un restablecimiento de contraseña desde la página de inicio de sesión haciendo clic en "¿Olvidó su contraseña?". Recibirá un correo electrónico con instrucciones para crear una nueva contraseña.',
        categoria: 'Cuenta',
      },
      {
        id: 2,
        pregunta: '¿Cómo controlo una compuerta?',
        respuesta:
          'Vaya a la sección "Compuertas" en el menú principal. Seleccione la compuerta que desea controlar y use los botones de apertura/cierre. Solo usuarios con rol de Operador o Administrador pueden controlar compuertas.',
        categoria: 'Operación',
      },
      {
        id: 3,
        pregunta: '¿Cómo genero un reporte?',
        respuesta:
          'En la sección "Reportes", seleccione el tipo de reporte (diario o personalizado), elija el rango de fechas y haga clic en "Generar". Puede exportar en formato PDF o Excel.',
        categoria: 'Reportes',
      },
      {
        id: 4,
        pregunta: '¿Qué significan las alertas de severidad crítica?',
        respuesta:
          'Las alertas críticas indican situaciones que requieren atención inmediata, como niveles de agua peligrosamente altos o bajos, fallos en sensores, o valores fuera de rangos operativos seguros.',
        categoria: 'Alertas',
      },
      {
        id: 5,
        pregunta: '¿Cómo veo el historial de datos?',
        respuesta:
          'Acceda a la sección "Estaciones", seleccione una estación y haga clic en "Ver Historial". Puede filtrar por sensor y rango de fechas para visualizar gráficos históricos.',
        categoria: 'Datos',
      },
      {
        id: 6,
        pregunta: '¿Qué hago si un sensor muestra datos erróneos?',
        respuesta:
          'Primero verifique la conexión física del sensor. Si el problema persiste, cree un ticket de soporte en la sección "Soporte" describiendo el problema. Un técnico revisará el sensor.',
        categoria: 'Mantenimiento',
      },
    ];

    return categoria
      ? faqs.filter((faq) => faq.categoria === categoria)
      : faqs;
  },

  getFAQCategories() {
    return ['Cuenta', 'Operación', 'Reportes', 'Alertas', 'Datos', 'Mantenimiento'];
  },

  // ============ CHAT ============
  async sendChatMessage(message) {
    // Simulación - implementar WebSocket o endpoint real en producción
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          id: Date.now(),
          message: `Gracias por contactarnos. Un agente de soporte revisará su consulta "${message}" y le responderá a la brevedad. El tiempo promedio de respuesta es de 15 minutos.`,
          sender: 'bot',
          timestamp: new Date().toISOString(),
        });
      }, 1000);
    });
  },

  async getChatHistory() {
    // Mock - implementar endpoint real
    return [
      {
        id: 1,
        message: '¡Hola! ¿En qué puedo ayudarte hoy?',
        sender: 'bot',
        timestamp: new Date(Date.now() - 3600000).toISOString(),
      },
    ];
  },
};
