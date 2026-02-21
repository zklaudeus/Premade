import type { FunctionResponse } from "@premade/types";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../../lib/firebase.ts";
import { bulkCreateDispatchSchema, createDispatchEntrySchema, getDispatchEntriesSchema } from "./schemas.ts";

const COLLECTION = "dispatchEntries";

export async function createDispatchEntry(
  data: unknown,
  userId: string
): Promise<FunctionResponse<any>> {
  const parsed = createDispatchEntrySchema.safeParse(data);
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
    console.error("createDispatchEntry error:", err);
    return { data: null, error: "Error al registrar despacho" };
  }
}

export async function bulkCreateDispatch(
  data: unknown,
  userId: string
): Promise<FunctionResponse<{ count: number }>> {
  const parsed = bulkCreateDispatchSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { projectId, productId, date, mode, houses, items, destination, notes } = parsed.data;

  try {
    if (mode === "complete") {
      // "Complete house" mode — look up all variables for this product
      // and calculate quantities based on requiredPerUnit × houses
      if (!houses || houses <= 0) {
        return { data: null, error: "Debes indicar la cantidad de casas" };
      }

      // Fetch variables for this product
      const varsSnap = await db
        .collection(`projects/${projectId}/products/${productId}/variables`)
        .get();

      if (varsSnap.empty) {
        return { data: null, error: "Este producto no tiene paneles configurados" };
      }

      const batch = db.batch();
      for (const varDoc of varsSnap.docs) {
        const variable = varDoc.data();
        const qty = (variable.requiredPerUnit ?? 0) * houses;
        if (qty <= 0) continue;
        const docRef = db.collection(COLLECTION).doc();
        batch.set(docRef, {
          id: docRef.id,
          projectId,
          productId,
          variableId: varDoc.id,
          date,
          quantity: qty,
          dispatchMode: "complete",
          housesDispatched: houses,
          destination: destination ?? "",
          notes: notes ?? "",
          createdBy: userId,
          createdAt: FieldValue.serverTimestamp(),
        });
      }
      await batch.commit();
      return { data: { count: varsSnap.size }, error: null };
    }

    // "Panels" mode — individual items provided
    if (!items || items.length === 0) {
      return { data: null, error: "Debes incluir al menos un panel" };
    }

    const batch = db.batch();
    for (const item of items) {
      const docRef = db.collection(COLLECTION).doc();
      batch.set(docRef, {
        id: docRef.id,
        projectId,
        productId,
        variableId: item.variableId,
        date,
        quantity: item.quantity,
        dispatchMode: "panels",
        destination: destination ?? "",
        notes: notes ?? "",
        createdBy: userId,
        createdAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
    return { data: { count: items.length }, error: null };
  } catch (err) {
    console.error("bulkCreateDispatch error:", err);
    return { data: null, error: "Error al registrar despacho masivo" };
  }
}

export async function getDispatchEntries(data: unknown): Promise<FunctionResponse<any[]>> {
  const parsed = getDispatchEntriesSchema.safeParse(data ?? {});
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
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
