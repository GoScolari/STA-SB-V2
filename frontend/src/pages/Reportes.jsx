import { useState, useEffect } from 'react';
import {
  FileText,
  Download,
  Calendar,
  TrendingUp,
  BarChart3,
  FileSpreadsheet,
  Clock,
  Filter,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { reportService, descargarArchivo } from '../services/reportService';
import { estacionService } from '../services/estacionService';

export const Reportes = () => {
  const [loading, setLoading] = useState(false);
  const [estaciones, setEstaciones] = useState([]);
  const [resumenEstadisticas, setResumenEstadisticas] = useState(null);
  const [tendencias, setTendencias] = useState([]);
  const [historial, setHistorial] = useState([]);

  // Formulario PDF
  const [formPDF, setFormPDF] = useState({
    fecha: new Date().toISOString().split('T')[0],
  });

  // Formulario Excel
  const [formExcel, setFormExcel] = useState({
    desde: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    hasta: new Date().toISOString().split('T')[0],
    estaciones: [],
    tiposDato: [],
  });

  // Formulario CSV
  const [formCSV, setFormCSV] = useState({
    tabla: 'lectura',
    desde: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    hasta: new Date().toISOString().split('T')[0],
  });

  // Filtros de tendencias
  const [filtrosTendencias, setFiltrosTendencias] = useState({
    dias: 30,
    estacion_id: '',
  });

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    try {
      const [estacionesData, resumen, historialData] = await Promise.all([
        estacionService.getEstaciones(),
        reportService.obtenerResumen(),
        reportService.obtenerHistorial({ limit: 10 }),
      ]);

      setEstaciones(estacionesData.data || estacionesData);
      setResumenEstadisticas(resumen.data);
      setHistorial(historialData.data || []);
    } catch (error) {
      console.error('Error cargando datos:', error);
      toast.error('Error al cargar datos iniciales');
    }
  };

  const handleGenerarPDF = async () => {
    try {
      setLoading(true);
      const response = await reportService.generarPDF(formPDF.fecha);
      const nombreArchivo = `reporte_${formPDF.fecha}.pdf`;
      descargarArchivo(response.data, nombreArchivo);
      toast.success('Reporte PDF generado exitosamente');
      cargarDatos(); // Recargar historial
    } catch (error) {
      console.error('Error generando PDF:', error);
      toast.error('Error al generar reporte PDF');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerarExcel = async () => {
    try {
      setLoading(true);
      const response = await reportService.generarExcel(formExcel);
      const nombreArchivo = `reporte_excel_${formExcel.desde}_${formExcel.hasta}.xlsx`;
      descargarArchivo(response.data, nombreArchivo);
      toast.success('Reporte Excel generado exitosamente');
      cargarDatos(); // Recargar historial
    } catch (error) {
      console.error('Error generando Excel:', error);
      toast.error('Error al generar reporte Excel');
    } finally {
      setLoading(false);
    }
  };

  const handleExportarCSV = async () => {
    try {
      setLoading(true);
      const response = await reportService.exportarCSV(formCSV);
      const nombreArchivo = `${formCSV.tabla}_${formCSV.desde}_${formCSV.hasta}.csv`;
      descargarArchivo(response.data, nombreArchivo);
      toast.success('Datos exportados a CSV exitosamente');
    } catch (error) {
      console.error('Error exportando CSV:', error);
      toast.error(error.response?.data?.message || 'Error al exportar datos');
    } finally {
      setLoading(false);
    }
  };

  const handleCargarTendencias = async () => {
    try {
      setLoading(true);
      const response = await reportService.obtenerTendencias(filtrosTendencias);
      setTendencias(response.data || []);
      toast.success('Tendencias cargadas exitosamente');
    } catch (error) {
      console.error('Error cargando tendencias:', error);
      toast.error('Error al cargar análisis de tendencias');
    } finally {
      setLoading(false);
    }
  };

  const toggleEstacionExcel = (idEstacion) => {
    setFormExcel((prev) => ({
      ...prev,
      estaciones: prev.estaciones.includes(idEstacion)
        ? prev.estaciones.filter((id) => id !== idEstacion)
        : [...prev.estaciones, idEstacion],
    }));
  };

  const tiposDatoDisponibles = [
    'temperatura',
    'humedad',
    'presion',
    'nivel_agua',
    'caudal',
    'ph',
  ];

  const toggleTipoDato = (tipo) => {
    setFormExcel((prev) => ({
      ...prev,
      tiposDato: prev.tiposDato.includes(tipo)
        ? prev.tiposDato.filter((t) => t !== tipo)
        : [...prev.tiposDato, tipo],
    }));
  };

  const formatearFecha = (fecha) => {
    return new Date(fecha).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatearTamano = (bytes) => {
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(2)} KB`;
    const mb = kb / 1024;
    return `${mb.toFixed(2)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reportes y Exportaciones</h1>
          <p className="text-gray-600">Generación de reportes y análisis de datos</p>
        </div>
      </div>

      {/* Resumen Estadístico */}
      {resumenEstadisticas && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Estaciones</p>
                <p className="text-2xl font-bold text-gray-900">
                  {resumenEstadisticas.total_estaciones}
                </p>
              </div>
              <BarChart3 className="w-8 h-8 text-blue-600" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Alertas (período)</p>
                <p className="text-2xl font-bold text-gray-900">
                  {resumenEstadisticas.alertas_por_severidad?.reduce(
                    (sum, item) => sum + parseInt(item.total),
                    0
                  ) || 0}
                </p>
              </div>
              <TrendingUp className="w-8 h-8 text-orange-600" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Comandos (período)</p>
                <p className="text-2xl font-bold text-gray-900">
                  {resumenEstadisticas.comandos_por_tipo?.reduce(
                    (sum, item) => sum + parseInt(item.total),
                    0
                  ) || 0}
                </p>
              </div>
              <FileText className="w-8 h-8 text-green-600" />
            </div>
          </div>
        </div>
      )}

      {/* Grid de Formularios */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Generar PDF */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <FileText className="w-5 h-5 text-red-600" />
            <h2 className="text-lg font-semibold text-gray-900">Reporte Diario PDF</h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Fecha del Reporte
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="date"
                  value={formPDF.fecha}
                  onChange={(e) => setFormPDF({ fecha: e.target.value })}
                  className="pl-10 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <button
              onClick={handleGenerarPDF}
              disabled={loading}
              className="w-full bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 disabled:bg-gray-400 flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              {loading ? 'Generando...' : 'Generar PDF'}
            </button>
          </div>
        </div>

        {/* Generar Excel */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <FileSpreadsheet className="w-5 h-5 text-green-600" />
            <h2 className="text-lg font-semibold text-gray-900">Reporte Excel</h2>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Desde
                </label>
                <input
                  type="date"
                  value={formExcel.desde}
                  onChange={(e) =>
                    setFormExcel({ ...formExcel, desde: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Hasta
                </label>
                <input
                  type="date"
                  value={formExcel.hasta}
                  onChange={(e) =>
                    setFormExcel({ ...formExcel, hasta: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Estaciones (opcional)
              </label>
              <div className="max-h-32 overflow-y-auto border border-gray-300 rounded-lg p-2 space-y-1">
                {estaciones.map((estacion) => (
                  <label
                    key={estacion.id_estacion}
                    className="flex items-center gap-2 hover:bg-gray-50 p-1 rounded cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={formExcel.estaciones.includes(estacion.id_estacion)}
                      onChange={() => toggleEstacionExcel(estacion.id_estacion)}
                      className="rounded border-gray-300"
                    />
                    <span className="text-sm">{estacion.nombre_estacion}</span>
                  </label>
                ))}
              </div>
            </div>

            <button
              onClick={handleGenerarExcel}
              disabled={loading}
              className="w-full bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:bg-gray-400 flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              {loading ? 'Generando...' : 'Generar Excel'}
            </button>
          </div>
        </div>

        {/* Exportar CSV */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <FileSpreadsheet className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-gray-900">Exportar CSV</h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tabla
              </label>
              <select
                value={formCSV.tabla}
                onChange={(e) => setFormCSV({ ...formCSV, tabla: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="lectura">Lecturas</option>
                <option value="alerta">Alertas</option>
                <option value="comando">Comandos</option>
                <option value="sensor">Sensores</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Desde
                </label>
                <input
                  type="date"
                  value={formCSV.desde}
                  onChange={(e) => setFormCSV({ ...formCSV, desde: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Hasta
                </label>
                <input
                  type="date"
                  value={formCSV.hasta}
                  onChange={(e) => setFormCSV({ ...formCSV, hasta: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <button
              onClick={handleExportarCSV}
              disabled={loading}
              className="w-full bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              {loading ? 'Exportando...' : 'Exportar CSV'}
            </button>
          </div>
        </div>

        {/* Análisis de Tendencias */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-purple-600" />
            <h2 className="text-lg font-semibold text-gray-900">Análisis de Tendencias</h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Período (días)
              </label>
              <select
                value={filtrosTendencias.dias}
                onChange={(e) =>
                  setFiltrosTendencias({ ...filtrosTendencias, dias: e.target.value })
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="7">Últimos 7 días</option>
                <option value="15">Últimos 15 días</option>
                <option value="30">Últimos 30 días</option>
                <option value="60">Últimos 60 días</option>
                <option value="90">Últimos 90 días</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Estación (opcional)
              </label>
              <select
                value={filtrosTendencias.estacion_id}
                onChange={(e) =>
                  setFiltrosTendencias({
                    ...filtrosTendencias,
                    estacion_id: e.target.value,
                  })
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Todas las estaciones</option>
                {estaciones.map((estacion) => (
                  <option key={estacion.id_estacion} value={estacion.id_estacion}>
                    {estacion.nombre_estacion}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleCargarTendencias}
              disabled={loading}
              className="w-full bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 disabled:bg-gray-400 flex items-center justify-center gap-2"
            >
              <Filter className="w-4 h-4" />
              {loading ? 'Cargando...' : 'Cargar Tendencias'}
            </button>

            {tendencias.tendencias && tendencias.tendencias.length > 0 && (
              <div className="mt-4 p-4 bg-purple-50 rounded-lg">
                <p className="text-sm font-medium text-gray-700 mb-2">
                  Estadísticas del Período:
                </p>
                <div className="space-y-1 text-sm text-gray-600">
                  <p>Promedio: {tendencias.estadisticas?.promedio?.toFixed(2)}</p>
                  <p>Máximo: {tendencias.estadisticas?.maximo?.toFixed(2)}</p>
                  <p>Mínimo: {tendencias.estadisticas?.minimo?.toFixed(2)}</p>
                  <p>
                    Desv. Estándar:{' '}
                    {tendencias.estadisticas?.desviacion_estandar?.toFixed(2)}
                  </p>
                  <p>
                    Total Registros: {tendencias.estadisticas?.total_registros}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Historial de Reportes */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-5 h-5 text-gray-600" />
          <h2 className="text-lg font-semibold text-gray-900">Historial de Reportes</h2>
        </div>

        {historial.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Nombre
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tipo
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tamaño
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Fecha Creación
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {historial.map((reporte, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {reporte.nombre}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-full ${
                          reporte.tipo === 'PDF'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-green-100 text-green-800'
                        }`}
                      >
                        {reporte.tipo}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {formatearTamano(reporte.tamano)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {formatearFecha(reporte.fecha_creacion)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-center text-gray-500 py-8">
            No hay reportes generados aún
          </p>
        )}
      </div>
    </div>
  );
};
