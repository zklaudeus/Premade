import type { BillingEntry, FunctionResponse } from "@premade/types";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../../lib/firebase.ts";
import {
  deleteBillingSchema,
  generateBillingSchema,
  generateMonthlyBillingSchema,
  generateWorkerBillingSchema,
  getBillingEntriesSchema,
  updateBillingStatusSchema,
} from "./schemas.ts";

const COLLECTION = "billingEntries";

// Valid status transitions: unpaid↔paid
const VALID_TRANSITIONS: Record<string, string[]> = {
  draft: ["unpaid", "paid"],
  approved: ["unpaid", "paid"],
  unpaid: ["paid"],
  paid: ["unpaid"],
};

export async function generateBillingReport(
  data: unknown,
  userId: string
): Promise<FunctionResponse<BillingEntry>> {
  const parsed = generateBillingSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { projectId, crewId, startDate, endDate } = parsed.data;
  const period = `${startDate} — ${endDate}`;

  try {
    // FK validation: verify project and crew exist
    const [projectDoc, crewDoc] = await Promise.all([
      db.collection("projects").doc(projectId).get(),
      db.collection("crews").doc(crewId).get(),
    ]);
    if (!projectDoc.exists) {
      return { data: null, error: "Proyecto no encontrado" };
    }
    if (!crewDoc.exists) {
      return { data: null, error: "Cuadrilla no encontrada" };
    }

    // Check for duplicate billing report (same project + crew + period)
    const existingSnap = await db
      .collection(COLLECTION)
      .where("projectId", "==", projectId)
      .where("crewId", "==", crewId)
      .where("period", "==", period)
      .limit(1)
      .get();
    if (!existingSnap.empty) {
      return { data: null, error: "Ya existe un informe para este proyecto, cuadrilla y período" };
    }

    // Get production entries for this project + crew in date range
    const productionSnap = await db
      .collection("productionEntries")
      .where("projectId", "==", projectId)
      .where("crewId", "==", crewId)
      .where("date", ">=", startDate)
      .where("date", "<=", endDate)
      .get();

    if (productionSnap.empty) {
      return { data: null, error: "No hay registros de producción para este período" };
    }

    // Aggregate quantities by variableId + workTypeId (composite key)
    const variableMap = new Map<
      string,
      { quantity: number; variableId: string; workTypeId?: string }
    >();
    for (const doc of productionSnap.docs) {
      const entry = doc.data();
      const key = `${entry.variableId}__${entry.workTypeId ?? "none"}`;
      const existing = variableMap.get(key);
      if (existing) {
        existing.quantity += entry.quantity;
      } else {
        variableMap.set(key, {
          variableId: entry.variableId,
          quantity: entry.quantity,
          workTypeId: entry.workTypeId,
        });
      }
    }

    // Get all products for this project to find variable details
    const productsSnap = await db
      .collection("projects")
      .doc(projectId)
      .collection("products")
      .get();

    // Collect variable details (name, code, m2, workTypeIds)
    const variableDetails = new Map<
      string,
      { name: string; code: string; m2: number; workTypeIds: string[] }
    >();
    const varSnapPromises = productsSnap.docs.map((productDoc) =>
      productDoc.ref.collection("variables").get()
    );
    const varSnaps = await Promise.all(varSnapPromises);
    for (const varsSnap of varSnaps) {
      for (const varDoc of varsSnap.docs) {
        const v = varDoc.data();
        variableDetails.set(varDoc.id, {
          name: v.name,
          code: v.code ?? "",
          m2: v.m2 ?? 0,
          workTypeIds: v.workTypeIds ?? [],
        });
      }
    }

    // Get work types to look up ratePerM2
    const workTypesSnap = await db.collection("workTypes").get();
    const workTypeRateMap = new Map<string, number>();
    for (const wtDoc of workTypesSnap.docs) {
      const wt = wtDoc.data();
      workTypeRateMap.set(wtDoc.id, wt.ratePerM2 ?? 0);
    }

    // Build billing items using quantity × m² × ratePerM2
    const items: Array<{
      variableId: string;
      variableName: string;
      variableCode: string;
      quantity: number;
      m2: number;
      ratePerM2: number;
      subtotal: number;
    }> = [];

    let totalAmount = 0;
    for (const [_key, agg] of variableMap) {
      const { variableId } = agg;
      const details = variableDetails.get(variableId);
      const m2 = details?.m2 ?? 0;

      // Find ratePerM2: use workTypeId from production entry, or first workType of the variable
      let ratePerM2 = 0;
      if (agg.workTypeId && workTypeRateMap.has(agg.workTypeId)) {
        ratePerM2 = workTypeRateMap.get(agg.workTypeId) ?? 0;
      } else if (details?.workTypeIds?.length) {
        const firstWorkTypeId = details.workTypeIds[0];
        if (firstWorkTypeId) {
          ratePerM2 = workTypeRateMap.get(firstWorkTypeId) ?? 0;
        }
      }

      const subtotal = agg.quantity * m2 * ratePerM2;
      items.push({
        variableId,
        variableName: details?.name ?? "Variable desconocida",
        variableCode: details?.code ?? "",
        quantity: agg.quantity,
        m2,
        ratePerM2,
        subtotal,
      });
      totalAmount += subtotal;
    }

    const docRef = db.collection(COLLECTION).doc();
    const billingEntry = {
      id: docRef.id,
      projectId,
      crewId,
      period,
      items,
      totalAmount,
      status: "unpaid" as const,
      createdBy: userId,
      createdAt: FieldValue.serverTimestamp(),
    };

    await docRef.set(billingEntry);
    return {
      data: { ...billingEntry, createdAt: new Date() } as unknown as BillingEntry,
      error: null,
    };
  } catch (err) {
    console.error("generateBillingReport error:", err);
    return { data: null, error: "Error al generar informe de facturación" };
  }
}

/**
 * Generate a monthly billing report for a crew (cross-project).
 * Sums all production entries for that crew in the given month,
 * across all projects.
 */
export async function generateMonthlyBillingReport(
  data: unknown,
  userId: string
): Promise<FunctionResponse<BillingEntry>> {
  const parsed = generateMonthlyBillingSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { crewId, month } = parsed.data;
  // month = "2026-03" → startDate = "2026-03-01", endDate = "2026-03-31"
  const [yearStr, monthStr] = month.split("-");
  const year = Number.parseInt(yearStr!, 10);
  const mon = Number.parseInt(monthStr!, 10);
  const startDate = `${month}-01`;
  const lastDay = new Date(year, mon, 0).getDate();
  const endDate = `${month}-${String(lastDay).padStart(2, "0")}`;

  // Human-readable period
  const MONTH_NAMES = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ];
  const period = `${MONTH_NAMES[mon - 1]} ${year}`;

  try {
    // Verify crew exists
    const crewDoc = await db.collection("crews").doc(crewId).get();
    if (!crewDoc.exists) {
      return { data: null, error: "Cuadrilla no encontrada" };
    }

    // Check for duplicate (same crew + month)
    const existingSnap = await db
      .collection(COLLECTION)
      .where("crewId", "==", crewId)
      .where("month", "==", month)
      .limit(1)
      .get();
    if (!existingSnap.empty) {
      return { data: null, error: "Ya existe un informe para esta cuadrilla y mes" };
    }

    // Get ALL production entries for this crew in the month (cross-project)
    const productionSnap = await db
      .collection("productionEntries")
      .where("crewId", "==", crewId)
      .where("date", ">=", startDate)
      .where("date", "<=", endDate)
      .get();

    if (productionSnap.empty) {
      return { data: null, error: "No hay registros de producción para este período" };
    }

    // Collect all project IDs involved
    const projectIds = new Set<string>();
    for (const doc of productionSnap.docs) {
      projectIds.add(doc.data().projectId);
    }

    // Load project names
    const projectNameMap = new Map<string, string>();
    const projectDocs = await Promise.all(
      [...projectIds].map((pid) => db.collection("projects").doc(pid).get())
    );
    for (const pdoc of projectDocs) {
      if (pdoc.exists) projectNameMap.set(pdoc.id, pdoc.data()?.name ?? pdoc.id);
    }

    // Aggregate by projectId + variableId + workTypeId
    const aggMap = new Map<
      string,
      {
        projectId: string;
        variableId: string;
        workTypeId?: string;
        quantity: number;
      }
    >();
    for (const doc of productionSnap.docs) {
      const entry = doc.data();
      const key = `${entry.projectId}__${entry.variableId}__${entry.workTypeId ?? "none"}`;
      const existing = aggMap.get(key);
      if (existing) {
        existing.quantity += entry.quantity;
      } else {
        aggMap.set(key, {
          projectId: entry.projectId,
          variableId: entry.variableId,
          workTypeId: entry.workTypeId,
          quantity: entry.quantity,
        });
      }
    }

    // Load variable details for all projects
    const variableDetails = new Map<
      string,
      { name: string; code: string; m2: number; workTypeIds: string[] }
    >();
    for (const pid of projectIds) {
      const productsSnap = await db.collection("projects").doc(pid).collection("products").get();
      const varSnapPromises = productsSnap.docs.map((pdoc) =>
        pdoc.ref.collection("variables").get()
      );
      const varSnaps = await Promise.all(varSnapPromises);
      for (const varsSnap of varSnaps) {
        for (const varDoc of varsSnap.docs) {
          const v = varDoc.data();
          variableDetails.set(varDoc.id, {
            name: v.name,
            code: v.code ?? "",
            m2: v.m2 ?? 0,
            workTypeIds: v.workTypeIds ?? [],
          });
        }
      }
    }

    // Load work type rates
    const workTypesSnap = await db.collection("workTypes").get();
    const workTypeRateMap = new Map<string, number>();
    for (const wtDoc of workTypesSnap.docs) {
      workTypeRateMap.set(wtDoc.id, wtDoc.data().ratePerM2 ?? 0);
    }

    // Build billing items
    const items: Array<{
      variableId: string;
      variableName: string;
      variableCode: string;
      projectId: string;
      projectName: string;
      quantity: number;
      m2: number;
      ratePerM2: number;
      subtotal: number;
    }> = [];

    let totalAmount = 0;
    for (const [_key, agg] of aggMap) {
      const details = variableDetails.get(agg.variableId);
      const m2 = details?.m2 ?? 0;

      let ratePerM2 = 0;
      if (agg.workTypeId && workTypeRateMap.has(agg.workTypeId)) {
        ratePerM2 = workTypeRateMap.get(agg.workTypeId) ?? 0;
      } else if (details?.workTypeIds?.length) {
        const firstWt = details.workTypeIds[0];
        if (firstWt) ratePerM2 = workTypeRateMap.get(firstWt) ?? 0;
      }

      const subtotal = agg.quantity * m2 * ratePerM2;
      items.push({
        variableId: agg.variableId,
        variableName: details?.name ?? "Variable desconocida",
        variableCode: details?.code ?? "",
        projectId: agg.projectId,
        projectName: projectNameMap.get(agg.projectId) ?? agg.projectId,
        quantity: agg.quantity,
        m2,
        ratePerM2,
        subtotal,
      });
      totalAmount += subtotal;
    }

    const docRef = db.collection(COLLECTION).doc();
    const billingEntry = {
      id: docRef.id,
      crewId,
      month,
      period,
      items,
      totalAmount,
      status: "unpaid" as const,
      createdBy: userId,
      createdAt: FieldValue.serverTimestamp(),
    };

    await docRef.set(billingEntry);
    return {
      data: { ...billingEntry, createdAt: new Date() } as unknown as BillingEntry,
      error: null,
    };
  } catch (err) {
    console.error("generateMonthlyBillingReport error:", err);
    return { data: null, error: "Error al generar informe mensual" };
  }
}

/**
 * Generate a monthly billing report for a single worker.
 * Finds ALL crews the worker belongs to (membership overlapping the month),
 * collects ALL production entries for those crews in the billing month,
 * and credits the full crew quantity (no division).
 * If a worker belongs to a crew during ANY part of the month,
 * ALL of that crew's monthly production is attributed to the worker.
 */
export async function generateWorkerBillingReport(
  data: unknown,
  userId: string
): Promise<FunctionResponse<BillingEntry>> {
  const parsed = generateWorkerBillingSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { workerId, month } = parsed.data;
  const [yearStr, monthStr] = month.split("-");
  const year = Number.parseInt(yearStr!, 10);
  const mon = Number.parseInt(monthStr!, 10);
  const startDate = `${month}-01`;
  const lastDay = new Date(year, mon, 0).getDate();
  const endDate = `${month}-${String(lastDay).padStart(2, "0")}`;

  const MONTH_NAMES = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ];
  const period = `${MONTH_NAMES[mon - 1]} ${year}`;

  try {
    // Verify worker exists
    const workerDoc = await db.collection("workers").doc(workerId).get();
    if (!workerDoc.exists) {
      return { data: null, error: "Trabajador no encontrado" };
    }
    const workerName = workerDoc.data()?.name ?? "Trabajador";

    // Check for duplicate (same worker + month)
    const existingSnap = await db
      .collection(COLLECTION)
      .where("workerId", "==", workerId)
      .where("month", "==", month)
      .limit(1)
      .get();
    if (!existingSnap.empty) {
      return { data: null, error: "Ya existe un informe para este trabajador y mes" };
    }

    // Find ALL crews this worker belongs to and collect their membership periods
    // A worker can belong to multiple crews simultaneously
    const crewsSnap = await db.collection("crews").get();
    const workerCrews: Array<{
      crewId: string;
      crewName: string;
      periods: Array<{ startDate: string; endDate?: string }>;
    }> = [];

    // Also store ALL members of each crew (to count active members per entry date)
    const crewAllMembersMap = new Map<
      string,
      Array<{ workerId: string; startDate: string; endDate?: string }>
    >();

    for (const crewDoc of crewsSnap.docs) {
      const crew = crewDoc.data();
      const members: Array<{ workerId: string; startDate: string; endDate?: string }> =
        crew.members ?? [];

      // Store all members for this crew (used to count active members per entry date)
      crewAllMembersMap.set(crewDoc.id, members);

      // Collect all membership periods for this worker that overlap with the month
      const periods = members.filter(
        (m) =>
          m.workerId === workerId &&
          m.startDate <= endDate &&
          (!m.endDate || m.endDate >= startDate)
      );

      if (periods.length > 0) {
        workerCrews.push({
          crewId: crewDoc.id,
          crewName: crew.name ?? crewDoc.id,
          periods: periods.map((p) => ({
            startDate: p.startDate,
            endDate: p.endDate,
          })),
        });
      }
    }

    if (workerCrews.length === 0) {
      return { data: null, error: "El trabajador no está asignado a ninguna cuadrilla" };
    }

    // Use the first crew as the primary crewId for the billing entry
    const primaryCrewId = workerCrews[0]!.crewId;

    // Get production entries for ALL crews the worker belongs to
    const productionDocs: FirebaseFirestore.QueryDocumentSnapshot[] = [];
    for (const wc of workerCrews) {
      const snap = await db
        .collection("productionEntries")
        .where("crewId", "==", wc.crewId)
        .where("date", ">=", startDate)
        .where("date", "<=", endDate)
        .get();
      productionDocs.push(...snap.docs);
    }

    if (productionDocs.length === 0) {
      return { data: null, error: "No hay registros de producción para este período" };
    }

    // Collect all project IDs involved
    const projectIds = new Set<string>();
    for (const doc of productionDocs) {
      projectIds.add(doc.data().projectId);
    }

    // Load project names
    const projectNameMap = new Map<string, string>();
    const projectDocs = await Promise.all(
      [...projectIds].map((pid) => db.collection("projects").doc(pid).get())
    );
    for (const pdoc of projectDocs) {
      if (pdoc.exists) projectNameMap.set(pdoc.id, pdoc.data()?.name ?? pdoc.id);
    }

    // Aggregate by projectId + variableId + workTypeId
    // Each worker receives their proportional share: quantity / activeMembers on that date
    // Rounded up (Math.ceil) to avoid losing fractions.
    const aggMap = new Map<
      string,
      { projectId: string; variableId: string; workTypeId?: string; quantity: number }
    >();
    for (const doc of productionDocs) {
      const entry = doc.data();

      // Count how many crew members were active on this entry's specific date
      const allMembers = crewAllMembersMap.get(entry.crewId) ?? [];
      const activeMemberCount = allMembers.filter(
        (m) =>
          entry.date >= m.startDate && (!m.endDate || entry.date <= m.endDate)
      ).length;
      const divisor = Math.max(activeMemberCount, 1);
      const workerQuantity = Math.ceil(entry.quantity / divisor);

      const key = `${entry.projectId}__${entry.variableId}__${entry.workTypeId ?? "none"}`;
      const existing = aggMap.get(key);
      if (existing) {
        existing.quantity += workerQuantity;
      } else {
        aggMap.set(key, {
          projectId: entry.projectId,
          variableId: entry.variableId,
          workTypeId: entry.workTypeId,
          quantity: workerQuantity,
        });
      }
    }

    if (aggMap.size === 0) {
      return {
        data: null,
        error: "No hay producción para las cuadrillas de este trabajador en este período",
      };
    }

    // Load variable details for all projects
    const variableDetails = new Map<
      string,
      { name: string; code: string; m2: number; workTypeIds: string[] }
    >();
    for (const pid of projectIds) {
      const productsSnap = await db.collection("projects").doc(pid).collection("products").get();
      const varSnapPromises = productsSnap.docs.map((pdoc) =>
        pdoc.ref.collection("variables").get()
      );
      const varSnaps = await Promise.all(varSnapPromises);
      for (const varsSnap of varSnaps) {
        for (const varDoc of varsSnap.docs) {
          const v = varDoc.data();
          variableDetails.set(varDoc.id, {
            name: v.name,
            code: v.code ?? "",
            m2: v.m2 ?? 0,
            workTypeIds: v.workTypeIds ?? [],
          });
        }
      }
    }

    // Load work type rates
    const workTypesSnap = await db.collection("workTypes").get();
    const workTypeRateMap = new Map<string, number>();
    for (const wtDoc of workTypesSnap.docs) {
      workTypeRateMap.set(wtDoc.id, wtDoc.data().ratePerM2 ?? 0);
    }

    // Build billing items — full quantity (already filtered by worker's active dates)
    const items: Array<{
      variableId: string;
      variableName: string;
      variableCode: string;
      projectId: string;
      projectName: string;
      quantity: number;
      m2: number;
      ratePerM2: number;
      subtotal: number;
    }> = [];

    let totalAmount = 0;
    for (const [_key, agg] of aggMap) {
      const details = variableDetails.get(agg.variableId);
      const m2 = details?.m2 ?? 0;

      let ratePerM2 = 0;
      if (agg.workTypeId && workTypeRateMap.has(agg.workTypeId)) {
        ratePerM2 = workTypeRateMap.get(agg.workTypeId) ?? 0;
      } else if (details?.workTypeIds?.length) {
        const firstWt = details.workTypeIds[0];
        if (firstWt) ratePerM2 = workTypeRateMap.get(firstWt) ?? 0;
      }

      // Worker's proportional quantity (already divided by active member count per entry)
      const subtotal = agg.quantity * m2 * ratePerM2;
      items.push({
        variableId: agg.variableId,
        variableName: details?.name ?? "Variable desconocida",
        variableCode: details?.code ?? "",
        projectId: agg.projectId,
        projectName: projectNameMap.get(agg.projectId) ?? agg.projectId,
        quantity: agg.quantity,
        m2,
        ratePerM2,
        subtotal: Math.round(subtotal),
      });
      totalAmount += Math.round(subtotal);
    }

    const docRef = db.collection(COLLECTION).doc();
    const billingEntry = {
      id: docRef.id,
      crewId: primaryCrewId,
      crewNames: workerCrews.map((wc) => wc.crewName),
      workerId,
      workerName,
      month,
      period,
      items,
      totalAmount,
      status: "unpaid" as const,
      createdBy: userId,
      createdAt: FieldValue.serverTimestamp(),
    };

    await docRef.set(billingEntry);
    return {
      data: { ...billingEntry, createdAt: new Date() } as unknown as BillingEntry,
      error: null,
    };
  } catch (err) {
    console.error("generateWorkerBillingReport error:", err);
    return { data: null, error: "Error al generar informe del trabajador" };
  }
}

export async function getBillingEntries(data: unknown): Promise<FunctionResponse<BillingEntry[]>> {
  const parsed = getBillingEntriesSchema.safeParse(data ?? {});
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { projectId, crewId, month } = parsed.data;

  try {
    let query: FirebaseFirestore.Query = db.collection(COLLECTION);

    if (projectId) query = query.where("projectId", "==", projectId);
    if (crewId) query = query.where("crewId", "==", crewId);
    if (month) query = query.where("month", "==", month);

    query = query.orderBy("createdAt", "desc").limit(200);

    const snapshot = await query.get();
    const entries = snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
    return { data: entries as unknown as BillingEntry[], error: null };
  } catch (err) {
    console.error("getBillingEntries error:", err);
    return { data: null, error: "Error al obtener facturaciones" };
  }
}

export async function updateBillingStatus(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<BillingEntry>> {
  const parsed = updateBillingStatusSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { id, status } = parsed.data;

  try {
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Facturación no encontrada" };

    const currentStatus = doc.data()?.status ?? "unpaid";
    const allowed = VALID_TRANSITIONS[currentStatus] ?? [];
    if (!allowed.includes(status)) {
      return {
        data: null,
        error: `No se puede cambiar de "${currentStatus}" a "${status}"`,
      };
    }

    await docRef.update({ status, updatedAt: FieldValue.serverTimestamp() });
    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id } as unknown as BillingEntry, error: null };
  } catch (err) {
    console.error("updateBillingStatus error:", err);
    return { data: null, error: "Error al actualizar estado" };
  }
}

export async function deleteBillingEntry(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<{ success: boolean }>> {
  const parsed = deleteBillingSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { id } = parsed.data;

  try {
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Facturación no encontrada" };

    const currentStatus = doc.data()?.status;
    if (currentStatus === "paid") {
      return { data: null, error: "No se puede eliminar una facturación ya pagada" };
    }

    await docRef.delete();
    return { data: { success: true }, error: null };
  } catch (err) {
    console.error("deleteBillingEntry error:", err);
    return { data: null, error: "Error al eliminar facturación" };
  }
}
