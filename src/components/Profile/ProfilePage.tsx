import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useAuth } from '../../contexts/AuthContext';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import toast from 'react-hot-toast';
import { Save } from 'lucide-react';

const schema = yup.object({
  name: yup.string().required('O nome é obrigatório.'),
  phone: yup.string().required('O telefone é obrigatório.'),
});

type FormData = yup.InferType<typeof schema>;

const ProfilePage: React.FC = () => {
  const { userProfile, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm<FormData>({
    resolver: yupResolver(schema),
  });

  useEffect(() => {
    // Popula o formulário com os dados do usuário quando eles estiverem disponíveis
    if (userProfile) {
      reset({
        name: userProfile.name,
        phone: userProfile.phone || '',
      });
    }
  }, [userProfile, reset]);

  const onSubmit = async (data: FormData) => {
    if (!userProfile) {
      toast.error("Usuário não encontrado.");
      return;
    }

    setLoading(true);
    try {
      const userRef = doc(db, 'users', userProfile.id);
      await updateDoc(userRef, {
        name: data.name,
        phone: data.phone,
      });
      toast.success("Perfil atualizado com sucesso!");
    } catch (error) {
      toast.error("Não foi possível atualizar o perfil.");
      console.error("Error updating profile: ", error);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Meu Perfil</h1>
      
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="bg-gray-900 rounded-xl border border-gray-800">
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Nome Completo</label>
              <input {...register('name')} type="text" className="input-style" />
              {errors.name && <p className="error-message">{errors.name.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Telefone</label>
              <input {...register('phone')} type="tel" className="input-style" />
              {errors.phone && <p className="error-message">{errors.phone.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">E-mail</label>
              <input value={userProfile?.email || ''} type="email" className="input-style bg-gray-800 cursor-not-allowed" readOnly />
            </div>
          </div>
          <div className="p-6 border-t border-gray-800 flex justify-end">
            <button type="submit" disabled={loading || !isDirty} className="bg-blue-900 hover:bg-blue-800 text-white font-medium py-2 px-6 rounded-lg flex items-center disabled:opacity-50 disabled:cursor-not-allowed">
              <Save className="h-5 w-5 mr-2" />
              {loading ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </div>
      </form>
      <style>{`.input-style { width: 100%; padding: 0.75rem 1rem; background-color: #1F2937; border: 1px solid #374151; border-radius: 0.5rem; color: white; } .error-message { color: #F87171; font-size: 0.875rem; margin-top: 0.25rem; }`}</style>
    </div>
  );
};

export default ProfilePage;