import { useState, useEffect } from 'react';
import { dashboardService } from '../services/dashboardService';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Radio, MapPin, Activity, AlertCircle } from 'lucide-react';

export const Estaciones = () => {
  const [estaciones, setEstaciones] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEstaciones();
  }, []);

  const loadEstaciones = async () => {
    try {
      const data = await dashboardService.getEstaciones();
      setEstaciones(data);
    } catch (error) {
      console.error('Error loading estaciones:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Estaciones de Monitoreo</h1>
        <p className="mt-1 text-sm text-gray-600">
          Gestión y monitoreo de estaciones de telemetría
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Estaciones</p>
              <p className="mt-2 text-3xl font-bold text-gray-900">
                {estaciones.length}
              </p>
            </div>
            <div className="rounded-full bg-blue-500 p-3">
              <Radio className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Activas</p>
              <p className="mt-2 text-3xl font-bold text-green-600">
                {estaciones.filter((e) => e.estado).length}
              </p>
            </div>
            <div className="rounded-full bg-green-500 p-3">
              <Activity className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Inactivas</p>
              <p className="mt-2 text-3xl font-bold text-red-600">
                {estaciones.filter((e) => !e.estado).length}
              </p>
            </div>
            <div className="rounded-full bg-red-500 p-3">
              <AlertCircle className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Ubicaciones</p>
              <p className="mt-2 text-3xl font-bold text-purple-600">
                {new Set(estaciones.map((e) => e.id_ubicacion)).size}
              </p>
            </div>
            <div className="rounded-full bg-purple-500 p-3">
              <MapPin className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>
      </div>

      {/* Grid de estaciones */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {estaciones.map((estacion) => (
          <div key={estacion.id_estacion} className="card hover:shadow-lg transition-shadow">
            <div className="flex items-start justify-between">
              <div className="flex items-center">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-lg ${
                    estacion.estado ? 'bg-green-100' : 'bg-red-100'
                  }`}
                >
                  <Radio
                    className={`h-6 w-6 ${
                      estacion.estado ? 'text-green-600' : 'text-red-600'
                    }`}
                  />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {estacion.nombre_estacion}
                  </h3>
                  <p className="text-sm text-gray-500">ID: {estacion.id_estacion}</p>
                </div>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  estacion.estado
                    ? 'bg-green-100 text-green-800'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {estacion.estado ? 'Activa' : 'Inactiva'}
              </span>
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex items-center text-sm text-gray-600">
                <MapPin className="mr-2 h-4 w-4" />
                Ubicación ID: {estacion.id_ubicacion}
              </div>
              <div className="flex items-center text-sm text-gray-600">
                <Activity className="mr-2 h-4 w-4" />
                {estacion.descripcion || 'Estación de monitoreo'}
              </div>
            </div>

            <div className="mt-4 flex space-x-2">
              <button className="btn-primary flex-1 text-sm">Ver Detalles</button>
              <button className="btn-secondary text-sm">Configurar</button>
            </div>
          </div>
        ))}
      </div>

      {estaciones.length === 0 && (
        <div className="card py-12 text-center">
          <Radio className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-4 text-gray-500">No hay estaciones registradas</p>
        </div>
      )}
    </div>
  );
};
