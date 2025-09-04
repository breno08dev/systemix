import React, { useEffect, useState, useMemo } from 'react';
import { Calendar, Users, DollarSign, TrendingUp, X } from 'lucide-react';
import { collection, query, where, getDocs, orderBy, doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { Appointment, User } from '../../types';
import { format, startOfDay, endOfDay, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { updateFinancialReportForCompletedAppointment } from '../../utils/financials';

const appointmentStatuses = ['scheduled', 'completed', 'cancelled', 'no-show'] as const;
type AppointmentStatus = typeof appointmentStatuses[number];

const DailyReportModal = ({ date, appointments, onClose }: { date: Date, appointments: Appointment[], onClose: () => void }) => {
  const dailyReport = useMemo(() => {
    const completed = appointments.filter(a => a.status === 'completed');
    const totalRevenue = completed.reduce((sum, apt) => sum + apt.totalPrice, 0);
    const totalCommissions = completed.reduce((sum, apt) => sum + apt.commission, 0);
    const netRevenue = totalRevenue - totalCommissions;

    return {
      completedCount: completed.length,
      totalRevenue,
      totalCommissions,
      netRevenue
    };
  }, [appointments]);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-6 w-full max-w-md">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-white">Fechamento do Dia</h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><X className="h-5 w-5 text-gray-400" /></button>
        </div>
        <p className="text-lg text-gray-300 mb-6">Resumo de <span className="font-semibold">{format(date, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}</span></p>
        <div className="space-y-4">
          <div className="flex justify-between p-4 bg-gray-800 rounded-lg">
            <span className="text-gray-400">Agendamentos Concluídos:</span>
            <span className="font-bold text-white">{dailyReport.completedCount}</span>
          </div>
          <div className="flex justify-between p-4 bg-gray-800 rounded-lg">
            <span className="text-gray-400">Receita Bruta:</span>
            <span className="font-bold text-green-400">R$ {dailyReport.totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between p-4 bg-gray-800 rounded-lg">
            <span className="text-gray-400">Total de Comissões:</span>
            <span className="font-bold text-yellow-400">R$ {dailyReport.totalCommissions.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between p-4 bg-gray-800 border-t-2 border-blue-500 rounded-lg">
            <span className="text-gray-300 font-semibold">Resultado Líquido do Dia:</span>
            <span className="font-bold text-lg text-blue-400">R$ {dailyReport.netRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
          </div>
        </div>
        <button onClick={onClose} className="w-full mt-6 bg-blue-900 hover:bg-blue-800 text-white font-medium py-3 rounded-lg">Fechar</button>
      </div>
    </div>
  );
};


const AdminDashboard: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [totalClients, setTotalClients] = useState(0);
  const [totalBarbers, setTotalBarbers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [clientsMap, setClientsMap] = useState<Map<string, string>>(new Map());
  const [barbersMap, setBarbersMap] = useState<Map<string, string>>(new Map());
  const [showReportModal, setShowReportModal] = useState(false);

  const dailyTotalRevenue = useMemo(() => {
    return appointments
      .filter(apt => apt.status === 'completed')
      .reduce((sum, apt) => sum + apt.totalPrice, 0);
  }, [appointments]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      setLoading(true);
      try {
        const startOfSelectedDay = startOfDay(selectedDate);
        const endOfSelectedDay = endOfDay(selectedDate);
        
        const appointmentsQuery = query(
          collection(db, 'appointments'),
          where('date', '>=', startOfSelectedDay),
          where('date', '<=', endOfSelectedDay),
          orderBy('date', 'desc')
        );
        const appointmentsSnapshot = await getDocs(appointmentsQuery);
        const fetchedAppointments = appointmentsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          date: doc.data().date.toDate(),
          createdAt: doc.data().createdAt.toDate(),
        })) as Appointment[];
        setAppointments(fetchedAppointments);
  
        const userIds = new Set<string>();
        fetchedAppointments.forEach(a => {
            if(a.clientId) userIds.add(a.clientId);
            if(a.barberId) userIds.add(a.barberId);
        });

        const newClientsMap = new Map<string, string>();
        const newBarbersMap = new Map<string, string>();
        for (const userId of Array.from(userIds)) {
            const docRef = doc(db, "users", userId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const userData = docSnap.data() as User;
                if (userData.role === 'client') newClientsMap.set(userId, userData.name);
                else if (userData.role === 'barber') newBarbersMap.set(userId, userData.name);
            }
        }
        setClientsMap(newClientsMap);
        setBarbersMap(newBarbersMap);
        
        const clientsQuery = query(collection(db, 'users'), where('role', '==', 'client'));
        const clientsSnapshot = await getDocs(clientsQuery);
        setTotalClients(clientsSnapshot.size);

        const barbersQuery = query(collection(db, 'users'), where('role', '==', 'barber'));
        const barbersSnapshot = await getDocs(barbersQuery);
        setTotalBarbers(barbersSnapshot.size);
  
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        toast.error("Falha ao carregar agendamentos do dia.");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [selectedDate]);

  const handleUpdateStatus = async (appointmentId: string, newStatus: AppointmentStatus) => {
    const originalAppointments = [...appointments];
    const appointmentToUpdate = originalAppointments.find(apt => apt.id === appointmentId);
    if (!appointmentToUpdate) return;
    const wasCompletedBefore = appointmentToUpdate.status === 'completed';

    const updatedAppointments = appointments.map(apt => 
      apt.id === appointmentId ? { ...apt, status: newStatus } : apt
    );
    setAppointments(updatedAppointments);

    try {
      const appointmentRef = doc(db, 'appointments', appointmentId);
      await updateDoc(appointmentRef, { status: newStatus });
      toast.success('Status atualizado!');
      
      if (newStatus === 'completed' && !wasCompletedBefore) {
        await updateFinancialReportForCompletedAppointment({ ...appointmentToUpdate, status: newStatus });
      }
    } catch (error) {
      setAppointments(originalAppointments);
      toast.error("Falha ao atualizar status.");
    }
  };
  
  const getStatusText = (status: string) => {
    const statusMap: { [key: string]: string } = { 'scheduled': 'Agendado', 'completed': 'Concluído', 'cancelled': 'Cancelado', 'no-show': 'Não compareceu' };
    return statusMap[status] || status;
  };

  const getStatusColorClass = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-900 text-green-300';
      case 'cancelled': return 'bg-red-900 text-red-300';
      case 'no-show': return 'bg-yellow-900 text-yellow-300';
      default: return 'bg-gray-700 text-gray-300';
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-white">Dashboard Administrativo</h1>
        <div className="flex items-center space-x-4 mt-2 sm:mt-0">
          <input 
            type="date"
            value={format(selectedDate, 'yyyy-MM-dd')}
            onChange={(e) => e.target.value && setSelectedDate(parseISO(e.target.value))}
            className="bg-gray-800 border border-gray-700 text-white rounded-lg px-3 py-2"
          />
          <button 
            onClick={() => setShowReportModal(true)}
            className="bg-green-700 hover:bg-green-600 text-white font-semibold px-4 py-2 rounded-lg"
          >
            Fechar o Dia
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Receita do Dia</p>
              <p className="text-2xl font-bold text-white">R$ {dailyTotalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="bg-green-900 p-3 rounded-lg"><DollarSign className="h-6 w-6 text-green-400" /></div>
          </div>
        </div>
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Agendamentos no Dia</p>
              <p className="text-2xl font-bold text-white">{appointments.length}</p>
            </div>
            <div className="bg-blue-900 p-3 rounded-lg"><Calendar className="h-6 w-6 text-blue-400" /></div>
          </div>
        </div>
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Total Clientes</p>
              <p className="text-2xl font-bold text-white">{totalClients}</p>
            </div>
            <div className="bg-purple-900 p-3 rounded-lg"><Users className="h-6 w-6 text-purple-400" /></div>
          </div>
        </div>
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Barbeiros Ativos</p>
              <p className="text-2xl font-bold text-white">{totalBarbers}</p>
            </div>
            <div className="bg-orange-900 p-3 rounded-lg"><TrendingUp className="h-6 w-6 text-orange-400" /></div>
          </div>
        </div>
      </div>

      <div className="bg-gray-900 rounded-xl border border-gray-800">
        <div className="p-6 border-b border-gray-800">
          <h2 className="text-xl font-semibold text-white">Agendamentos de {format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}</h2>
        </div>
        <div className="p-6">
          {appointments.length === 0 ? (
            <div className="text-center py-8">
              <Calendar className="h-12 w-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400">Nenhum agendamento para este dia.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-700">
                <thead className="bg-gray-800">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Horário</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Cliente</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Barbeiro</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Valor</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="bg-gray-900 divide-y divide-gray-700">
                  {appointments.map((appointment) => (
                    <tr key={appointment.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">{appointment.startTime}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-white">{clientsMap.get(appointment.clientId) || '...'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">{barbersMap.get(appointment.barberId) || '...'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-green-400">R$ {appointment.totalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <select
                          value={appointment.status}
                          onChange={(e) => handleUpdateStatus(appointment.id, e.target.value as AppointmentStatus)}
                          className={`border-none rounded-md px-2 py-1 text-xs font-semibold focus:ring-2 focus:ring-blue-500 ${getStatusColorClass(appointment.status)}`}
                        >
                          {appointmentStatuses.map(status => ( <option key={status} value={status}> {getStatusText(status)} </option> ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      
      {showReportModal && (
        <DailyReportModal 
          date={selectedDate}
          appointments={appointments}
          onClose={() => setShowReportModal(false)}
        />
      )}
    </div>
  );
};

export default AdminDashboard;