import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './components/Layout/DashboardLayout';
import LoginForm from './components/Auth/LoginForm';
import RegisterForm from './components/Auth/RegisterForm';
import AdminDashboard from './components/Dashboard/AdminDashboard';
import BarberDashboard from './components/Dashboard/BarberDashboard';
import ClientDashboard from './components/Dashboard/ClientDashboard';
import BookingCalendar from './components/Appointments/BookingCalendar';
import ServiceManagement from './components/Services/ServiceManagement';
import BarberManagement from './components/Barbers/BarberManagement';
import ClientManagement from './components/Clients/ClientManagement';
import ProductManagement from './components/Products/ProductManagement';
import FinancialDashboard from './components/Financial/FinancialDashboard';
import AppointmentManagement from './components/Appointments/AppointmentManagement';
import SettingsPage from './components/Settings/SettingsPage';
import ProfilePage from './components/Profile/ProfilePage';
import BarberEarnings from './components/Earnings/BarberEarnings'; // Importa a nova página

const Dashboard: React.FC = () => {
  const { userProfile } = useAuth();
  if (!userProfile) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>;
  }
  switch (userProfile.role) {
    case 'admin': return <AdminDashboard />;
    case 'barber': return <BarberDashboard />;
    case 'client': return <ClientDashboard />;
    default: return <Navigate to="/login" replace />;
  }
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="min-h-screen bg-gray-950">
          <Routes>
            <Route path="/login" element={<LoginForm />} />
            <Route path="/register" element={<RegisterForm />} />
            <Route path="/" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              
              <Route path="appointments" element={<ProtectedRoute><AppointmentManagement /></ProtectedRoute>} />
              <Route path="profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

              {/* ROTAS DE ADMIN */}
              <Route path="services" element={<ProtectedRoute allowedRoles={['admin']}><ServiceManagement /></ProtectedRoute>} />
              <Route path="barbers" element={<ProtectedRoute allowedRoles={['admin']}><BarberManagement /></ProtectedRoute>} />
              <Route path="clients" element={<ProtectedRoute allowedRoles={['admin']}><ClientManagement /></ProtectedRoute>} />
              <Route path="products" element={<ProtectedRoute allowedRoles={['admin']}><ProductManagement /></ProtectedRoute>} />
              <Route path="financial" element={<ProtectedRoute allowedRoles={['admin']}><FinancialDashboard /></ProtectedRoute>} />
              <Route path="settings" element={<ProtectedRoute allowedRoles={['admin']}><SettingsPage /></ProtectedRoute>} />

              {/* ROTAS DE CLIENTE */}
              <Route path="book-appointment" element={<ProtectedRoute allowedRoles={['client']}><BookingCalendar /></ProtectedRoute>} />
              <Route path="my-appointments" element={<ProtectedRoute allowedRoles={['client']}><AppointmentManagement /></ProtectedRoute>} />

              {/* ROTA DO BARBEIRO */}
              <Route path="my-earnings" element={<ProtectedRoute allowedRoles={['barber']}><BarberEarnings /></ProtectedRoute>} />
            </Route>
            
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
          
          <Toaster 
            position="top-right" 
            toastOptions={{ duration: 4000, style: { background: '#1F2937', color: '#F3F4F6', border: '1px solid #374151' } }} 
          />
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;