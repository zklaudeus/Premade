import { FieldValue } from "firebase-admin/firestore";
import type { FunctionResponse } from "@premade/types";
import { db } from "../../lib/firebase.ts";
import {
  generateBillingSchema,
  getBillingEntriesSchema,
  updateBillingStatusSchema,
} from "./schemas.ts";

const COLLECTION = "billingEntries";

export async function generateBillingReport(
  data: unknown,
  userId: string,
): Promise<FunctionResponse<any>> {
  const parsed = generateBillingSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
  }

  const { projectId, crewId, period } = parsed.data;

  try {
    // Get production entries for this project + crew + period (YYYY-MM)
    const productionSnap = await db
      .collection("productionEntries")
      .where("projectId", "==", projectId)
      .where("crewId", "==", crewId)
      .where("date", ">=", `${period}-01`)
      .where("date", "<=", `${period}-31`)
      .get();

    if (productionSnap.empty) {
      return { data: null, error: "No hay registros de producción para este período" };
    }

    // Aggregate quantities by variableId
    const variableMap = new Map<string, { quantity: number; variableId: string }>();
    for (const doc of productionSnap.docs) {
      const entry = doc.data();
      const existing = variableMap.get(entry.variableId);
      if (existing) {
        existing.quantity += entry.quantity;
      } else {
        variableMap.set(entry.variableId, {
          variableId: entry.variableId,
          quantity: entry.quantity,
        });
      }
    }

    // Get all products for this project to find variable details
    const productsSnap = await db
      .collection("projects")
      .doc(projectId)
      .collection("products")
      .get();

    // Collect all variables from all products
    const variableDetails = new Map<string, { name: string; unitCost: number }>();
    for (const productDoc of productsSnap.docs) {
      const varsSnap = await productDoc.ref.collection("variables").get();
      for (const varDoc of varsSnap.docs) {
        const v = varDoc.data();
        variableDetails.set(varDoc.id, { name: v.name, unitCost: v.unitCost ?? 0 });
      }
    }

    // Build billing items
    const items: Array<{
      variableId: string;
      variableName: string;
      quantity: number;
      unitCost: number;
      subtotal: number;
    }> = [];

    let totalAmount = 0;
    for (const [variableId, agg] of variableMap) {
      const details = variableDetails.get(variableId);
      const unitCost = details?.unitCost ?? 0;
      const subtotal = agg.quantity * unitCost;
      items.push({
        variableId,
        variableName: details?.name ?? "Variable desconocida",
        quantity: agg.quantity,
        unitCost,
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
    return { data: { ...billingEntry, createdAt: new Date() }, error: null };
  } catch (err) {
    console.error("generateBillingReport error:", err);
    return { data: null, error: "Error al generar informe de facturación" };
  }
}

export async function getBillingEntries(
  data: unknown,
): Promise<FunctionResponse<any[]>> {
  const parsed = getBillingEntriesSchema.safeParse(data ?? {});
  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
  }

  const { projectId, crewId, period } = parsed.data;

  try {
    let query: FirebaseFirestore.Query = db.collection(COLLECTION);

    if (projectId) query = query.where("projectId", "==", projectId);
    if (crewId) query = query.where("crewId", "==", crewId);
    if (period) query = query.where("period", "==", period);

    query = query.orderBy("createdAt", "desc").limit(100);

    const snapshot = await query.get();
    const entries = snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
    return { data: entries, error: null };
  } catch (err) {
    console.error("getBillingEntries error:", err);
    return { data: null, error: "Error al obtener facturaciones" };
  }
}

export async function updateBillingStatus(
  data: unknown,
  _userId: string,
): Promise<FunctionResponse<any>> {
  const parsed = updateBillingStatusSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
  }

  const { id, status } = parsed.data;

  try {
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Facturación no encontrada" };

    await docRef.update({ status });
    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id }, error: null };
  } catch (err) {
    console.error("updateBillingStatus error:", err);
    return { data: null, error: "Error al actualizar estado" };
  }
}
