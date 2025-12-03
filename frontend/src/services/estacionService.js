import api from './api';

/**
 * Servicio para gestión de estaciones
 */
export const estacionService = {
  /**
   * Obtener todas las estaciones
   */
  async getEstaciones(params = {}) {
    const response = await api.get('/estaciones', { params });
    return response.data;
  },

  /**
   * Obtener una estación por ID
   */
  async getEstacionById(id) {
    const response = await api.get(`/estaciones/${id}`);
    return response.data;
  },

  /**
   * Crear nueva estación
   */
  async createEstacion(estacionData) {
    const response = await api.post('/estaciones', estacionData);
    return response.data;
  },

  /**
   * Actualizar estación
   */
  async updateEstacion(id, estacionData) {
    const response = await api.put(`/estaciones/${id}`, estacionData);
    return response.data;
  },

  /**
   * Eliminar estación
   */
  async deleteEstacion(id) {
    const response = await api.delete(`/estaciones/${id}`);
    return response.data;
  },

  /**
   * Obtener sensores de una estación
   */
  async getSensoresByEstacion(estacionId) {
    const response = await api.get(`/sensores/estacion/${estacionId}`);
    return response.data;
  },
};
