import { doc, getDoc, setDoc, updateDoc, increment, arrayUnion, runTransaction } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Appointment, Service } from '../types';
import { format } from 'date-fns';

/**
 * Atualiza (ou cria) o relatório financeiro do mês correspondente a um agendamento concluído.
 * Esta função utiliza uma transação para garantir a consistência dos dados.
 * @param appointment - O objeto completo do agendamento que foi concluído.
 */
export const updateFinancialReportForCompletedAppointment = async (appointment: Appointment) => {
  // 1. Determina o ID do relatório (ex: "2025-08")
  const reportId = format(appointment.date, 'yyyy-MM');
  const reportRef = doc(db, 'financial_reports', reportId);

  try {
    await runTransaction(db, async (transaction) => {
      const reportDoc = await transaction.get(reportRef);

      // Busca o nome do serviço para adicionar ao breakdown
      const serviceRef = doc(db, 'services', appointment.serviceId);
      const serviceDoc = await getDoc(serviceRef);
      const serviceName = serviceDoc.exists() ? (serviceDoc.data() as Service).name : 'Serviço Desconhecido';

      if (!reportDoc.exists()) {
        // 2. Se o relatório do mês não existe, cria um novo
        const newReport = {
          date: new Date(appointment.date.getFullYear(), appointment.date.getMonth(), 1), // Primeiro dia do mês
          totalRevenue: appointment.totalPrice,
          totalCommissions: appointment.commission,
          appointmentsCount: 1,
          servicesBreakdown: [{
            serviceId: appointment.serviceId,
            serviceName: serviceName,
            count: 1,
            revenue: appointment.totalPrice,
          }],
        };
        transaction.set(reportRef, newReport);
      } else {
        // 3. Se o relatório já existe, atualiza os valores
        const reportData = reportDoc.data();
        
        // Atualiza os totais
        transaction.update(reportRef, {
          totalRevenue: increment(appointment.totalPrice),
          totalCommissions: increment(appointment.commission),
          appointmentsCount: increment(1),
        });

        // Atualiza o breakdown de serviços
        const serviceIndex = reportData.servicesBreakdown.findIndex((s: any) => s.serviceId === appointment.serviceId);
        
        if (serviceIndex > -1) {
          // Se o serviço já existe no breakdown, incrementa seus valores
          const newBreakdown = [...reportData.servicesBreakdown];
          newBreakdown[serviceIndex].count += 1;
          newBreakdown[serviceIndex].revenue += appointment.totalPrice;
          transaction.update(reportRef, { servicesBreakdown: newBreakdown });
        } else {
          // Se é a primeira vez que esse serviço é concluído no mês, adiciona ao array
          transaction.update(reportRef, {
            servicesBreakdown: arrayUnion({
              serviceId: appointment.serviceId,
              serviceName: serviceName,
              count: 1,
              revenue: appointment.totalPrice,
            })
          });
        }
      }
    });
    console.log(`Relatório financeiro ${reportId} atualizado com sucesso.`);
  } catch (error) {
    console.error("Erro ao atualizar o relatório financeiro:", error);
  }
};