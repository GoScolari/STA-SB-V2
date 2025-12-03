import api from './api';

export const dashboardService = {
  async getStats() {
    const response = await api.get('/estadisticas/resumen');
    return response.data.data;
  },

  async getRecentAlerts(limit = 5) {
    const response = await api.get(`/alertas?limit=${limit}`);
    return response.data;
  },

  async getEstaciones() {
    const response = await api.get('/estaciones');
    return response.data.data || response.data;
  },

  async getSensores() {
    const response = await api.get('/sensores');
    return response.data;
  },

  async getCompuertas() {
    const response = await api.get('/compuertas');
    return response.data;
  },

  async getAlertsStats(desde, hasta) {
    const response = await api.get('/estadisticas/alertas', {
      params: { desde, hasta },
    });
    return response.data.data;
  },
};
