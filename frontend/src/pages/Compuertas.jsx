import { useState, useEffect } from 'react';
import { dashboardService } from '../services/dashboardService';
import api from '../services/api';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Modal } from '../components/common/Modal';
import { DoorOpen, DoorClosed, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export const Compuertas = () => {
  const { hasPermission, user } = useAuth();
  const [compuertas, setCompuertas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCompuerta, setSelectedCompuerta] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [comandoForm, setComandoForm] = useState({
    tipo_comando: 'abrir',
    parametro: '100',
  });

  useEffect(() => {
    loadCompuertas();
  }, []);

  const loadCompuertas = async () => {
    try {
      const data = await dashboardService.getCompuertas();
      setCompuertas(data);
    } catch (error) {
      console.error('Error loading compuertas:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEnviarComando = async (e) => {
    e.preventDefault();
    if (!selectedCompuerta) return;

    try {
      await api.post(`/compuertas/${selectedCompuerta.id_compuerta}/comando`, {
        ...comandoForm,
        id_usuario: user.id_usuario,
      });
      toast.success('Comando enviado exitosamente');
      setShowModal(false);
      loadCompuertas();
    } catch (error) {
      toast.error('Error al enviar comando');
    }
  };

  const canControl = hasPermission('controlar_compuertas');

  if (loading) {
    return <LoadingSpinner size="lg" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Control de Compuertas</h1>
        <p className="mt-1 text-sm text-gray-600">
          Gestión y control remoto de compuertas
        </p>
      </div>

      {/* Grid de compuertas */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {compuertas.map((compuerta) => (
          <div key={compuerta.id_compuerta} className="card hover:shadow-lg transition-shadow">
            <div className="flex items-start justify-between">
              <div className="flex items-center">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-lg ${
                    compuerta.estado_actual === 'abierta'
                      ? 'bg-green-100'
                      : 'bg-gray-100'
                  }`}
                >
                  {compuerta.estado_actual === 'abierta' ? (
                    <DoorOpen className="h-6 w-6 text-green-600" />
                  ) : (
                    <DoorClosed className="h-6 w-6 text-gray-600" />
                  )}
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-semibold text-gray-900">
                    Compuerta {compuerta.id_compuerta}
                  </h3>
                  <p className="text-sm text-gray-500">
                    {compuerta.nombre_estacion}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  compuerta.estado_actual === 'abierta'
                    ? 'bg-green-100 text-green-800'
                    : 'bg-gray-100 text-gray-800'
                }`}
              >
                {compuerta.estado_actual || 'Desconocido'}
              </span>
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Apertura:</span>
                <span className="font-medium text-gray-900">
                  {compuerta.porcentaje_apertura || 0}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-gray-200">
                <div
                  className="h-2 rounded-full bg-green-600 transition-all"
                  style={{ width: `${compuerta.porcentaje_apertura || 0}%` }}
                ></div>
              </div>
            </div>

            <div className="mt-4 flex space-x-2">
              {canControl ? (
                <button
                  onClick={() => {
                    setSelectedCompuerta(compuerta);
                    setShowModal(true);
                  }}
                  className="btn-primary flex-1 text-sm"
                >
                  Controlar
                </button>
              ) : (
                <button disabled className="btn-secondary flex-1 text-sm">
                  <Lock className="mr-2 h-4 w-4" />
                  Sin permisos
                </button>
              )}
              <button className="btn-secondary text-sm">Ver Estado</button>
            </div>
          </div>
        ))}
      </div>

      {compuertas.length === 0 && (
        <div className="card py-12 text-center">
          <DoorOpen className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-4 text-gray-500">No hay compuertas registradas</p>
        </div>
      )}

      {/* Modal de control */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={`Control de Compuerta ${selectedCompuerta?.id_compuerta}`}
      >
        <form onSubmit={handleEnviarComando} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Comando
            </label>
            <select
              value={comandoForm.tipo_comando}
              onChange={(e) =>
                setComandoForm({ ...comandoForm, tipo_comando: e.target.value })
              }
              className="input-field mt-1"
            >
              <option value="abrir">Abrir</option>
              <option value="cerrar">Cerrar</option>
              <option value="posicionar">Posicionar</option>
            </select>
          </div>

          {comandoForm.tipo_comando === 'posicionar' && (
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Porcentaje de Apertura (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={comandoForm.parametro}
                onChange={(e) =>
                  setComandoForm({ ...comandoForm, parametro: e.target.value })
                }
                className="input-field mt-1"
              />
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Enviar Comando
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
