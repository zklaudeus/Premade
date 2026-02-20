import { FieldValue } from "firebase-admin/firestore";
import type { FunctionResponse } from "@premade/types";
import { db } from "../../lib/firebase.ts";
import { createDispatchEntrySchema, getDispatchEntriesSchema } from "./schemas.ts";

const COLLECTION = "dispatchEntries";

export async function createDispatchEntry(
  data: unknown,
  userId: string,
): Promise<FunctionResponse<any>> {
  const parsed = createDispatchEntrySchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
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
    console.error("createDispatchEntry error:", err);
    return { data: null, error: "Error al registrar despacho" };
  }
}

export async function getDispatchEntries(
  data: unknown,
): Promise<FunctionResponse<any[]>> {
  const parsed = getDispatchEntriesSchema.safeParse(data ?? {});
  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
  }

  const { projectId, startDate, endDate } = parsed.data;

  try {
    let query: FirebaseFirestore.Query = db.collection(COLLECTION);

    if (projectId) query = query.where("projectId", "==", projectId);
    if (startDate) query = query.where("date", ">=", startDate);
    if (endDate) query = query.where("date", "<=", endDate);

    query = query.orderBy("date", "desc").limit(500);

    const snapshot = await query.get();
    const entries = snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
    return { data: entries, error: null };
  } catch (err) {
    console.error("getDispatchEntries error:", err);
    return { data: null, error: "Error al obtener despachos" };
  }
}
