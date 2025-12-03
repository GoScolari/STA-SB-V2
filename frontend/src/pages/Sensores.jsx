import { useState, useEffect } from 'react';
import { dashboardService } from '../services/dashboardService';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Gauge, Droplet, Thermometer, Wind } from 'lucide-react';

export const Sensores = () => {
  const [sensores, setSensores] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSensores();
  }, []);

  const loadSensores = async () => {
    try {
      const data = await dashboardService.getSensores();
      setSensores(data);
    } catch (error) {
      console.error('Error loading sensores:', error);
    } finally {
      setLoading(false);
    }
  };

  const getSensorIcon = (tipo) => {
    switch (tipo) {
      case 'nivel_agua':
        return Droplet;
      case 'temperatura':
        return Thermometer;
      case 'caudal':
        return Wind;
      default:
        return Gauge;
    }
  };

  const getSensorColor = (tipo) => {
    switch (tipo) {
      case 'nivel_agua':
        return 'blue';
      case 'temperatura':
        return 'orange';
      case 'caudal':
        return 'green';
      default:
        return 'gray';
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Sensores</h1>
        <p className="mt-1 text-sm text-gray-600">
          Monitoreo en tiempo real de sensores del sistema
        </p>
      </div>

      {/* Grid de sensores */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {sensores.map((sensor) => {
          const Icon = getSensorIcon(sensor.tipo_sensor);
          const color = getSensorColor(sensor.tipo_sensor);

          return (
            <div key={sensor.id_sensor} className="card hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex items-center">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-lg bg-${color}-100`}
                  >
                    <Icon className={`h-6 w-6 text-${color}-600`} />
                  </div>
                  <div className="ml-4">
                    <h3 className="text-lg font-semibold text-gray-900">
                      {sensor.tipo_sensor.replace('_', ' ').toUpperCase()}
                    </h3>
                    <p className="text-sm text-gray-500">
                      {sensor.nombre_estacion}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    sensor.estado
                      ? 'bg-green-100 text-green-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {sensor.estado ? 'Activo' : 'Inactivo'}
                </span>
              </div>

              <div className="mt-4">
                <div className="flex items-baseline">
                  <p className="text-3xl font-bold text-gray-900">
                    {sensor.ultimo_valor || '---'}
                  </p>
                  <p className="ml-2 text-sm text-gray-500">
                    {sensor.unidad_medida}
                  </p>
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  Última actualización: hace 5 min
                </p>
              </div>

              <div className="mt-4 flex space-x-2">
                <button className="btn-primary flex-1 text-sm">Ver Historial</button>
                <button className="btn-secondary text-sm">Configurar</button>
              </div>
            </div>
          );
        })}
      </div>

      {sensores.length === 0 && (
        <div className="card py-12 text-center">
          <Gauge className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-4 text-gray-500">No hay sensores registrados</p>
        </div>
      )}
    </div>
  );
};
