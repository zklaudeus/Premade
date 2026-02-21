import type { FunctionResponse } from "@premade/types";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../../lib/firebase.ts";
import {
  bulkCreateProductionEntrySchema,
  createProductionEntrySchema,
  getProductionEntriesSchema,
} from "./schemas.ts";

const COLLECTION = "productionEntries";

export async function createProductionEntry(
  data: unknown,
  userId: string
): Promise<FunctionResponse<any>> {
  const parsed = createProductionEntrySchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  try {
    const docRef = db.collection(COLLECTION).doc();
    const entry = {
      id: docRef.id,
      ...parsed.data,
      createdBy: userId,
      createdAt: FieldValue.serverTimestamp(),
    };
    await docRef.set(entry);
    return { data: { ...entry, createdAt: new Date() }, error: null };
  } catch (err) {
    console.error("createProductionEntry error:", err);
    return { data: null, error: "Error al registrar producción" };
  }
}

export async function bulkCreateProductionEntries(
  data: unknown,
  userId: string
): Promise<FunctionResponse<{ count: number }>> {
  const parsed = bulkCreateProductionEntrySchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { projectId, productId, crewId, workTypeId, date, items, notes } = parsed.data;

  try {
    const batch = db.batch();
    for (const item of items) {
      const docRef = db.collection(COLLECTION).doc();
      batch.set(docRef, {
        id: docRef.id,
        projectId,
        productId,
        variableId: item.variableId,
        crewId,
        workTypeId,
        date,
        quantity: item.quantity,
        notes: notes ?? "",
        createdBy: userId,
        createdAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
    return { data: { count: items.length }, error: null };
  } catch (err) {
    console.error("bulkCreateProductionEntries error:", err);
    return { data: null, error: "Error al registrar producción masiva" };
  }
}

export async function getProductionEntries(data: unknown): Promise<FunctionResponse<any[]>> {
  const parsed = getProductionEntriesSchema.safeParse(data ?? {});
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { projectId, crewId, startDate, endDate } = parsed.data;

  try {
    let query: FirebaseFirestore.Query = db.collection(COLLECTION);

    if (projectId) query = query.where("projectId", "==", projectId);
    if (crewId) query = query.where("crewId", "==", crewId);
    if (startDate) query = query.where("date", ">=", startDate);
    if (endDate) query = query.where("date", "<=", endDate);

    query = query.orderBy("date", "desc").limit(500);

    const snapshot = await query.get();
    const entries = snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
    return { data: entries, error: null };
  } catch (err) {
    console.error("getProductionEntries error:", err);
    return { data: null, error: "Error al obtener registros de producción" };
  }
}
