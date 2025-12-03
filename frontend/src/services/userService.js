import api from './api';

export const userService = {
  // Obtener todos los usuarios
  async getUsers(params = {}) {
    const response = await api.get('/usuarios', { params });
    return response.data;
  },

  // Obtener un usuario por ID
  async getUserById(id) {
    const response = await api.get(`/usuarios/${id}`);
    return response.data.data;
  },

  // Crear nuevo usuario
  async createUser(userData) {
    const response = await api.post('/usuarios', userData);
    return response.data;
  },

  // Actualizar usuario
  async updateUser(id, userData) {
    const response = await api.put(`/usuarios/${id}`, userData);
    return response.data;
  },

  // Eliminar usuario
  async deleteUser(id) {
    const response = await api.delete(`/usuarios/${id}`);
    return response.data;
  },

  // Cambiar contraseña
  async changePassword(id, passwordData) {
    const response = await api.put(`/usuarios/${id}/password`, passwordData);
    return response.data;
  },

  // Obtener roles disponibles
  async getRoles() {
    const response = await api.get('/roles');
    return response.data.data || response.data;
  },

  // Activar/Desactivar usuario
  async toggleUserStatus(id) {
    const response = await api.patch(`/usuarios/${id}/toggle-status`);
    return response.data;
  },
};
