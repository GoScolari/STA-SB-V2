import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Radio,
  Gauge,
  DoorOpen,
  Bell,
  FileText,
  Users,
  HeadphonesIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const navigationItems = [
  {
    name: 'Dashboard',
    href: '/',
    icon: LayoutDashboard,
    permission: null,
  },
  {
    name: 'Estaciones',
    href: '/estaciones',
    icon: Radio,
    permission: 'ver_estaciones',
  },
  {
    name: 'Sensores',
    href: '/sensores',
    icon: Gauge,
    permission: 'ver_estaciones',
  },
  {
    name: 'Compuertas',
    href: '/compuertas',
    icon: DoorOpen,
    permission: 'ver_estaciones',
  },
  {
    name: 'Alertas',
    href: '/alertas',
    icon: Bell,
    permission: 'ver_estaciones',
  },
  {
    name: 'Reportes',
    href: '/reportes',
    icon: FileText,
    permission: 'generar_reportes',
  },
  {
    name: 'Usuarios',
    href: '/usuarios',
    icon: Users,
    permission: 'administrador',
  },
  {
    name: 'Soporte',
    href: '/soporte',
    icon: HeadphonesIcon,
    permission: null,
  },
];

export const Sidebar = ({ isOpen, onClose }) => {
  const { user, hasPermission } = useAuth();

  const filteredNavigation = navigationItems.filter((item) => {
    if (!item.permission) return true;
    if (item.permission === 'administrador') {
      return user?.rol === 'administrador';
    }
    return hasPermission(item.permission);
  });

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black bg-opacity-50 lg:hidden"
          onClick={onClose}
        ></div>
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 transform bg-white shadow-lg transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="flex h-16 items-center justify-between border-b border-gray-200 px-6">
            <div className="flex items-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-600">
                <Radio className="h-6 w-6 text-white" />
              </div>
              <span className="ml-3 text-xl font-bold text-gray-900">STA-SB</span>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1 text-gray-500 hover:bg-gray-100 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {filteredNavigation.map((item) => (
              <NavLink
                key={item.name}
                to={item.href}
                onClick={() => {
                  if (window.innerWidth < 1024) onClose();
                }}
                className={({ isActive }) =>
                  `group flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                  }`
                }
              >
                <item.icon className="mr-3 h-5 w-5 flex-shrink-0" />
                {item.name}
              </NavLink>
            ))}
          </nav>

          {/* User info */}
          <div className="border-t border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-100">
                <span className="text-sm font-medium text-primary-700">
                  {user?.nombre?.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-900">{user?.nombre}</p>
                <p className="text-xs text-gray-500 capitalize">{user?.rol}</p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
