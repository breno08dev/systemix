import React, { useState, useEffect, useCallback } from 'react';
import { Clock, User } from 'lucide-react';
import { collection, query, where, getDocs, addDoc, doc, getDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { Service, Barber, Appointment } from '../../types';
import { format, addDays, startOfDay, isSameDay, getDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';

type WorkingHours = { [key: string]: { opens: string; closes: string; isOpen: boolean; } };
type Holiday = { date: { toDate: () => Date }; description: string; };
type Settings = { workingHours: WorkingHours, holidays: Holiday[] };

const dayOfWeekMap = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const BookingCalendar: React.FC = () => {
  const { userProfile } = useAuth();
  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedBarber, setSelectedBarber] = useState<Barber | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const availableDates = Array.from({ length: 30 }, (_, i) => addDays(new Date(), i));

  useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true);
      try {
        const settingsRef = doc(db, 'settings', 'businessProfile');
        const servicesQuery = query(collection(db, 'services'), where('isActive', '==', true));
        const barbersQuery = query(collection(db, 'users'), where('role', '==', 'barber'), where('isActive', '==', true));

        const [settingsSnap, servicesSnap, barbersSnap] = await Promise.all([
          getDoc(settingsRef),
          getDocs(servicesQuery),
          getDocs(barbersQuery),
        ]);

        if (settingsSnap.exists()) {
          setSettings(settingsSnap.data() as Settings);
        } else {
            toast.error("Configurações da barbearia não encontradas.");
        }
        setServices(servicesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Service)));
        setBarbers(barbersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Barber)));

      } catch (error) {
        toast.error("Erro ao carregar dados para agendamento.");
        console.error('Error fetching initial data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchInitialData();
  }, []);

  const isDateDisabled = (date: Date): boolean => {
    if (!settings) return true;
    const isHoliday = settings.holidays?.some(h => isSameDay(h.date.toDate(), date));
    if (isHoliday) return true;
    const dayKey = dayOfWeekMap[getDay(date)];
    const daySettings = settings.workingHours?.[dayKey];
    return !daySettings || !daySettings.isOpen;
  };

  const generateAvailableSlots = useCallback(async () => {
    console.log("--- Iniciando Geração de Horários ---");
    if (!selectedBarber || !selectedDate || !settings) {
      console.log("DEBUG: Condições para gerar horários não atendidas.", { selectedBarber, selectedDate, settings });
      setAvailableSlots([]);
      return;
    }

    const dayKey = dayOfWeekMap[getDay(selectedDate)];
    const daySettings = settings.workingHours?.[dayKey];
    console.log(`DEBUG: Dia selecionado: ${dayKey}`, daySettings);

    if (!daySettings || !daySettings.isOpen) {
      console.log("DEBUG: O dia está configurado como fechado.");
      setAvailableSlots([]);
      return;
    }

    if (!daySettings.opens || !daySettings.closes || !daySettings.opens.includes(':') || !daySettings.closes.includes(':')) {
        console.error("DEBUG: Formato de horário inválido nas configurações.", daySettings);
        toast.error("Horários de funcionamento mal configurados.");
        setAvailableSlots([]);
        return;
    }

    try {
        const appointmentsQuery = query(
          collection(db, 'appointments'),
          where('barberId', '==', selectedBarber.id),
          where('date', '>=', startOfDay(selectedDate)),
          where('date', '<', startOfDay(addDays(selectedDate, 1)))
        );
        
        const appointmentsSnapshot = await getDocs(appointmentsQuery);
        const existingAppointments = appointmentsSnapshot.docs.map(doc => doc.data().startTime);
        console.log("DEBUG: Agendamentos existentes neste dia:", existingAppointments);

        const slots = [];
        const [startHour, startMinute] = daySettings.opens.split(':').map(Number);
        const [endHour, endMinute] = daySettings.closes.split(':').map(Number);
        
        console.log(`DEBUG: Horário de funcionamento: ${startHour}:${startMinute} até ${endHour}:${endMinute}`);

        let currentTime = new Date(selectedDate);
        currentTime.setHours(startHour, startMinute, 0, 0);

        let endTime = new Date(selectedDate);
        endTime.setHours(endHour, endMinute, 0, 0);

        while(currentTime < endTime) {
            const timeSlot = format(currentTime, 'HH:mm');
            if (!existingAppointments.includes(timeSlot)) {
                slots.push(timeSlot);
            }
            currentTime.setMinutes(currentTime.getMinutes() + 30);
        }

        console.log("--- Horários disponíveis gerados:", slots, "---");
        setAvailableSlots(slots);
    } catch (error) {
        console.error('Erro ao gerar horários disponíveis:', error);
        toast.error("Falha ao consultar disponibilidade.");
        setAvailableSlots([]);
    }
  }, [selectedDate, selectedBarber, settings]);

  useEffect(() => {
    generateAvailableSlots();
  }, [generateAvailableSlots]);

  const handleBooking = async () => {
    if (!selectedService || !selectedBarber || !selectedDate || !selectedTime || !userProfile) {
      toast.error('Por favor, preencha todos os campos');
      return;
    }

    setLoading(true);
    try {
      const [hours, minutes] = selectedTime.split(':').map(Number);
      const startTime = startOfDay(selectedDate);
      startTime.setHours(hours, minutes);
      
      const endTime = new Date(startTime);
      endTime.setMinutes(endTime.getMinutes() + selectedService.duration);

      const commission = selectedService.price * (selectedBarber.commissionRate / 100);

      const appointmentData: Omit<Appointment, 'id'> = {
        clientId: userProfile.id,
        barberId: selectedBarber.id,
        serviceId: selectedService.id,
        date: startTime,
        startTime: selectedTime,
        endTime: format(endTime, 'HH:mm'),
        status: 'scheduled',
        totalPrice: selectedService.price,
        commission,
        createdAt: new Date(),
      };

      await addDoc(collection(db, 'appointments'), appointmentData);
      
      toast.success('Agendamento realizado com sucesso!');
      
      setSelectedService(null);
      setSelectedBarber(null);
      setSelectedTime('');
      generateAvailableSlots();
      
    } catch (error) {
      console.error('Error creating appointment:', error);
      toast.error('Erro ao realizar agendamento');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
      return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
        <h1 className="text-2xl font-bold text-white mb-6">Agendar Horário</h1>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-white mb-4">Escolha o Serviço</h3>
              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
                {services.map((service) => (
                  <button
                    key={service.id}
                    onClick={() => setSelectedService(service)}
                    className={`w-full p-4 rounded-lg border transition-all text-left ${
                      selectedService?.id === service.id
                        ? 'border-blue-500 bg-blue-900 bg-opacity-50'
                        : 'border-gray-700 bg-gray-800 hover:border-gray-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-white font-medium">{service.name}</p>
                        <p className="text-gray-400 text-sm">{service.description}</p>
                        <p className="text-gray-400 text-sm">{service.duration} minutos</p>
                      </div>
                      <p className="text-green-400 font-semibold">
                        R$ {service.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {selectedService && (
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Escolha o Barbeiro</h3>
                <div className="space-y-3">
                  {barbers.map((barber) => (
                    <button
                      key={barber.id}
                      onClick={() => setSelectedBarber(barber)}
                      className={`w-full p-4 rounded-lg border transition-all text-left ${
                        selectedBarber?.id === barber.id
                          ? 'border-blue-500 bg-blue-900 bg-opacity-50'
                          : 'border-gray-700 bg-gray-800 hover:border-gray-600'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-gray-700 rounded-full flex items-center justify-center">
                          <User className="h-5 w-5 text-gray-400" />
                        </div>
                        <div>
                          <p className="text-white font-medium">{barber.name}</p>
                          <p className="text-gray-400 text-sm">Especialista</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-6">
            {selectedBarber && (
              <>
                <div>
                  <h3 className="text-lg font-semibold text-white mb-4">Escolha a Data</h3>
                  <div className="grid grid-cols-7 gap-2">
                    {availableDates.slice(0, 14).map((date) => {
                      const isDisabled = isDateDisabled(date);
                      return (
                        <button
                          key={date.toISOString()}
                          onClick={() => !isDisabled && setSelectedDate(date)}
                          disabled={isDisabled}
                          className={`p-3 rounded-lg border transition-all text-center ${
                            isSameDay(selectedDate, date) && !isDisabled
                              ? 'border-blue-500 bg-blue-900 bg-opacity-50'
                              : 'border-gray-700 bg-gray-800'
                          } ${
                            isDisabled
                              ? 'opacity-40 cursor-not-allowed text-gray-500'
                              : 'hover:border-gray-600'
                          }`}
                        >
                          <p className="text-white text-sm font-medium">{format(date, 'dd', { locale: ptBR })}</p>
                          <p className="text-gray-400 text-xs">{format(date, 'EEE', { locale: ptBR })}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {selectedDate && !isDateDisabled(selectedDate) && (
                  <div>
                    <h3 className="text-lg font-semibold text-white mb-4">Escolha o Horário</h3>
                    {availableSlots.length === 0 ? (
                      <div className="text-center py-8 bg-gray-800 rounded-lg border border-gray-700">
                        <Clock className="h-8 w-8 text-gray-600 mx-auto mb-2" />
                        <p className="text-gray-400">Nenhum horário disponível para este dia.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                        {availableSlots.map((slot) => (
                          <button
                            key={slot}
                            onClick={() => setSelectedTime(slot)}
                            className={`p-3 rounded-lg border transition-all ${
                              selectedTime === slot
                                ? 'border-blue-500 bg-blue-900 bg-opacity-50'
                                : 'border-gray-700 bg-gray-800 hover:border-gray-600'
                            }`}
                          >
                            <p className="text-white font-medium">{slot}</p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {selectedTime && (
                  <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                    <h4 className="text-white font-semibold mb-3">Resumo do Agendamento</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between"><span className="text-gray-400">Serviço:</span><span className="text-white">{selectedService?.name}</span></div>
                      <div className="flex justify-between"><span className="text-gray-400">Barbeiro:</span><span className="text-white">{selectedBarber?.name}</span></div>
                      <div className="flex justify-between"><span className="text-gray-400">Data:</span><span className="text-white">{format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}</span></div>
                      <div className="flex justify-between"><span className="text-gray-400">Horário:</span><span className="text-white">{selectedTime}</span></div>
                      <div className="flex justify-between border-t border-gray-700 pt-2">
                        <span className="text-gray-400">Total:</span>
                        <span className="text-green-400 font-semibold">R$ {selectedService?.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
                    </div>
                    
                    <button
                      onClick={handleBooking}
                      disabled={loading}
                      className="w-full mt-4 bg-blue-900 hover:bg-blue-800 text-white font-medium py-3 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loading ? 'Agendando...' : 'Confirmar Agendamento'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookingCalendar;