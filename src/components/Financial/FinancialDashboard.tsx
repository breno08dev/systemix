import React, { useState, useEffect } from 'react';
import { DollarSign, TrendingUp, Scissors, Calendar, Filter } from 'lucide-react';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { FinancialReport } from '../../types';
import toast from 'react-hot-toast';
// 👇 AQUI ESTÁ A CORREÇÃO: Adicionado 'endOfDay' à importação 👇
import { format, startOfMonth, endOfMonth, parseISO, endOfDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const FinancialDashboard: React.FC = () => {
  const [allReports, setAllReports] = useState<FinancialReport[]>([]);
  const [filteredReports, setFilteredReports] = useState<FinancialReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState<string>(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState<string>(format(endOfMonth(new Date()), 'yyyy-MM-dd'));

  // Função para buscar os relatórios
  const fetchReports = async () => {
    setLoading(true);
    try {
      const reportsQuery = query(collection(db, 'financial_reports'), orderBy('date', 'desc'));
      const querySnapshot = await getDocs(reportsQuery);
      const reportsData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        date: doc.data().date.toDate(),
      })) as FinancialReport[];
      setAllReports(reportsData);
      return reportsData; // Retorna os dados para o filtro inicial
    } catch (error) {
      console.error("Error fetching financial reports: ", error);
      toast.error("Erro ao carregar relatórios financeiros.");
      return []; // Retorna array vazio em caso de erro
    } finally {
      setLoading(false);
    }
  };

  // Função para aplicar o filtro
  const applyFilter = (reports: FinancialReport[], start: string, end: string) => {
    const startDateObj = parseISO(start);
    const endDateObj = endOfDay(parseISO(end)); // Usa a função corrigida
    
    const filtered = reports.filter(report => {
      const reportDate = report.date;
      return reportDate >= startDateObj && reportDate <= endDateObj;
    });
    setFilteredReports(filtered);
  };

  useEffect(() => {
    fetchReports().then(initialReports => {
      // Aplica o filtro inicial assim que os dados são carregados
      applyFilter(initialReports, startDate, endDate);
    });
  }, []);
  
  const handleFilterClick = () => {
    applyFilter(allReports, startDate, endDate);
    toast.success(`Exibindo ${filteredReports.length} relatórios.`);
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
        <h1 className="text-2xl font-bold text-white">Painel Financeiro</h1>
        <div className="flex items-center space-x-2 mt-2 sm:mt-0">
          <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="bg-gray-800 border border-gray-700 text-white rounded-lg px-3 py-2" />
          <span className="text-gray-400">até</span>
          <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="bg-gray-800 border border-gray-700 text-white rounded-lg px-3 py-2" />
          <button onClick={handleFilterClick} className="p-2 bg-blue-900 hover:bg-blue-800 rounded-lg"><Filter className="h-5 w-5 text-white" /></button>
        </div>
      </div>
      
      {filteredReports.length === 0 ? (
        <div className="text-center py-16 bg-gray-900 rounded-xl border border-gray-800">
          <DollarSign className="h-12 w-12 text-gray-600 mx-auto mb-4" />
          <p className="text-gray-400">Nenhum relatório financeiro encontrado para o período selecionado.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredReports.map(report => (
            <div key={report.id} className="bg-gray-900 rounded-xl border border-gray-800 p-6">
              <h2 className="text-xl font-semibold text-white mb-4 flex items-center">
                <Calendar className="h-5 w-5 mr-2 text-gray-400" />
                Relatório de {format(report.date, "MMMM 'de' yyyy", { locale: ptBR })}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div className="bg-gray-800 p-4 rounded-lg">
                  <p className="text-sm text-gray-400 flex items-center"><DollarSign className="h-4 w-4 mr-1" /> Receita Total</p>
                  <p className="text-2xl font-bold text-green-400">R$ {(report.totalRevenue || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                </div>
                <div className="bg-gray-800 p-4 rounded-lg">
                  <p className="text-sm text-gray-400 flex items-center"><TrendingUp className="h-4 w-4 mr-1" /> Comissões Totais</p>
                  <p className="text-2xl font-bold text-yellow-400">R$ {(report.totalCommissions || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                </div>
                <div className="bg-gray-800 p-4 rounded-lg">
                  <p className="text-sm text-gray-400 flex items-center"><Scissors className="h-4 w-4 mr-1" /> Agendamentos Concluídos</p>
                  <p className="text-2xl font-bold text-white">{report.appointmentsCount || 0}</p>
                </div>
              </div>
              <div>
                <h3 className="text-lg font-medium text-white mb-3">Desempenho por Serviço</h3>
                <div className="space-y-2">
                  {report.servicesBreakdown && Array.isArray(report.servicesBreakdown) ? (
                    report.servicesBreakdown.map((service, index) => (
                      <div key={service.serviceId || index} className="flex justify-between items-center bg-gray-800 p-3 rounded-md">
                        <div>
                          <p className="text-white font-medium">{service.serviceName || 'Serviço sem nome'}</p>
                          <p className="text-sm text-gray-400">{(service.count || 0)} serviços realizados</p>
                        </div>
                        <p className="text-lg font-semibold text-green-400">R$ {(service.revenue || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-500 text-sm">Não há dados de serviços para este relatório.</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default FinancialDashboard;