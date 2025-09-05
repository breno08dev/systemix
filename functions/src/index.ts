import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

admin.initializeApp();
const db = admin.firestore();

interface CreateClientData {
  email: string;
  password: string;
  name: string;
  phone: string;
}

export const createClient = functions.https.onCall(
  async (data: CreateClientData, context: functions.https.CallableContext) => {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Você precisa estar autenticado para executar esta ação."
      );
    }

    const adminUserDoc = await db.collection("users").doc(context.auth.uid).get();
    if (!adminUserDoc.exists || adminUserDoc.data()?.role !== "admin") {
      throw new functions.https.HttpsError(
        "permission-denied",
        "Você não tem permissão para executar esta ação."
      );
    }

    const { email, password, name, phone } = data;
    if (!email || !password || !name || !phone) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "Dados incompletos. Forneça email, senha, nome e telefone."
      );
    }

    try {
      const userRecord = await admin.auth().createUser({
        email,
        password,
        displayName: name,
      });

      await db.collection("users").doc(userRecord.uid).set({
        id: userRecord.uid,
        name,
        email,
        phone,
        role: "client",
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        totalVisits: 0,
      });

      return { success: true, message: "Cliente criado com sucesso." };
    } catch (error: any) {
      console.error("Erro detalhado ao criar cliente:", error);
      if (error.code === "auth/email-already-exists") {
        throw new functions.https.HttpsError(
          "already-exists",
          "O e-mail fornecido já está em uso por outra conta."
        );
      }
      throw new functions.https.HttpsError(
        "internal",
        "Ocorreu um erro inesperado ao criar o cliente."
      );
    }
  }
);


interface CloseDayData {
    dateStr: string;
}

export const closeDay = functions.https.onCall(async (data: CloseDayData, context: functions.https.CallableContext) => {
    if (!context.auth) {
        throw new functions.https.HttpsError(
            "unauthenticated",
            "Você precisa estar autenticado para executar esta ação."
        );
    }

    const { dateStr } = data;

    if (!dateStr || typeof dateStr !== "string") {
        throw new functions.https.HttpsError(
            "invalid-argument",
            "A data (dateStr) deve ser fornecida no formato AAAA-MM-DD."
        );
    }

    const reportId = dateStr;
    const reportRef = db.collection("daily_reports").doc(reportId);

    const existingReport = await reportRef.get();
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
            "Nenhum agendamento concluído foi encontrado para este dia."
        );
    }

    let totalRevenue = 0;
    let totalCommissions = 0;
    const servicesMap = new Map<string, { serviceName: string; count: number; revenue: number }>();

    for (const doc of appointmentsSnap.docs) {
        const apt = doc.data();
        totalRevenue += apt.totalPrice;
        totalCommissions += apt.commission;

        const serviceId = apt.serviceId;
        if (servicesMap.has(serviceId)) {
            const serviceData = servicesMap.get(serviceId)!;
            serviceData.count += 1;
            serviceData.revenue += apt.totalPrice;
        } else {
            const serviceDoc = await db.collection("services").doc(serviceId).get();
            const serviceName = serviceDoc.exists ? serviceDoc.data()?.name : "Serviço Removido";
            servicesMap.set(serviceId, {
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