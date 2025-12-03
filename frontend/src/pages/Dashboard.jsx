import { useEffect, useState } from 'react';
import { dashboardService } from '../services/dashboardService';
import { StatCard } from '../components/common/StatCard';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import {
  Radio,
  Gauge,
  Bell,
  Activity,
  AlertTriangle,
  TrendingUp,
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

export const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const [statsData, alertsData] = await Promise.all([
        dashboardService.getStats(),
        dashboardService.getRecentAlerts(5),
      ]);
      setStats(statsData);
      setRecentAlerts(alertsData);
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  // Datos de ejemplo para gráficos
  const sensorData = [
    { name: 'Lun', nivel: 65, caudal: 45, temp: 22 },
    { name: 'Mar', nivel: 70, caudal: 52, temp: 24 },
    { name: 'Mié', nivel: 68, caudal: 48, temp: 23 },
    { name: 'Jue', nivel: 72, caudal: 55, temp: 25 },
    { name: 'Vie', nivel: 67, caudal: 50, temp: 23 },
    { name: 'Sáb', nivel: 75, caudal: 58, temp: 26 },
    { name: 'Dom', nivel: 71, caudal: 53, temp: 24 },
  ];

  const estacionesData = [
    { name: 'EST-001', activas: 12, inactivas: 1 },
    { name: 'EST-002', activas: 10, inactivas: 0 },
    { name: 'EST-003', activas: 15, inactivas: 2 },
    { name: 'EST-004', activas: 11, inactivas: 1 },
    { name: 'EST-005', activas: 13, inactivas: 0 },
  ];

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-600">
          Vista general del sistema de telemetría
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Estaciones Activas"
          value={stats?.estaciones_activas || 0}
          icon={Radio}
          color="blue"
          trend="up"
          trendValue="+5%"
        />
        <StatCard
          title="Sensores Activos"
          value={stats?.sensores_activos || 0}
          icon={Gauge}
          color="green"
          trend="up"
          trendValue="+2%"
        />
        <StatCard
          title="Alertas Pendientes"
          value={stats?.alertas_pendientes || 0}
          icon={Bell}
          color={stats?.alertas_pendientes > 0 ? 'red' : 'green'}
        />
        <StatCard
          title="Comandos Hoy"
          value={stats?.comandos_hoy || 0}
          icon={Activity}
          color="purple"
        />
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Sensor Trends Chart */}
        <div className="card">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">
            Tendencias de Sensores (Última Semana)
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={sensorData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey="nivel"
                stroke="#3b82f6"
                strokeWidth={2}
                name="Nivel (cm)"
              />
              <Line
                type="monotone"
                dataKey="caudal"
                stroke="#10b981"
                strokeWidth={2}
                name="Caudal (L/s)"
              />
              <Line
                type="monotone"
                dataKey="temp"
                stroke="#f59e0b"
                strokeWidth={2}
                name="Temperatura (°C)"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Stations Status Chart */}
        <div className="card">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">
            Estado de Estaciones
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={estacionesData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="activas" fill="#10b981" name="Sensores Activos" />
              <Bar dataKey="inactivas" fill="#ef4444" name="Sensores Inactivos" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Alerts */}
      <div className="card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Alertas Recientes</h3>
          <a href="/alertas" className="text-sm text-primary-600 hover:text-primary-700">
            Ver todas →
          </a>
        </div>

        {recentAlerts.length === 0 ? (
          <div className="py-8 text-center text-gray-500">
            <Bell className="mx-auto h-12 w-12 text-gray-300" />
            <p className="mt-2">No hay alertas recientes</p>
          </div>
        ) : (
          <div className="space-y-3">
            {recentAlerts.slice(0, 5).map((alert, index) => (
              <div
                key={index}
                className="flex items-start rounded-lg border border-gray-200 p-4 hover:bg-gray-50"
              >
                <div
                  className={`mr-4 rounded-full p-2 ${
                    alert.severidad === 'critica'
                      ? 'bg-red-100'
                      : alert.severidad === 'alta'
                      ? 'bg-orange-100'
                      : 'bg-yellow-100'
                  }`}
                >
                  <AlertTriangle
                    className={`h-5 w-5 ${
                      alert.severidad === 'critica'
                        ? 'text-red-600'
                        : alert.severidad === 'alta'
                        ? 'text-orange-600'
                        : 'text-yellow-600'
                    }`}
                  />
                </div>
                <div className="flex-1">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium text-gray-900">{alert.mensaje || `Alerta de ${alert.tipo_sensor}`}</p>
                      <p className="mt-1 text-sm text-gray-600">
                        {alert.nombre_estacion} - {alert.tipo_sensor}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        alert.severidad === 'critica'
                          ? 'bg-red-100 text-red-800'
                          : alert.severidad === 'alta'
                          ? 'bg-orange-100 text-orange-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}
                    >
                      {alert.severidad}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* System Status */}
      <div className="grid gap-6 md:grid-cols-3">
        <div className="card text-center">
          <TrendingUp className="mx-auto h-8 w-8 text-green-600" />
          <p className="mt-2 text-sm text-gray-600">Disponibilidad del Sistema</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">99.8%</p>
        </div>
        <div className="card text-center">
          <Activity className="mx-auto h-8 w-8 text-blue-600" />
          <p className="mt-2 text-sm text-gray-600">Lecturas Hoy</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">8,640</p>
        </div>
        <div className="card text-center">
          <Gauge className="mx-auto h-8 w-8 text-purple-600" />
          <p className="mt-2 text-sm text-gray-600">Promedio de Respuesta</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">45ms</p>
        </div>
      </div>
    </div>
  );
};
