import React, { useEffect, useState } from 'react';
import { 
  Calendar, 
  DollarSign, 
  Clock,
  CheckCircle,
  TrendingUp,
  XCircle,
  AlertCircle
} from 'lucide-react';
import { collection, query, where, getDocs, orderBy, doc, getDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { Appointment, User, Service } from '../../types';
import { format, isToday, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';

const BarberDashboard: React.FC = () => {
  const { userProfile } = useAuth();
  const [todayAppointments, setTodayAppointments] = useState<Appointment[]>([]);
  const [monthlyEarnings, setMonthlyEarnings] = useState(0);
  const [monthlyCommission, setMonthlyCommission] = useState(0);
  const [completedServices, setCompletedServices] = useState(0);
  const [loading, setLoading] = useState(true);
  const [clientsMap, setClientsMap] = useState<Map<string, string>>(new Map());
  const [servicesMap, setServicesMap] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    if (!userProfile?.id) {
        setLoading(false);
        return;
    }

    const fetchBarberData = async () => {
      try {
        const today = new Date();
        const startOfThisMonth = startOfMonth(today);
        const endOfThisMonth = endOfMonth(today);

        const appointmentsQuery = query(
          collection(db, 'appointments'),
          where('barberId', '==', userProfile.id),
          where('date', '>=', startOfThisMonth),
          where('date', '<=', endOfThisMonth),
          orderBy('date', 'desc')
        );
        
        const appointmentsSnapshot = await getDocs(appointmentsQuery);
        const appointments = appointmentsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          date: doc.data().date.toDate(),
          createdAt: doc.data().createdAt.toDate(),
        })) as Appointment[];
        
        if (appointments.length > 0) {
            const clientIds = [...new Set(appointments.map(a => a.clientId).filter(Boolean))];
            const serviceIds = [...new Set(appointments.map(a => a.serviceId).filter(Boolean))];

            const clientPromises = clientIds.map(id => getDoc(doc(db, "users", id)));
            const servicePromises = serviceIds.map(id => getDoc(doc(db, "services", id)));

            const [clientDocs, serviceDocs] = await Promise.all([
                Promise.all(clientPromises),
                Promise.all(servicePromises)
            ]);

            const newClientsMap = new Map<string, string>();
            clientDocs.forEach(doc => {
                if (doc.exists()) newClientsMap.set(doc.id, (doc.data() as User).name);
            });
            setClientsMap(newClientsMap);
            
            const newServicesMap = new Map<string, string>();
            serviceDocs.forEach(doc => {
                if (doc.exists()) newServicesMap.set(doc.id, (doc.data() as Service).name);
            });
            setServicesMap(newServicesMap);
        }

        const todayAppts = appointments.filter(apt => isToday(apt.date));
        setTodayAppointments(todayAppts);

        const completedAppts = appointments.filter(apt => apt.status === 'completed');
        const totalEarnings = completedAppts.reduce((sum, apt) => sum + apt.totalPrice, 0);
        const totalCommissions = completedAppts.reduce((sum, apt) => sum + apt.commission, 0);
        
        setMonthlyEarnings(totalEarnings);
        setMonthlyCommission(totalCommissions);
        setCompletedServices(completedAppts.length);

      } catch (error) {
        console.error('Error fetching barber data:', error);
        toast.error("Falha ao carregar seus dados.");
      } finally {
        setLoading(false);
      }
    };

    fetchBarberData();
  }, [userProfile?.id]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="h-4 w-4 text-green-400" />;
      case 'cancelled': return <XCircle className="h-4 w-4 text-red-400" />;
      case 'scheduled': return <Clock className="h-4 w-4 text-blue-400" />;
      default: return <AlertCircle className="h-4 w-4 text-yellow-400" />;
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
          <h1 className="text-2xl font-bold text-white">Olá, {userProfile?.name}!</h1>
          <p className="text-gray-400 mt-1">{format(new Date(), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR })}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Comissão do Mês</p>
              <p className="text-2xl font-bold text-white">R$ {monthlyCommission.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="bg-green-900 p-3 rounded-lg"><DollarSign className="h-6 w-6 text-green-400" /></div>
          </div>
        </div>
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Receita Gerada</p>
              <p className="text-2xl font-bold text-white">R$ {monthlyEarnings.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="bg-blue-900 p-3 rounded-lg"><TrendingUp className="h-6 w-6 text-blue-400" /></div>
          </div>
        </div>
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Hoje</p>
              <p className="text-2xl font-bold text-white">{todayAppointments.length}</p>
            </div>
            <div className="bg-purple-900 p-3 rounded-lg"><Calendar className="h-6 w-6 text-purple-400" /></div>
          </div>
        </div>
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Serviços Concluídos</p>
              <p className="text-2xl font-bold text-white">{completedServices}</p>
            </div>
            <div className="bg-orange-900 p-3 rounded-lg"><CheckCircle className="h-6 w-6 text-orange-400" /></div>
          </div>
        </div>
      </div>

      <div className="bg-gray-900 rounded-xl border border-gray-800">
        <div className="p-6 border-b border-gray-800"><h2 className="text-xl font-semibold text-white">Agenda de Hoje</h2></div>
        <div className="p-6">
          {todayAppointments.length === 0 ? (
            <div className="text-center py-8">
              <Calendar className="h-12 w-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400">Nenhum agendamento para hoje</p>
            </div>
          ) : (
            <div className="space-y-4">
              {todayAppointments.map((appointment) => (
                <div key={appointment.id} className="flex items-center justify-between p-4 bg-gray-800 rounded-lg border border-gray-700 hover:border-gray-600 transition-colors">
                  <div className="flex items-center space-x-4">
                    <div className="text-center">
                      <p className="text-white font-medium">{appointment.startTime}</p>
                      <p className="text-gray-400 text-sm">{appointment.endTime}</p>
                    </div>
                    <div>
                      <p className="text-white font-medium">Cliente: {clientsMap.get(appointment.clientId) || 'Indisponível'}</p>
                      <p className="text-gray-400 text-sm">Serviço: {servicesMap.get(appointment.serviceId) || 'Indisponível'}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-4">
                    <div className="text-right">
                      <p className="text-white font-semibold">R$ {appointment.totalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      <p className="text-green-400 text-sm">Comissão: R$ {appointment.commission.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                    </div>
                    <div className="flex items-center space-x-1">
                      {getStatusIcon(appointment.status)}
                      <span className="text-sm text-gray-400">{getStatusText(appointment.status)}</span>
                    </div>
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

export default BarberDashboard;