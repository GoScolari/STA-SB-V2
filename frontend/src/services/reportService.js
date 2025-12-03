import api from './api';

/**
 * Servicio para gestión de reportes
 */
export const reportService = {
  /**
   * Generar reporte PDF
   */
  async generarPDF(fecha) {
    const response = await api.post('/reportes/generar/pdf', { fecha }, {
      responseType: 'blob', // Importante para manejar archivos
    });
    return response;
  },

  /**
   * Generar reporte Excel
   */
  async generarExcel(params) {
    const response = await api.post('/reportes/generar/excel', params, {
      responseType: 'blob',
    });
    return response;
  },

  /**
   * Obtener análisis de tendencias
   */
  async obtenerTendencias(params = {}) {
    const response = await api.get('/reportes/estadisticas/tendencias', { params });
    return response.data;
  },

  /**
   * Obtener resumen estadístico
   */
  async obtenerResumen(params = {}) {
    const response = await api.get('/reportes/estadisticas/resumen', { params });
    return response.data;
  },

  /**
   * Exportar datos a CSV
   */
  async exportarCSV(params) {
    const response = await api.post('/reportes/exportar/csv', params, {
      responseType: 'blob',
    });
    return response;
  },

  /**
   * Obtener historial de reportes
   */
  async obtenerHistorial(params = {}) {
    const response = await api.get('/reportes/historial', { params });
    return response.data;
  },
};

/**
 * Función auxiliar para descargar archivos blob
 */
export const descargarArchivo = (blob, nombreArchivo) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nombreArchivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};
