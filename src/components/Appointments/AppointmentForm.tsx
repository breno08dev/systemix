import React, { useState, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { X } from 'lucide-react';
import { collection, getDocs, query, where, addDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { User, Barber, Service, Appointment } from '../../types';
import toast from 'react-hot-toast';
// 1. Importações adicionais para lidar com datas
import { format, startOfDay, parseISO } from 'date-fns';

// 2. Esquema de validação corrigido
const schema = yup.object({
  clientId: yup.string().required('Cliente é obrigatório'),
  barberId: yup.string().required('Barbeiro é obrigatório'),
  serviceId: yup.string().required('Serviço é obrigatório'),
  // A validação agora usa o início do dia para permitir selecionar a data de hoje
  date: yup.date().required('Data é obrigatória').min(startOfDay(new Date()), 'Não pode ser uma data passada'),
  startTime: yup.string().required('Horário é obrigatório'),
});

type FormData = yup.InferType<typeof schema>;

interface AppointmentFormProps {
  onClose: () => void;
  onAppointmentCreated: () => void;
}

const AppointmentForm: React.FC<AppointmentFormProps> = ({ onClose, onAppointmentCreated }) => {
  const [loading, setLoading] = useState(false);
  const [clients, setClients] = useState<User[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  
  const { register, handleSubmit, control, formState: { errors } } = useForm<FormData>({
    resolver: yupResolver(schema)
  });

  useEffect(() => {
    const fetchData = async () => {
      // Fetch Clients
      const clientsQuery = query(collection(db, 'users'), where('role', '==', 'client'));
      const clientsSnap = await getDocs(clientsQuery);
      setClients(clientsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as User)));
      
      // Fetch Barbers
      const barbersQuery = query(collection(db, 'users'), where('role', '==', 'barber'));
      const barbersSnap = await getDocs(barbersQuery);
      setBarbers(barbersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Barber)));

      // Fetch Services
      const servicesQuery = query(collection(db, 'services'), where('isActive', '==', true));
      const servicesSnap = await getDocs(servicesQuery);
      setServices(servicesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Service)));
    };
    fetchData();
  }, []);

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const selectedService = services.find(s => s.id === data.serviceId);
      const selectedBarber = barbers.find(b => b.id === data.barberId);

      if (!selectedService || !selectedBarber) {
        toast.error("Serviço ou barbeiro inválido.");
        setLoading(false);
        return;
      }

      const [hours, minutes] = data.startTime.split(':').map(Number);
      // Assegura que a data base para o agendamento seja a selecionada no formulário
      const appointmentDate = startOfDay(data.date);
      appointmentDate.setHours(hours, minutes);

      const endTime = new Date(appointmentDate.getTime() + selectedService.duration * 60000);

      const newAppointment: Omit<Appointment, 'id'> = {
        clientId: data.clientId,
        barberId: data.barberId,
        serviceId: data.serviceId,
        date: appointmentDate,
        startTime: data.startTime,
        endTime: format(endTime, 'HH:mm'),
        status: 'scheduled',
        totalPrice: selectedService.price,
        commission: selectedService.price * (selectedBarber.commissionRate / 100),
        createdAt: new Date(),
      };

      await addDoc(collection(db, 'appointments'), newAppointment);
      toast.success('Agendamento criado com sucesso!');
      onAppointmentCreated();
      onClose();
    } catch (error) {
      console.error("Error creating appointment: ", error);
      toast.error("Erro ao criar agendamento.");
    } finally {
      setLoading(false);
    }
  };

  const timeSlots = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30"];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 rounded-xl border border-gray-800 w-full max-w-lg">
        <div className="flex items-center justify-between p-6 border-b border-gray-800">
          <h2 className="text-xl font-semibold text-white">Novo Agendamento</h2>
          <button onClick={onClose}><X className="h-5 w-5 text-gray-400 hover:text-white" /></button>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Cliente</label>
              <select {...register('clientId')} className="input-style">
                <option value="">Selecione um cliente</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {errors.clientId && <p className="error-message">{errors.clientId.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Barbeiro</label>
              <select {...register('barberId')} className="input-style">
                <option value="">Selecione um barbeiro</option>
                {barbers.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              {errors.barberId && <p className="error-message">{errors.barberId.message}</p>}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Serviço</label>
            <select {...register('serviceId')} className="input-style">
              <option value="">Selecione um serviço</option>
              {services.map(s => <option key={s.id} value={s.id}>{s.name} - R$ {s.price}</option>)}
            </select>
            {errors.serviceId && <p className="error-message">{errors.serviceId.message}</p>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Data</label>
              {/* 3. Lógica do Controller corrigida para ser mais robusta */}
              <Controller
                name="date"
                control={control}
                render={({ field }) => (
                  <input
                    type="date"
                    className="input-style"
                    value={field.value ? format(field.value, 'yyyy-MM-dd') : ''}
                    onChange={(e) => {
                      // Converte a string da data do input para um objeto Date
                      const dateValue = e.target.value ? parseISO(e.target.value) : null;
                      field.onChange(dateValue);
                    }}
                  />
                )}
              />
              {errors.date && <p className="error-message">{errors.date.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Horário</label>
              <select {...register('startTime')} className="input-style">
                  <option value="">Selecione um horário</option>
                  {timeSlots.map(time => <option key={time} value={time}>{time}</option>)}
              </select>
              {errors.startTime && <p className="error-message">{errors.startTime.message}</p>}
            </div>
          </div>
          
          <style>{`.input-style { width: 100%; padding: 0.75rem 1rem; background-color: #1F2937; border: 1px solid #374151; border-radius: 0.5rem; color: white; color-scheme: dark; } .error-message { color: #F87171; font-size: 0.875rem; margin-top: 0.25rem; }`}</style>

          <div className="flex space-x-4 pt-4">
            <button type="button" onClick={onClose} className="w-full py-3 border border-gray-600 rounded-lg hover:bg-gray-800">Cancelar</button>
            <button type="submit" disabled={loading} className="w-full py-3 bg-blue-900 hover:bg-blue-800 rounded-lg disabled:opacity-50">{loading ? 'Salvando...' : 'Agendar'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AppointmentForm;