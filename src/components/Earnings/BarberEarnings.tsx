import React, { useState, useEffect, useCallback } from 'react';
import { collection, query, where, getDocs, orderBy, doc, getDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { Appointment, Service, User } from '../../types';
import { format, startOfMonth, endOfMonth, parseISO, isValid } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { DollarSign, TrendingUp, Scissors, Calendar, Search } from 'lucide-react';

const BarberEarnings: React.FC = () => {
  const { userProfile } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataMap, setDataMap] = useState<{ clients: Map<string, string>, services: Map<string, string> }>({
    clients: new Map(),
    services: new Map()
  });
  
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth()); // 0-11 para Jan-Dez

  // Usamos useCallback para evitar que a função seja recriada a cada renderização
  const fetchEarnings = useCallback(async () => {
    if (!userProfile || !userProfile.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const dateToQuery = new Date(selectedYear, selectedMonth);
      if (!isValid(dateToQuery)) {
          toast.error("Data selecionada é inválida.");
          setLoading(false);
          return;
      }

      const start = startOfMonth(dateToQuery);
      const end = endOfMonth(dateToQuery);

      const appointmentsQuery = query(
        collection(db, 'appointments'),
        where('barberId', '==', userProfile.id),
        where('status', '==', 'completed'),
        where('date', '>=', start),
        where('date', '<=', end),
        orderBy('date', 'desc')
      );

      const querySnapshot = await getDocs(appointmentsQuery);
      const earningsData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        date: doc.data().date.toDate(),
      })) as Appointment[];
      setAppointments(earningsData);

      if (earningsData.length > 0) {
        const clientIds = [...new Set(earningsData.map(a => a.clientId))];
        const serviceIds = [...new Set(earningsData.map(a => a.serviceId))];

        const clientDocs = await Promise.all(clientIds.map(id => getDoc(doc(db, "users", id))));
        const serviceDocs = await Promise.all(serviceIds.map(id => getDoc(doc(db, "services", id))));

        const clients = new Map();
        clientDocs.forEach(doc => { if (doc.exists()) clients.set(doc.id, (doc.data() as User).name); });
        const services = new Map();
        serviceDocs.forEach(doc => { if (doc.exists()) services.set(doc.id, (doc.data() as Service).name); });
        setDataMap({ clients, services });
      } else {
        setDataMap({ clients: new Map(), services: new Map() });
      }

    } catch (error: any) {
      console.error("ERRO DETALHADO DO FIREBASE:", error);
      toast.error("Erro ao carregar os seus ganhos.");
    } finally {
      setLoading(false);
    }
  }, [userProfile, selectedYear, selectedMonth]); // Dependências da função

  // useEffect que executa a busca inicial
  useEffect(() => {
    fetchEarnings();
  }, [userProfile]); // Apenas na primeira vez que o perfil é carregado

  const handleSearchClick = () => {
    // O botão de busca agora chama a função diretamente
    fetchEarnings();
  };

  const totalRevenue = appointments.reduce((sum, apt) => sum + apt.totalPrice, 0);
  const totalCommission = appointments.reduce((sum, apt) => sum + apt.commission, 0);
  
  const months = Array.from({length: 12}, (_, i) => ({ value: i, label: format(new Date(0, i), 'MMMM', { locale: ptBR }) }));
  const years = Array.from({length: 5}, (_, i) => new Date().getFullYear() - i);

  if (loading && appointments.length === 0) {
    return <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-white">Meus Ganhos</h1>
        <div className="flex items-center space-x-2 mt-2 sm:mt-0">
          <select value={selectedMonth} onChange={e => setSelectedMonth(Number(e.target.value))} className="select-style">
            {months.map(month => <option key={month.value} value={month.value}>{month.label.charAt(0).toUpperCase() + month.label.slice(1)}</option>)}
          </select>
          <select value={selectedYear} onChange={e => setSelectedYear(Number(e.target.value))} className="select-style">
            {years.map(year => <option key={year} value={year}>{year}</option>)}
          </select>
          <button onClick={handleSearchClick} disabled={loading} className="p-2 bg-blue-900 hover:bg-blue-800 rounded-lg text-white disabled:opacity-50">
            {loading ? <div className="h-5 w-5 animate-spin rounded-full border-2 border-t-transparent"></div> : <Search className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800"><p className="text-sm text-gray-400 flex items-center"><TrendingUp className="h-4 w-4 mr-1" /> Faturamento Gerado</p><p className="text-2xl font-bold text-blue-400">R$ {totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p></div>
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800"><p className="text-sm text-gray-400 flex items-center"><DollarSign className="h-4 w-4 mr-1" /> Sua Comissão</p><p className="text-2xl font-bold text-green-400">R$ {totalCommission.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p></div>
        <div className="bg-gray-900 rounded-xl p-6 border border-gray-800"><p className="text-sm text-gray-400 flex items-center"><Scissors className="h-4 w-4 mr-1" /> Serviços Concluídos</p><p className="text-2xl font-bold text-white">{appointments.length}</p></div>
      </div>
      
      <div className="bg-gray-900 rounded-xl border border-gray-800">
        <div className="p-6 border-b border-gray-800"><h2 className="text-xl font-semibold text-white">Detalhes dos Serviços Concluídos</h2></div>
        <div className="p-6">
          {appointments.length === 0 ? (
            <div className="text-center py-8"><Calendar className="h-12 w-12 text-gray-600 mx-auto mb-4" /><p className="text-gray-400">Nenhum serviço concluído encontrado para este mês.</p></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-700">
                <thead className="bg-gray-800">
                  <tr>
                    <th className="th-style">Data</th><th className="th-style">Cliente</th><th className="th-style">Serviço</th><th className="th-style text-right">Valor do Serviço</th><th className="th-style text-right">Sua Comissão</th>
                  </tr>
                </thead>
                <tbody className="bg-gray-900 divide-y divide-gray-700">
                  {appointments.map(apt => (
                    <tr key={apt.id}>
                      <td className="td-style font-medium text-white">{format(apt.date, "dd/MM/yyyy")}</td>
                      <td className="td-style">{dataMap.clients.get(apt.clientId) || 'Cliente não encontrado'}</td>
                      <td className="td-style">{dataMap.services.get(apt.serviceId) || 'Serviço não encontrado'}</td>
                      <td className="td-style text-right text-blue-400">R$ {apt.totalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                      <td className="td-style text-right text-green-400">R$ {apt.commission.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      <style>{`.th-style { padding: 0.75rem 1.5rem; text-align: left; font-size: 0.75rem; font-weight: 500; color: #D1D5DB; text-transform: uppercase; letter-spacing: 0.05em; } .td-style { padding: 1rem 1.5rem; white-space: nowrap; font-size: 0.875rem; color: #9CA3AF; } .select-style { appearance: none; -webkit-appearance: none; background-color: #1F2937; border: 1px solid #374151; color: white; border-radius: 0.5rem; padding: 0.5rem 1rem; }`}</style>
    </div>
  );
};

export default BarberEarnings;