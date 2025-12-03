import { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';
import toast from 'react-hot-toast';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Cargar usuario almacenado al iniciar
    const storedUser = authService.getStoredUser();
    if (storedUser) {
      setUser(storedUser);
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    try {
      const { user } = await authService.login(email, password);
      setUser(user);
      toast.success(`¡Bienvenido ${user.nombre}!`);
      return user;
    } catch (error) {
      const message = error.response?.data?.message || 'Error al iniciar sesión';
      toast.error(message);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
      setUser(null);
      toast.success('Sesión cerrada exitosamente');
    } catch (error) {
      toast.error('Error al cerrar sesión');
      throw error;
    }
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
  };

  const hasPermission = (permission) => {
    if (!user) return false;

    // Administrador tiene todos los permisos
    if (user.rol === 'administrador') return true;

    // Mapeo de permisos por rol
    const rolePermissions = {
      operador: [
        'ver_estaciones',
        'controlar_compuertas',
        'controlar_bombas',
        'generar_reportes',
        'exportar_datos',
        'ver_estadisticas',
      ],
      visualizador: ['ver_estaciones', 'ver_estadisticas'],
    };

    const permissions = rolePermissions[user.rol] || [];
    return permissions.includes(permission);
  };

  const value = {
    user,
    login,
    logout,
    updateUser,
    hasPermission,
    loading,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
