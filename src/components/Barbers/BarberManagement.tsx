import React, { useState, useEffect } from 'react';
import { Users, UserPlus, Trash2, Edit2 } from 'lucide-react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { Barber } from '../../types';
import toast from 'react-hot-toast';

const BarberManagement: React.FC = () => {
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBarbers = async () => {
      try {
        const barbersQuery = query(collection(db, 'users'), where('role', '==', 'barber'));
        const querySnapshot = await getDocs(barbersQuery);
        const barbersData = querySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
        })) as Barber[];
        setBarbers(barbersData);
      } catch (error) {
        console.error("Error fetching barbers: ", error);
        toast.error("Erro ao carregar os barbeiros.");
      } finally {
        setLoading(false);
      }
    };

    fetchBarbers();
  }, []);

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
        <h1 className="text-2xl font-bold text-white">Gestão de Barbeiros</h1>
        <button
          // onClick={() => setShowForm(true)} Habilitar quando o formulário de barbeiro for criado
          className="mt-4 sm:mt-0 bg-blue-900 hover:bg-blue-800 text-white px-6 py-3 rounded-lg font-medium transition-colors flex items-center space-x-2 disabled:opacity-50"
          disabled // Desabilitado por enquanto
        >
          <UserPlus className="h-5 w-5" />
          <span>Novo Barbeiro</span>
        </button>
      </div>

      <div className="bg-gray-900 rounded-xl border border-gray-800">
        <div className="p-6">
          {barbers.length === 0 ? (
            <div className="text-center py-8">
              <Users className="h-12 w-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400">Nenhum barbeiro cadastrado</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-700">
                <thead className="bg-gray-800">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Nome</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Email</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Telefone</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Status</th>
                    <th scope="col" className="relative px-6 py-3"><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody className="bg-gray-900 divide-y divide-gray-700">
                  {barbers.map((barber) => (
                    <tr key={barber.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-white">{barber.name}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">{barber.email}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">{barber.phone || '-'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {barber.isActive ? (
                          <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-900 text-green-300">Ativo</span>
                        ) : (
                          <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-red-900 text-red-300">Inativo</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                        <button className="p-2 text-gray-400 hover:text-blue-400 transition-colors"><Edit2 className="h-4 w-4" /></button>
                        <button className="p-2 text-gray-400 hover:text-red-400 transition-colors"><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BarberManagement;