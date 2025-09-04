import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import LoginForm from '.src/components/Auth/LoginForm';

admin.initializeApp();
const db = admin.firestore();

export const closeDay = functions.https.onCall(async (data, context) => {
  // Garante que o usuário que está chamando a função está autenticado.
 if (!context.auth) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "Você precisa estar autenticado para executar esta ação.",
    );
  }
  
  // Acessa a data de forma segura
  const dateStr = data.dateStr;
  if (!dateStr || typeof dateStr !== "string") {
    throw new functions.https.HttpsError(
      "invalid-argument",
      "A data (dateStr) deve ser fornecida no formato AAAA-MM-DD.",
    );
  }

  const reportId = dateStr;
  const reportRef = db.collection("daily_reports").doc(reportId);

  const existingReport = await reportRef.get();
  // No servidor, 'exists' é uma propriedade, não uma função.
  if (existingReport.exists) {
    throw new functions.https.HttpsError(
      "already-exists",
      `O dia ${dateStr} já foi fechado.`
    );
  }

  const date = new Date(dateStr);
  const startOfDay = new Date(date.setUTCHours(0, 0, 0, 0));
  const endOfDay = new Date(date.setUTCHours(23, 59, 59, 999));

  const appointmentsQuery = db.collection("appointments")
    .where("date", ">=", startOfDay)
    .where("date", "<=", endOfDay)
    .where("status", "==", "completed");

  const appointmentsSnap = await appointmentsQuery.get();
  if (appointmentsSnap.empty) {
    throw new functions.https.HttpsError(
      "not-found",
      "Nenhum agendamento concluído foi encontrado para este dia.",
    );
  }

  let totalRevenue = 0;
  let totalCommissions = 0;
  const servicesMap = new Map<string, { serviceName: string, count: number, revenue: number }>();

  for (const doc of appointmentsSnap.docs) {
    const apt = doc.data();
    totalRevenue += apt.totalPrice;
    totalCommissions += apt.commission;

    if (servicesMap.has(apt.serviceId)) {
      const serviceData = servicesMap.get(apt.serviceId)!;
      serviceData.count += 1;
      serviceData.revenue += apt.totalPrice;
    } else {
      const serviceDoc = await db.collection("services").doc(apt.serviceId).get();
      // 'exists' é uma propriedade aqui.
      const serviceName = serviceDoc.exists ? serviceDoc.data()?.name : "Serviço Removido";
      servicesMap.set(apt.serviceId, {
        serviceName: serviceName,
        count: 1,
        revenue: apt.totalPrice,
      });
    }
  }
  
  const servicesBreakdown = Array.from(servicesMap.entries()).map(([serviceId, serviceData]) => ({
    serviceId,
    ...serviceData,
  }));

  await reportRef.set({
    date: admin.firestore.Timestamp.fromDate(startOfDay),
    totalRevenue,
    totalCommissions,
    netRevenue: totalRevenue - totalCommissions,
    completedAppointments: appointmentsSnap.size,
    servicesBreakdown,
  });

  return { success: true, message: `Dia ${dateStr} fechado com sucesso!` };
});
