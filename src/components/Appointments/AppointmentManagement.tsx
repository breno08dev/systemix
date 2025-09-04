import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Plus, Trash2, Edit2 } from 'lucide-react';
import { collection, getDocs, query, orderBy, doc, getDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { Appointment, User, Service } from '../../types';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import AppointmentForm from './AppointmentForm';
import ConfirmationModal from '../common/ConfirmationModal';

// Função auxiliar para traduzir os status
const getStatusText = (status: string) => {
  const statusMap: { [key: string]: string } = {
    'scheduled': 'Agendado',
    'completed': 'Concluído',
    'cancelled': 'Cancelado',
    'no-show': 'Não compareceu'
  };
  return statusMap[status] || status;
};

const AppointmentManagement: React.FC = () => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [dataMap, setDataMap] = useState<{ clients: Map<string, string>, barbers: Map<string, string>, services: Map<string, string> }>({
    clients: new Map(),
    barbers: new Map(),
    services: new Map()
  });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [appointmentToDeleteId, setAppointmentToDeleteId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const appointmentsQuery = query(collection(db, 'appointments'), orderBy('date', 'desc'));
      const appointmentsSnap = await getDocs(appointmentsQuery);
      const appointmentsData = appointmentsSnap.docs.map(doc => ({ ...doc.data(), id: doc.id, date: doc.data().date.toDate() })) as Appointment[];
      setAppointments(appointmentsData);

      const userIds = new Set<string>();
      const serviceIds = new Set<string>();
      appointmentsData.forEach(a => {
        if(a.clientId) userIds.add(a.clientId);
        if(a.barberId) userIds.add(a.barberId);
        if(a.serviceId) serviceIds.add(a.serviceId);
      });

      const [userDocs, serviceDocs] = await Promise.all([
        Promise.all(Array.from(userIds).map(id => getDoc(doc(db, "users", id)))),
        Promise.all(Array.from(serviceIds).map(id => getDoc(doc(db, "services", id))))
      ]);

      const clients = new Map();
      const barbers = new Map();
      userDocs.forEach(doc => {
        if (doc.exists()) {
          const user = doc.data() as User;
          if (user.role === 'client') clients.set(doc.id, user.name);
          if (user.role === 'barber') barbers.set(doc.id, user.name);
        }
      });
      
      const services = new Map();
      serviceDocs.forEach(doc => {
        if (doc.exists()) services.set(doc.id, (doc.data() as Service).name);
      });
      
      setDataMap({ clients, barbers, services });

    } catch (error) {
      toast.error("Erro ao carregar agendamentos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDeleteAppointmentClick = (appointmentId: string) => {
    setAppointmentToDeleteId(appointmentId);
    setShowDeleteConfirm(true);
  };

  const confirmDeleteAppointment = async () => {
    if (!appointmentToDeleteId) return;
    try {
      await deleteDoc(doc(db, 'appointments', appointmentToDeleteId));
      setAppointments(current => current.filter(apt => apt.id !== appointmentToDeleteId));
      toast.success("Agendamento excluído com sucesso!");
    } catch (error) {
      toast.error("Não foi possível excluir o agendamento.");
    } finally {
      setShowDeleteConfirm(false);
      setAppointmentToDeleteId(null);
    }
  };

  const cancelDeleteAppointment = () => {
    setShowDeleteConfirm(false);
    setAppointmentToDeleteId(null);
  };
  
  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold text-white">Gestão de Agendamentos</h1>
          <button onClick={() => setShowForm(true)} className="mt-4 sm:mt-0 bg-blue-900 hover:bg-blue-800 text-white px-6 py-3 rounded-lg font-medium transition-colors flex items-center space-x-2">
            <Plus className="h-5 w-5" />
            <span>Novo Agendamento</span>
          </button>
        </div>

        <div className="bg-gray-900 rounded-xl border border-gray-800">
          <div className="p-6">
            {loading ? (
              <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>
            ) : appointments.length === 0 ? (
              <div className="text-center py-8"><Calendar className="h-12 w-12 text-gray-600 mx-auto mb-4" /><p className="text-gray-400">Nenhum agendamento encontrado.</p></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-700">
                  <thead className="bg-gray-800">
                    <tr>
                      <th className="th-style">Data & Hora</th>
                      <th className="th-style">Cliente</th>
                      <th className="th-style">Barbeiro</th>
                      <th className="th-style">Serviço</th>
                      <th className="th-style">Status</th>
                      <th className="th-style text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="bg-gray-900 divide-y divide-gray-700">
                    {appointments.map(apt => (
                      <tr key={apt.id}>
                        <td className="td-style font-medium text-white">{format(apt.date, "dd/MM/yy 'às' HH:mm", { locale: ptBR })}</td>
                        <td className="td-style">{dataMap.clients.get(apt.clientId) || '...'}</td>
                        <td className="td-style">{dataMap.barbers.get(apt.barberId) || '...'}</td>
                        <td className="td-style">{dataMap.services.get(apt.serviceId) || '...'}</td>
                        {/* AQUI está a correção: usamos a função para traduzir */}
                        <td className="td-style">{getStatusText(apt.status)}</td>
                        <td className="td-style text-right">
                          <button 
                            onClick={() => handleDeleteAppointmentClick(apt.id)}
                            className="p-2 text-gray-400 hover:text-red-400 rounded-md transition-colors"
                            aria-label="Excluir agendamento"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <style>{`.th-style { padding: 0.75rem 1.5rem; text-align: left; font-size: 0.75rem; font-weight: 500; color: #D1D5DB; text-transform: uppercase; letter-spacing: 0.05em; } .td-style { padding: 1rem 1.5rem; white-space: nowrap; font-size: 0.875rem; color: #9CA3AF; }`}</style>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {showForm && <AppointmentForm onClose={() => setShowForm(false)} onAppointmentCreated={fetchData} />}
      <ConfirmationModal
        isOpen={showDeleteConfirm}
        title="Confirmar Exclusão"
        message="Tem certeza que deseja excluir este agendamento? Esta ação não pode ser desfeita."
        onConfirm={confirmDeleteAppointment}
        onCancel={cancelDeleteAppointment}
        confirmButtonText="Excluir"
      />
    </>
  );
};

export default AppointmentManagement;