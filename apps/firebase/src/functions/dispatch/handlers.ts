import type { DispatchEntry, FunctionResponse } from "@premade/types";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../../lib/firebase.ts";
import { stripUndefined } from "../../lib/utils.ts";
import {
  bulkCreateDispatchSchema,
  createDispatchEntrySchema,
  deleteDispatchEntrySchema,
  getDispatchEntriesSchema,
  updateDispatchEntrySchema,
} from "./schemas.ts";

const COLLECTION = "dispatchEntries";
const MAX_BATCH_SIZE = 400;

/** Check that dispatching `qty` more of a variable won't exceed production totals */
async function checkStock(
  projectId: string,
  variableId: string,
  additionalQty: number
): Promise<string | null> {
  const [prodSnap, dispSnap] = await Promise.all([
    db
      .collection("productionEntries")
      .where("projectId", "==", projectId)
      .where("variableId", "==", variableId)
      .get(),
    db
      .collection(COLLECTION)
      .where("projectId", "==", projectId)
      .where("variableId", "==", variableId)
      .get(),
  ]);

  let totalProduced = 0;
  for (const doc of prodSnap.docs) totalProduced += doc.data().quantity ?? 0;

  let totalDispatched = 0;
  for (const doc of dispSnap.docs) totalDispatched += doc.data().quantity ?? 0;

  const available = totalProduced - totalDispatched;
  if (additionalQty > available) {
    return `Stock insuficiente: disponible ${available}, solicitado ${additionalQty}`;
  }
  return null;
}

export async function createDispatchEntry(
  data: unknown,
  userId: string
): Promise<FunctionResponse<DispatchEntry>> {
  const parsed = createDispatchEntrySchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  try {
    // FK validation
    const [projectDoc, variableSnap] = await Promise.all([
      db.collection("projects").doc(parsed.data.projectId).get(),
      db
        .collection("projects")
        .doc(parsed.data.projectId)
        .collection("products")
        .doc(parsed.data.productId)
        .collection("variables")
        .doc(parsed.data.variableId)
        .get(),
    ]);
    if (!projectDoc.exists) return { data: null, error: "Proyecto no encontrado" };
    if (!variableSnap.exists) return { data: null, error: "Variable no encontrada" };

    // Stock validation — only for components (materials have no production stock)
    const variableData = variableSnap.data();
    if ((variableData?.kind ?? "component") !== "material") {
      const stockErr = await checkStock(
        parsed.data.projectId,
        parsed.data.variableId,
        parsed.data.quantity
      );
      if (stockErr) return { data: null, error: stockErr };
    }

    const docRef = db.collection(COLLECTION).doc();
    const entry = {
      id: docRef.id,
      ...stripUndefined(parsed.data),
      invoiced: parsed.data.invoiced ?? false,
      createdBy: userId,
      createdAt: FieldValue.serverTimestamp(),
    };
    await docRef.set(entry);
    return { data: { ...entry, createdAt: new Date() } as unknown as DispatchEntry, error: null };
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

  const {
    projectId,
    productId,
    date,
    mode,
    houses,
    items,
    destination,
    guideNumber,
    invoiced,
    notes,
  } = parsed.data;

  try {
    // FK validation: project must exist
    const projectDoc = await db.collection("projects").doc(projectId).get();
    if (!projectDoc.exists) return { data: null, error: "Proyecto no encontrado" };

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

      // Stock validation for each variable (parallel for speed) — skip materials
      const stockItems = varsSnap.docs
        .filter((d) => (d.data().kind ?? "component") !== "material")
        .map((d) => ({ id: d.id, qty: (d.data().requiredPerUnit ?? 0) * houses }))
        .filter((s) => s.qty > 0);
      const stockResults = await Promise.all(
        stockItems.map((s) => checkStock(projectId, s.id, s.qty))
      );
      const firstErr = stockResults.find((r) => r !== null);
      if (firstErr) return { data: null, error: firstErr };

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
          guideNumber: guideNumber ?? "",
          invoiced: invoiced ?? false,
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

    if (items.length > MAX_BATCH_SIZE) {
      return {
        data: null,
        error: `Máximo ${MAX_BATCH_SIZE} items por lote (recibidos: ${items.length})`,
      };
    }

    // Fetch variables to know which are materials — no stock check for materials
    const varsForKindSnap = await db
      .collection(`projects/${projectId}/products/${productId}/variables`)
      .get();
    const materialIds = new Set(
      varsForKindSnap.docs
        .filter((d) => d.data().kind === "material")
        .map((d) => d.id)
    );

    // Stock validation for each item (parallel for speed) — skip materials
    const itemStockResults = await Promise.all(
      items
        .filter((item) => !materialIds.has(item.variableId))
        .map((item) => checkStock(projectId, item.variableId, item.quantity))
    );
    const firstItemErr = itemStockResults.find((r) => r !== null);
    if (firstItemErr) return { data: null, error: firstItemErr };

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
        guideNumber: guideNumber ?? "",
        invoiced: invoiced ?? false,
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

export async function getDispatchEntries(
  data: unknown
): Promise<FunctionResponse<DispatchEntry[]>> {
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

    query = query.orderBy("date", "desc").limit(2000);

    const snapshot = await query.get();
    const entries = snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
    return { data: entries as unknown as DispatchEntry[], error: null };
  } catch (err) {
    console.error("getDispatchEntries error:", err);
    return { data: null, error: "Error al obtener despachos" };
  }
}

export async function updateDispatchEntry(data: unknown): Promise<FunctionResponse<DispatchEntry>> {
  const parsed = updateDispatchEntrySchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { entryId, ...updates } = parsed.data;

  try {
    const docRef = db.collection(COLLECTION).doc(entryId);
    const doc = await docRef.get();
    if (!doc.exists) {
      return { data: null, error: "Registro no encontrado" };
    }

    // If quantity changed, validate stock
    if (updates.quantity != null) {
      const current = doc.data();
      const diff = updates.quantity - (current?.quantity ?? 0);
      if (diff > 0) {
        const stockErr = await checkStock(current?.projectId, current?.variableId, diff);
        if (stockErr) return { data: null, error: stockErr };
      }
    }

    await docRef.update({ ...stripUndefined(updates), updatedAt: FieldValue.serverTimestamp() });
    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id } as unknown as DispatchEntry, error: null };
  } catch (err) {
    console.error("updateDispatchEntry error:", err);
    return { data: null, error: "Error al actualizar despacho" };
  }
}

export async function deleteDispatchEntry(
  data: unknown
): Promise<FunctionResponse<{ id: string }>> {
  const parsed = deleteDispatchEntrySchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  try {
    const docRef = db.collection(COLLECTION).doc(parsed.data.entryId);
    const doc = await docRef.get();
    if (!doc.exists) {
      return { data: null, error: "Despacho no encontrado" };
    }

    // Block deletion of invoiced dispatch entries
    const entry = doc.data()!;
    if (entry.invoiced) {
      return {
        data: null,
        error: "No se puede eliminar un despacho facturado. Elimina la factura primero.",
      };
    }

    await docRef.delete();
    return { data: { id: parsed.data.entryId }, error: null };
  } catch (err) {
    console.error("deleteDispatchEntry error:", err);
    return { data: null, error: "Error al eliminar despacho" };
  }
}
