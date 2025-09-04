import React, { useEffect, useState } from 'react';
import { 
  Calendar, 
  Clock, 
  Plus,
  CheckCircle
} from 'lucide-react';
import { collection, query, where, getDocs, orderBy, doc, getDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { Appointment, User, Service } from '../../types';
import { format, isFuture, isPast, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

const ClientDashboard: React.FC = () => {
  const { userProfile } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const [barbersMap, setBarbersMap] = useState<Map<string, string>>(new Map());
  const [servicesMap, setServicesMap] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    if (!userProfile?.id) {
        // Se não houver perfil, não há o que buscar.
        setLoading(false);
        return;
    }

    const fetchClientData = async () => {
      try {
        const appointmentsQuery = query(
          collection(db, 'appointments'),
          where('clientId', '==', userProfile.id),
          orderBy('date', 'desc')
        );
        
        const appointmentsSnapshot = await getDocs(appointmentsQuery);
        const clientAppointments = appointmentsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          date: doc.data().date.toDate(),
          createdAt: doc.data().createdAt.toDate(),
        })) as Appointment[];
        setAppointments(clientAppointments);

        if (clientAppointments.length > 0) {
          const barberIds = [...new Set(clientAppointments.map(a => a.barberId).filter(Boolean))];
          const serviceIds = [...new Set(clientAppointments.map(a => a.serviceId).filter(Boolean))];

          const barberPromises = barberIds.map(id => getDoc(doc(db, "users", id)));
          const servicePromises = serviceIds.map(id => getDoc(doc(db, "services", id)));

          const [barberDocs, serviceDocs] = await Promise.all([
            Promise.all(barberPromises),
            Promise.all(servicePromises)
          ]);

          const newBarbersMap = new Map<string, string>();
          barberDocs.forEach(doc => {
            if (doc.exists()) newBarbersMap.set(doc.id, (doc.data() as User).name);
          });
          setBarbersMap(newBarbersMap);
          
          const newServicesMap = new Map<string, string>();
          serviceDocs.forEach(doc => {
            if (doc.exists()) newServicesMap.set(doc.id, (doc.data() as Service).name);
          });
          setServicesMap(newServicesMap);
        }
      } catch (error) {
        console.error('Error fetching client appointments:', error);
        toast.error("Falha ao carregar seus agendamentos.");
      } finally {
        setLoading(false);
      }
    };

    fetchClientData();
  }, [userProfile?.id]);

  const upcomingAppointments = appointments.filter(apt => isFuture(apt.date) && apt.status === 'scheduled');
  const pastAppointments = appointments.filter(apt => isPast(apt.date) || apt.status === 'completed');

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-400';
      case 'cancelled': return 'text-red-400';
      case 'scheduled': return 'text-blue-400';
      default: return 'text-yellow-400';
    }
  };

  const getStatusText = (status: string) => {
    const statusMap: { [key: string]: string } = {
      'scheduled': 'Agendado',
      'completed': 'Concluído',
      'cancelled': 'Cancelado',
      'no-show': 'Não compareceu'
    };
    return statusMap[status] || status;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Bem-vindo, {userProfile?.name}!</h1>
          <p className="text-gray-400 mt-1">
            {format(new Date(), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
          </p>
        </div>
        
        <button
          onClick={() => navigate('/book-appointment')}
          className="mt-4 sm:mt-0 bg-blue-900 hover:bg-blue-800 text-white px-6 py-3 rounded-lg font-medium transition-colors flex items-center space-x-2"
        >
          <Plus className="h-5 w-5" />
          <span>Agendar Horário</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Próximos Agendamentos</p>
              <p className="text-2xl font-bold text-white">{upcomingAppointments.length}</p>
            </div>
            <div className="bg-blue-900 p-3 rounded-lg"><Calendar className="h-6 w-6 text-blue-400" /></div>
          </div>
        </div>
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Total de Visitas</p>
              <p className="text-2xl font-bold text-white">{pastAppointments.length}</p>
            </div>
            <div className="bg-green-900 p-3 rounded-lg"><CheckCircle className="h-6 w-6 text-green-400" /></div>
          </div>
        </div>
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Este Mês</p>
              <p className="text-2xl font-bold text-white">
                {appointments.filter(apt => apt.date >= startOfMonth(new Date()) && apt.date <= endOfMonth(new Date())).length}
              </p>
            </div>
            <div className="bg-purple-900 p-3 rounded-lg"><Clock className="h-6 w-6 text-purple-400" /></div>
          </div>
        </div>
      </div>

      <div className="bg-gray-900 rounded-xl border border-gray-800">
        <div className="p-6 border-b border-gray-800"><h2 className="text-xl font-semibold text-white">Próximos Agendamentos</h2></div>
        <div className="p-6">
          {upcomingAppointments.length === 0 ? (
            <div className="text-center py-8">
              <Calendar className="h-12 w-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400 mb-4">Nenhum agendamento próximo</p>
              <button onClick={() => navigate('/book-appointment')} className="bg-blue-900 hover:bg-blue-800 text-white px-6 py-2 rounded-lg font-medium transition-colors">Agendar Agora</button>
            </div>
          ) : (
            <div className="space-y-4">
              {upcomingAppointments.slice(0, 5).map((appointment) => (
                <div key={appointment.id} className="flex items-center justify-between p-4 bg-gray-800 rounded-lg border border-gray-700">
                  <div className="flex items-center space-x-4">
                    <div className="text-center">
                      <p className="text-white font-medium">{format(appointment.date, 'dd/MM', { locale: ptBR })}</p>
                      <p className="text-gray-400 text-sm">{format(appointment.date, 'EEE', { locale: ptBR })}</p>
                    </div>
                    <div>
                      <p className="text-white font-medium">{appointment.startTime} - {appointment.endTime}</p>
                      <p className="text-gray-400 text-sm">Barbeiro: {barbersMap.get(appointment.barberId) || 'Indisponível'}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-white font-semibold">R$ {appointment.totalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                    <p className={`text-sm ${getStatusColor(appointment.status)}`}>{getStatusText(appointment.status)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-gray-900 rounded-xl border border-gray-800">
        <div className="p-6 border-b border-gray-800"><h2 className="text-xl font-semibold text-white">Histórico Recente</h2></div>
        <div className="p-6">
          {pastAppointments.length === 0 ? (
            <div className="text-center py-8"><Clock className="h-12 w-12 text-gray-600 mx-auto mb-4" /><p className="text-gray-400">Nenhum histórico encontrado</p></div>
          ) : (
            <div className="space-y-4">
              {pastAppointments.slice(0, 5).map((appointment) => (
                <div key={appointment.id} className="flex items-center justify-between p-4 bg-gray-800 rounded-lg border border-gray-700">
                  <div className="flex items-center space-x-4">
                    <div className="text-center">
                      <p className="text-white font-medium">{format(appointment.date, 'dd/MM/yy', { locale: ptBR })}</p>
                      <p className="text-gray-400 text-sm">{appointment.startTime}</p>
                    </div>
                    <div>
                      <p className="text-white font-medium">Serviço: {servicesMap.get(appointment.serviceId) || 'Indisponível'}</p>
                      <p className="text-gray-400 text-sm">Barbeiro: {barbersMap.get(appointment.barberId) || 'Indisponível'}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-white font-semibold">R$ {appointment.totalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                    <p className={`text-sm ${getStatusColor(appointment.status)}`}>{getStatusText(appointment.status)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ClientDashboard;