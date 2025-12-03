import { useState, useEffect } from 'react';
import { userService } from '../services/userService';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Modal } from '../components/common/Modal';
import { Users, UserPlus, Edit, Trash2, Lock, CheckCircle, XCircle, Search } from 'lucide-react';
import toast from 'react-hot-toast';

export const Usuarios = () => {
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState('all');
  const [formData, setFormData] = useState({
    nombre_usuario: '',
    email: '',
    password: '',
    id_rol: '',
    activo: true,
  });
  const [passwordData, setPasswordData] = useState({
    nueva_password: '',
    confirmar_password: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [usersData, rolesData] = await Promise.all([
        userService.getUsers(),
        userService.getRoles(),
      ]);
      setUsuarios(usersData.data || usersData);
      setRoles(rolesData);
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Error al cargar datos');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = () => {
    setSelectedUser(null);
    setFormData({
      nombre_usuario: '',
      email: '',
      password: '',
      id_rol: roles[0]?.id_rol || '',
      activo: true,
    });
    setShowModal(true);
  };

  const handleEditUser = (user) => {
    setSelectedUser(user);
    setFormData({
      nombre_usuario: user.nombre_usuario,
      email: user.email,
      password: '', // No pre-fill password
      id_rol: user.id_rol,
      activo: user.activo,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (selectedUser) {
        // Update user (exclude password if empty)
        const updateData = { ...formData };
        if (!updateData.password) {
          delete updateData.password;
        }
        await userService.updateUser(selectedUser.id_usuario, updateData);
        toast.success('Usuario actualizado exitosamente');
      } else {
        // Create new user
        if (!formData.password) {
          toast.error('La contraseña es obligatoria para nuevos usuarios');
          return;
        }
        await userService.createUser(formData);
        toast.success('Usuario creado exitosamente');
      }
      setShowModal(false);
      loadData();
    } catch (error) {
      console.error('Error saving user:', error);
      toast.error(error.response?.data?.message || 'Error al guardar usuario');
    }
  };

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`¿Estás seguro de eliminar al usuario ${user.nombre_usuario}?`)) {
      return;
    }

    try {
      await userService.deleteUser(user.id_usuario);
      toast.success('Usuario eliminado exitosamente');
      loadData();
    } catch (error) {
      console.error('Error deleting user:', error);
      toast.error('Error al eliminar usuario');
    }
  };

  const handleToggleStatus = async (user) => {
    try {
      await userService.toggleUserStatus(user.id_usuario);
      toast.success(`Usuario ${user.activo ? 'desactivado' : 'activado'} exitosamente`);
      loadData();
    } catch (error) {
      console.error('Error toggling status:', error);
      toast.error('Error al cambiar estado del usuario');
    }
  };

  const handleChangePassword = (user) => {
    setSelectedUser(user);
    setPasswordData({
      nueva_password: '',
      confirmar_password: '',
    });
    setShowPasswordModal(true);
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();

    if (passwordData.nueva_password !== passwordData.confirmar_password) {
      toast.error('Las contraseñas no coinciden');
      return;
    }

    if (passwordData.nueva_password.length < 8) {
      toast.error('La contraseña debe tener al menos 8 caracteres');
      return;
    }

    try {
      await userService.changePassword(selectedUser.id_usuario, {
        nueva_password: passwordData.nueva_password,
      });
      toast.success('Contraseña cambiada exitosamente');
      setShowPasswordModal(false);
    } catch (error) {
      console.error('Error changing password:', error);
      toast.error('Error al cambiar contraseña');
    }
  };

  const getRoleName = (id_rol) => {
    const rol = roles.find((r) => r.id_rol === id_rol);
    return rol?.nombre_rol || 'N/A';
  };

  const getRoleBadgeColor = (nombre_rol) => {
    switch (nombre_rol?.toLowerCase()) {
      case 'administrador':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'operador':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'visualizador':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const filteredUsers = usuarios.filter((user) => {
    const matchesSearch =
      user.nombre_usuario?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = filterRole === 'all' || user.id_rol === parseInt(filterRole);
    return matchesSearch && matchesRole;
  });

  if (loading) {
    return <LoadingSpinner size="lg" />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gestión de Usuarios</h1>
          <p className="mt-1 text-sm text-gray-600">
            Administra los usuarios del sistema y sus permisos
          </p>
        </div>
        <button onClick={handleCreateUser} className="btn-primary flex items-center">
          <UserPlus className="mr-2 h-5 w-5" />
          Nuevo Usuario
        </button>
      </div>

      {/* Stats */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Usuarios</p>
              <p className="mt-2 text-3xl font-bold text-gray-900">{usuarios.length}</p>
            </div>
            <Users className="h-8 w-8 text-gray-400" />
          </div>
        </div>

        {roles.map((rol) => (
          <div key={rol.id_rol} className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{rol.nombre_rol}</p>
                <p className="mt-2 text-3xl font-bold text-gray-900">
                  {usuarios.filter((u) => u.id_rol === rol.id_rol).length}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="card">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por nombre o email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-gray-700">Rol:</label>
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">Todos</option>
              {roles.map((rol) => (
                <option key={rol.id_rol} value={rol.id_rol}>
                  {rol.nombre_rol}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  Usuario
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  Rol
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  Estado
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center">
                    <Users className="mx-auto h-12 w-12 text-gray-300" />
                    <p className="mt-4 text-gray-500">No se encontraron usuarios</p>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id_usuario} className="hover:bg-gray-50">
                    <td className="whitespace-nowrap px-6 py-4">
                      <div className="font-medium text-gray-900">{user.nombre_usuario}</div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                      {user.email}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <span
                        className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${getRoleBadgeColor(
                          getRoleName(user.id_rol)
                        )}`}
                      >
                        {getRoleName(user.id_rol)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <button
                        onClick={() => handleToggleStatus(user)}
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                          user.activo
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {user.activo ? (
                          <>
                            <CheckCircle className="mr-1 h-3 w-3" />
                            Activo
                          </>
                        ) : (
                          <>
                            <XCircle className="mr-1 h-3 w-3" />
                            Inactivo
                          </>
                        )}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right text-sm font-medium">
                      <div className="flex justify-end space-x-2">
                        <button
                          onClick={() => handleEditUser(user)}
                          className="text-primary-600 hover:text-primary-900"
                          title="Editar"
                        >
                          <Edit className="h-5 w-5" />
                        </button>
                        <button
                          onClick={() => handleChangePassword(user)}
                          className="text-yellow-600 hover:text-yellow-900"
                          title="Cambiar contraseña"
                        >
                          <Lock className="h-5 w-5" />
                        </button>
                        <button
                          onClick={() => handleDeleteUser(user)}
                          className="text-red-600 hover:text-red-900"
                          title="Eliminar"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create/Edit User Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={selectedUser ? 'Editar Usuario' : 'Nuevo Usuario'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Nombre de Usuario
            </label>
            <input
              type="text"
              required
              value={formData.nombre_usuario}
              onChange={(e) =>
                setFormData({ ...formData, nombre_usuario: e.target.value })
              }
              className="input-field mt-1"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="input-field mt-1"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Contraseña {selectedUser && '(dejar en blanco para no cambiar)'}
            </label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="input-field mt-1"
              placeholder={selectedUser ? 'Dejar vacío para no cambiar' : 'Mínimo 8 caracteres'}
              minLength={selectedUser ? undefined : 8}
              required={!selectedUser}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Rol</label>
            <select
              value={formData.id_rol}
              onChange={(e) => setFormData({ ...formData, id_rol: parseInt(e.target.value) })}
              className="input-field mt-1"
              required
            >
              <option value="">Seleccionar rol...</option>
              {roles.map((rol) => (
                <option key={rol.id_rol} value={rol.id_rol}>
                  {rol.nombre_rol}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center">
            <input
              type="checkbox"
              id="activo"
              checked={formData.activo}
              onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
              className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            <label htmlFor="activo" className="ml-2 text-sm text-gray-700">
              Usuario activo
            </label>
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
              {selectedUser ? 'Actualizar' : 'Crear'} Usuario
            </button>
          </div>
        </form>
      </Modal>

      {/* Change Password Modal */}
      <Modal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        title={`Cambiar Contraseña - ${selectedUser?.nombre_usuario}`}
      >
        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Nueva Contraseña
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={passwordData.nueva_password}
              onChange={(e) =>
                setPasswordData({ ...passwordData, nueva_password: e.target.value })
              }
              className="input-field mt-1"
              placeholder="Mínimo 8 caracteres"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Confirmar Contraseña
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={passwordData.confirmar_password}
              onChange={(e) =>
                setPasswordData({ ...passwordData, confirmar_password: e.target.value })
              }
              className="input-field mt-1"
              placeholder="Confirmar nueva contraseña"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={() => setShowPasswordModal(false)}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Cambiar Contraseña
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
