import React, { useState, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { doc, getDoc, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '../../config/firebase';
import toast from 'react-hot-toast';
import { Clock, Save, Building, CalendarOff, Trash2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';

// Tipos para os dados do formulário
type Holiday = {
  date: Date;
  description: string;
};

type FormData = {
  workingHours: {
    [key: string]: {
      opens: string;
      closes: string;
      isOpen: boolean;
    };
  };
  holidays: Holiday[];
};

const daysOfWeek = [
  { key: 'sunday', label: 'Domingo' },
  { key: 'monday', label: 'Segunda-feira' },
  { key: 'tuesday', label: 'Terça-feira' },
  { key: 'wednesday', label: 'Quarta-feira' },
  { key: 'thursday', label: 'Quinta-feira' },
  { key: 'friday', label: 'Sexta-feira' },
  { key: 'saturday', label: 'Sábado' },
];

const timeSlots = Array.from({ length: 24 }, (_, i) => `${i.toString().padStart(2, '0')}:00`);

const SettingsPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  
  const { register, handleSubmit, reset, control, watch } = useForm<FormData>({
    defaultValues: {
      workingHours: Object.fromEntries(daysOfWeek.map(day => [day.key, { opens: '09:00', closes: '19:00', isOpen: day.key !== 'sunday' }])),
      holidays: []
    }
  });

  const { fields, append, remove } = useFieldArray({ control, name: "holidays" });
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [newHolidayDesc, setNewHolidayDesc] = useState('');
  const workingHoursValues = watch('workingHours');

  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        const settingsRef = doc(db, 'settings', 'businessProfile');
        const docSnap = await getDoc(settingsRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.holidays && Array.isArray(data.holidays)) {
            data.holidays = data.holidays.map((h: { date: Timestamp, description: string }) => ({
              ...h,
              date: h.date.toDate()
            }));
          }
          reset(data);
        }
      } catch (error: any) {
        // Lógica de erro aprimorada para dar um feedback mais claro
        if (error.code === 'permission-denied') {
          toast.error("Você não tem permissão para carregar as configurações.");
        } else {
          toast.error("Erro ao carregar configurações.");
        }
        console.error("Error fetching settings:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, [reset]);

  const handleAddHoliday = () => {
    if (!newHolidayDate || !newHolidayDesc) {
      toast.error("Preencha a data e a descrição do feriado.");
      return;
    }
    append({ date: parseISO(newHolidayDate), description: newHolidayDesc });
    setNewHolidayDate('');
    setNewHolidayDesc('');
  };

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const settingsRef = doc(db, 'settings', 'businessProfile');
      const dataToSave = {
        ...data,
        holidays: data.holidays.map(h => ({ ...h, date: Timestamp.fromDate(h.date) }))
      };
      await setDoc(settingsRef, dataToSave, { merge: true });
      toast.success("Configurações salvas com sucesso!");
    } catch (error: any) {
      if (error.code === 'permission-denied') {
        toast.error("Você não tem permissão para salvar as configurações.");
      } else {
        toast.error("Não foi possível salvar as configurações.");
      }
      console.error("Error saving settings:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>;

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white">Configurações da Barbearia</h1>
        <button form="settings-form" type="submit" disabled={loading} className="bg-blue-900 hover:bg-blue-800 text-white font-medium py-2 px-6 rounded-lg flex items-center disabled:opacity-50">
          <Save className="h-5 w-5 mr-2" />
          {loading ? 'Salvando...' : 'Salvar Todas as Alterações'}
        </button>
      </div>

      <form id="settings-form" onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="bg-gray-900 rounded-xl border border-gray-800">
          <div className="p-6 border-b border-gray-800"><h2 className="text-lg font-semibold text-white flex items-center"><Clock className="h-5 w-5 mr-2" /> Horário de Funcionamento</h2></div>
          <div className="p-6 space-y-4">
            {daysOfWeek.map(day => {
              const isDayOpen = workingHoursValues?. [day.key]?.isOpen;
              return (
                <div key={day.key} className={`grid grid-cols-1 md:grid-cols-4 items-center gap-4 p-3 rounded-lg transition-colors ${isDayOpen ? 'bg-gray-800' : 'bg-gray-800/50'}`}>
                  <div className="col-span-1 flex items-center"><input {...register(`workingHours.${day.key}.isOpen`)} type="checkbox" className="h-4 w-4 rounded bg-gray-700 border-gray-600 text-blue-600 focus:ring-blue-500"/><label className="ml-3 text-white font-medium">{day.label}</label></div>
                  <div className="col-span-1"><select {...register(`workingHours.${day.key}.opens`)} className="input-style" disabled={!isDayOpen}>{timeSlots.map(time => <option key={time} value={time}>{time}</option>)}</select></div>
                  <div className="col-span-1"><select {...register(`workingHours.${day.key}.closes`)} className="input-style" disabled={!isDayOpen}>{timeSlots.map(time => <option key={time} value={time}>{time}</option>)}</select></div>
                  <div className="col-span-1 text-center text-gray-400">{!isDayOpen && <span className="font-semibold text-red-400">Fechado</span>}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-gray-900 rounded-xl border border-gray-800">
          <div className="p-6 border-b border-gray-800"><h2 className="text-lg font-semibold text-white flex items-center"><CalendarOff className="h-5 w-5 mr-2" /> Feriados e Datas Fechadas</h2></div>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div><label className="block text-sm font-medium text-gray-300 mb-2">Data</label><input value={newHolidayDate} onChange={e => setNewHolidayDate(e.target.value)} type="date" className="input-style"/></div>
              <div><label className="block text-sm font-medium text-gray-300 mb-2">Descrição</label><input value={newHolidayDesc} onChange={e => setNewHolidayDesc(e.target.value)} type="text" placeholder="Ex: Natal" className="input-style"/></div>
              <button type="button" onClick={handleAddHoliday} className="bg-green-700 hover:bg-green-600 text-white font-medium py-2 px-4 rounded-lg">Adicionar Data</button>
            </div>
            <div className="space-y-2 pt-4">
              {fields.map((field, index) => (
                <div key={field.id} className="flex justify-between items-center p-3 bg-gray-800 rounded-lg">
                  <p className="text-white">{format(field.date, 'dd/MM/yyyy')} - <span className="text-gray-400">{field.description}</span></p>
                  <button type="button" onClick={() => remove(index)} className="p-1 text-gray-400 hover:text-red-400"><Trash2 className="h-4 w-4"/></button>
                </div>
              ))}
              {fields.length === 0 && <p className="text-center text-gray-500 py-4">Nenhuma data fechada adicionada.</p>}
            </div>
          </div>
        </div>
      </form>
      <style>{`.input-style { width: 100%; padding: 0.5rem; background-color: #1F2937; border: 1px solid #374151; border-radius: 0.5rem; color: white; color-scheme: dark; } .input-style:disabled { background-color: #374151; opacity: 0.5; cursor: not-allowed; }`}</style>
    </div>
  );
};

export default SettingsPage;