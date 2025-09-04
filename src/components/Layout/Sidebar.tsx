import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  Calendar, 
  Users, 
  Scissors, 
  DollarSign, 
  Settings,
  Home,
  User as UserIcon, // Renomeado para evitar conflito com 'User' de types
  TrendingUp,
  Package,
  UserCircle, // Ícone para "Meu Perfil"
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

// Define o tipo para um item de navegação para evitar erros de TypeScript
type NavItemType = {
  to: string;
  icon: React.ElementType;
  label: string;
};

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { userProfile } = useAuth();

  const getNavItems = () => {
    const commonItems: NavItemType[] = [
      { to: '/dashboard', icon: Home, label: 'Painel' },
    ];
    
    let specificItems: NavItemType[] = [];

    switch (userProfile?.role) {
      case 'admin':
        specificItems = [
          { to: '/appointments', icon: Calendar, label: 'Agendamentos' },
          { to: '/barbers', icon: Users, label: 'Barbeiros' },
          { to: '/clients', icon: UserIcon, label: 'Clientes' },
          { to: '/services', icon: Scissors, label: 'Serviços' },
          { to: '/products', icon: Package, label: 'Produtos' },
          { to: '/financial', icon: DollarSign, label: 'Financeiro' },
          { to: '/settings', icon: Settings, label: 'Configurações' },
        ];
        break;
      case 'barber':
        specificItems = [
          { to: '/appointments', icon: Calendar, label: 'Agendamentos' },
          { to: '/my-earnings', icon: TrendingUp, label: 'Meus Ganhos' },
        ];
        break;
      case 'client':
        // Menu corrigido para o cliente
        specificItems = [
          { to: '/book-appointment', icon: Calendar, label: 'Agendar Horário' },
          { to: '/profile', icon: UserCircle, label: 'Meu Perfil' },
        ];
        break;
    }
    
    return [...commonItems, ...specificItems];
  };

  const navItems = getNavItems();

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}
      
      {/* Sidebar */}
      <aside className={`
        fixed top-0 left-0 z-50 h-full w-64 bg-black border-r border-gray-800 transform transition-transform duration-200 ease-in-out
        lg:translate-x-0 lg:static lg:z-auto
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="flex items-center justify-center h-16 border-b border-gray-800">
          <div className="flex items-center space-x-2">
            <Scissors className="h-8 w-8 text-blue-500" />
            <span className="text-xl font-bold text-white">Barbearia</span>
          </div>
        </div>
        
        <nav className="mt-8">
          <ul className="space-y-2 px-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) => `
                      flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors
                      ${isActive 
                        ? 'bg-blue-900 text-blue-100 border border-blue-800' 
                        : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                      }
                    `}
                    onClick={() => onClose()}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;