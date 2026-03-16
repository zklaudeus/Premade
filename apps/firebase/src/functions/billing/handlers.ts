import type { BillingEntry, FunctionResponse } from "@premade/types";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../../lib/firebase.ts";
import {
  deleteBillingSchema,
  generateBillingSchema,
  getBillingEntriesSchema,
  updateBillingStatusSchema,
} from "./schemas.ts";

const COLLECTION = "billingEntries";

// Valid status transitions: draft→approved, approved→paid. No reversals from paid.
const VALID_TRANSITIONS: Record<string, string[]> = {
  draft: ["approved", "paid"],
  approved: ["paid", "draft"],
  paid: [],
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

    // Collect variable details (name, m2, workTypeIds)
    const variableDetails = new Map<string, { name: string; m2: number; workTypeIds: string[] }>();
    const varSnapPromises = productsSnap.docs.map((productDoc) =>
      productDoc.ref.collection("variables").get()
    );
    const varSnaps = await Promise.all(varSnapPromises);
    for (const varsSnap of varSnaps) {
      for (const varDoc of varsSnap.docs) {
        const v = varDoc.data();
        variableDetails.set(varDoc.id, {
          name: v.name,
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
      status: "draft" as const,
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

export async function getBillingEntries(data: unknown): Promise<FunctionResponse<BillingEntry[]>> {
  const parsed = getBillingEntriesSchema.safeParse(data ?? {});
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { projectId, crewId } = parsed.data;

  try {
    let query: FirebaseFirestore.Query = db.collection(COLLECTION);

    if (projectId) query = query.where("projectId", "==", projectId);
    if (crewId) query = query.where("crewId", "==", crewId);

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

    const currentStatus = doc.data()?.status ?? "draft";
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
