import { useState, useEffect } from 'react';
import { dashboardService } from '../services/dashboardService';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Bell, AlertTriangle, AlertCircle, Info } from 'lucide-react';

export const Alertas = () => {
  const [alertas, setAlertas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    loadAlertas();
  }, []);

  const loadAlertas = async () => {
    try {
      const data = await dashboardService.getRecentAlerts(50);
      setAlertas(data);
    } catch (error) {
      console.error('Error loading alertas:', error);
    } finally {
      setLoading(false);
    }
  };

  const getSeverityIcon = (severidad) => {
    switch (severidad) {
      case 'critica':
        return AlertCircle;
      case 'alta':
        return AlertTriangle;
      case 'media':
        return Bell;
      default:
        return Info;
    }
  };

  const getSeverityColor = (severidad) => {
    switch (severidad) {
      case 'critica':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'alta':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'media':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default:
        return 'bg-blue-100 text-blue-800 border-blue-200';
    }
  };

  const filteredAlertas =
    filter === 'all'
      ? alertas
      : alertas.filter((a) => a.severidad === filter);

  const stats = {
    total: alertas.length,
    criticas: alertas.filter((a) => a.severidad === 'critica').length,
    altas: alertas.filter((a) => a.severidad === 'alta').length,
    medias: alertas.filter((a) => a.severidad === 'media').length,
  };

  if (loading) {
    return <LoadingSpinner size="lg" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Sistema de Alertas</h1>
        <p className="mt-1 text-sm text-gray-600">
          Monitoreo y gestión de alertas del sistema
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total</p>
              <p className="mt-2 text-3xl font-bold text-gray-900">{stats.total}</p>
            </div>
            <Bell className="h-8 w-8 text-gray-400" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Críticas</p>
              <p className="mt-2 text-3xl font-bold text-red-600">{stats.criticas}</p>
            </div>
            <AlertCircle className="h-8 w-8 text-red-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Altas</p>
              <p className="mt-2 text-3xl font-bold text-orange-600">{stats.altas}</p>
            </div>
            <AlertTriangle className="h-8 w-8 text-orange-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Medias</p>
              <p className="mt-2 text-3xl font-bold text-yellow-600">{stats.medias}</p>
            </div>
            <Info className="h-8 w-8 text-yellow-600" />
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex space-x-2">
        <button
          onClick={() => setFilter('all')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            filter === 'all'
              ? 'bg-primary-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          Todas
        </button>
        <button
          onClick={() => setFilter('critica')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            filter === 'critica'
              ? 'bg-red-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          Críticas
        </button>
        <button
          onClick={() => setFilter('alta')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            filter === 'alta'
              ? 'bg-orange-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          Altas
        </button>
        <button
          onClick={() => setFilter('media')}
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            filter === 'media'
              ? 'bg-yellow-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          Medias
        </button>
      </div>

      {/* Lista de alertas */}
      <div className="space-y-3">
        {filteredAlertas.length === 0 ? (
          <div className="card py-12 text-center">
            <Bell className="mx-auto h-12 w-12 text-gray-300" />
            <p className="mt-4 text-gray-500">No hay alertas para mostrar</p>
          </div>
        ) : (
          filteredAlertas.map((alerta, index) => {
            const Icon = getSeverityIcon(alerta.severidad);
            const colorClass = getSeverityColor(alerta.severidad);

            return (
              <div
                key={index}
                className={`flex items-start rounded-lg border p-4 ${colorClass}`}
              >
                <div className="flex-shrink-0">
                  <Icon className="h-6 w-6" />
                </div>
                <div className="ml-4 flex-1">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold">
                        {alerta.mensaje || `Alerta de ${alerta.tipo_sensor}`}
                      </h3>
                      <p className="mt-1 text-sm">
                        {alerta.nombre_estacion} - {alerta.tipo_sensor}
                      </p>
                    </div>
                    <span className="rounded-full bg-white bg-opacity-50 px-3 py-1 text-xs font-medium">
                      {alerta.severidad?.toUpperCase()}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center text-sm">
                    <span className="text-xs opacity-75">
                      {alerta.fecha_alerta
                        ? new Date(alerta.fecha_alerta).toLocaleString('es-CL')
                        : 'Hace unos minutos'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
