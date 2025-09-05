import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { Eye, EyeOff, Scissors, AlertCircle } from 'lucide-react'; // 1. Importe o ícone de alerta
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const schema = yup.object({
  email: yup.string().email('Email inválido').required('Email é obrigatório'),
  password: yup.string().min(6, 'Senha deve ter pelo menos 6 caracteres').required('Senha é obrigatória'),
});

type FormData = yup.InferType<typeof schema>;

const LoginForm: React.FC = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  // 2. Crie um estado para armazenar a mensagem de erro
  const [loginError, setLoginError] = useState<string | null>(null);
  const { login } = useAuth();
  const navigate = useNavigate();

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: yupResolver(schema)
  });

  // 3. Atualize a função onSubmit para tratar os erros
  const onSubmit = async (data: FormData) => {
    setLoading(true);
    setLoginError(null); // Limpa erros anteriores ao tentar novamente

    try {
      await login(data.email, data.password);
      navigate('/dashboard');
    } catch (error: any) {
      // Verifica o código de erro do Firebase e define uma mensagem amigável
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        setLoginError('E-mail ou senha inválidos. Por favor, tente novamente.');
      } else {
        setLoginError('Ocorreu um erro inesperado. Tente novamente mais tarde.');
      }
      console.error('Login error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-blue-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-gray-900 rounded-2xl shadow-2xl border border-gray-800 p-8">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-900 rounded-full mb-4">
              <Scissors className="h-8 w-8 text-blue-400" />
            </div>
            <h1 className="text-2xl font-bold text-white">SystMix</h1>
            <p className="text-gray-400 mt-2">Sistema de Gestão para Barbearias</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Campos de e-mail e senha continuam os mesmos */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Email</label>
              <input {...register('email')} type="email" className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" placeholder="nome@email.com"/>
              {errors.email && (<p className="text-red-400 text-sm mt-1">{errors.email.message}</p>)}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Senha</label>
              <div className="relative">
                <input {...register('password')} type={showPassword ? 'text' : 'password'} className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all pr-12" placeholder="*******"/>
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-300">
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {errors.password && (<p className="text-red-400 text-sm mt-1">{errors.password.message}</p>)}
            </div>
            
            <button type="submit" disabled={loading} className="w-full bg-blue-900 hover:bg-blue-800 text-white font-medium py-3 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
              {loading ? 'Entrando...' : 'Entrar'}
            </button>
          </form>

          {/* 4. Adicione o bloco para exibir a mensagem de erro */}
          {loginError && (
            <div className="mt-4 flex items-start space-x-2 text-red-400 bg-red-900/30 border border-red-800 rounded-lg p-3">
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
              <p className="text-sm">{loginError}</p>
            </div>
          )}

          <div className="mt-6 text-center">
            <p className="text-gray-400 text-sm">
              Não tem uma conta?{' '}
              <button onClick={() => navigate('/register')} className="text-blue-400 hover:text-blue-300 font-medium">
                Cadastre-se aqui
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;