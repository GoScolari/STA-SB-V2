import { useState, useEffect } from 'react';
import { supportService } from '../../services/supportService';
import { Modal } from '../common/Modal';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { Plus, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

export const Tickets = () => {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    titulo: '',
    descripcion: '',
    prioridad: 'media',
    categoria: 'tecnico',
  });

  useEffect(() => {
    loadTickets();
  }, []);

  const loadTickets = async () => {
    try {
      // Mock data - implementar endpoint en backend
      const mockTickets = [
        {
          id: 1,
          titulo: 'Sensor de nivel no responde',
          descripcion: 'El sensor EST-003-S2 no está enviando datos',
          estado: 'abierto',
          prioridad: 'alta',
          categoria: 'tecnico',
          fecha_creacion: new Date(Date.now() - 86400000).toISOString(),
          usuario: user.nombre,
        },
        {
          id: 2,
          titulo: 'Consulta sobre reportes DGA',
          descripcion: '¿Cómo genero el reporte mensual para la DGA?',
          estado: 'en_progreso',
          prioridad: 'media',
          categoria: 'consulta',
          fecha_creacion: new Date(Date.now() - 172800000).toISOString(),
          usuario: user.nombre,
        },
      ];
      setTickets(mockTickets);
    } catch (error) {
      toast.error('Error al cargar tickets');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await supportService.createTicket(formData);
      toast.success('Ticket creado exitosamente');
      setShowModal(false);
      setFormData({
        titulo: '',
        descripcion: '',
        prioridad: 'media',
        categoria: 'tecnico',
      });
      loadTickets();
    } catch (error) {
      toast.error('Error al crear ticket');
    }
  };

  const getStatusColor = (estado) => {
    switch (estado) {
      case 'abierto':
        return 'bg-blue-100 text-blue-800';
      case 'en_progreso':
        return 'bg-yellow-100 text-yellow-800';
      case 'cerrado':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (prioridad) => {
    switch (prioridad) {
      case 'alta':
        return 'bg-red-100 text-red-800';
      case 'media':
        return 'bg-orange-100 text-orange-800';
      case 'baja':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (estado) => {
    switch (estado) {
      case 'abierto':
        return <AlertCircle className="h-5 w-5 text-blue-600" />;
      case 'en_progreso':
        return <Clock className="h-5 w-5 text-yellow-600" />;
      case 'cerrado':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      default:
        return null;
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" />;
  }

  return (
    <div className="space-y-6">
      {/* Header con botón de nuevo ticket */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Mis Tickets</h2>
          <p className="mt-1 text-sm text-gray-600">
            Gestiona tus solicitudes de soporte
          </p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary">
          <Plus className="mr-2 h-4 w-4" />
          Nuevo Ticket
        </button>
      </div>

      {/* Lista de tickets */}
      <div className="space-y-4">
        {tickets.length === 0 ? (
          <div className="card text-center py-12">
            <AlertCircle className="mx-auto h-12 w-12 text-gray-300" />
            <p className="mt-4 text-gray-500">No tienes tickets abiertos</p>
            <button
              onClick={() => setShowModal(true)}
              className="btn-primary mt-4"
            >
              Crear Primer Ticket
            </button>
          </div>
        ) : (
          tickets.map((ticket) => (
            <div key={ticket.id} className="card hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex items-start space-x-4 flex-1">
                  <div className="mt-1">{getStatusIcon(ticket.estado)}</div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-lg font-medium text-gray-900">
                          {ticket.titulo}
                        </h3>
                        <p className="mt-1 text-sm text-gray-600">
                          {ticket.descripcion}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center space-x-4 text-sm">
                      <span className={`rounded-full px-3 py-1 text-xs font-medium ${getStatusColor(ticket.estado)}`}>
                        {ticket.estado.replace('_', ' ')}
                      </span>
                      <span className={`rounded-full px-3 py-1 text-xs font-medium ${getPriorityColor(ticket.prioridad)}`}>
                        Prioridad {ticket.prioridad}
                      </span>
                      <span className="text-gray-500">
                        {new Date(ticket.fecha_creacion).toLocaleDateString('es-CL')}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal de nuevo ticket */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Crear Nuevo Ticket"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Título
            </label>
            <input
              type="text"
              required
              value={formData.titulo}
              onChange={(e) =>
                setFormData({ ...formData, titulo: e.target.value })
              }
              className="input-field mt-1"
              placeholder="Describe brevemente el problema"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Descripción
            </label>
            <textarea
              required
              rows={4}
              value={formData.descripcion}
              onChange={(e) =>
                setFormData({ ...formData, descripcion: e.target.value })
              }
              className="input-field mt-1"
              placeholder="Proporciona detalles sobre el problema"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Prioridad
              </label>
              <select
                value={formData.prioridad}
                onChange={(e) =>
                  setFormData({ ...formData, prioridad: e.target.value })
                }
                className="input-field mt-1"
              >
                <option value="baja">Baja</option>
                <option value="media">Media</option>
                <option value="alta">Alta</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                Categoría
              </label>
              <select
                value={formData.categoria}
                onChange={(e) =>
                  setFormData({ ...formData, categoria: e.target.value })
                }
                className="input-field mt-1"
              >
                <option value="tecnico">Técnico</option>
                <option value="consulta">Consulta</option>
                <option value="mejora">Mejora</option>
                <option value="error">Error/Bug</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Crear Ticket
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
