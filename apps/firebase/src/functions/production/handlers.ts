import type { FunctionResponse, ProductionEntry } from "@premade/types";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../../lib/firebase.ts";
import { stripUndefined } from "../../lib/utils.ts";
import {
  bulkCreateProductionEntrySchema,
  createProductionEntrySchema,
  deleteProductionEntrySchema,
  getProductionEntriesSchema,
  updateProductionEntrySchema,
} from "./schemas.ts";

const COLLECTION = "productionEntries";
const MAX_BATCH_SIZE = 400;

/** Validate that project, product, variable, crew, and workType exist */
async function validateFKs(
  projectId: string,
  productId: string,
  variableId: string,
  crewId: string,
  workTypeId?: string
): Promise<string | null> {
  const checks: Promise<FirebaseFirestore.DocumentSnapshot>[] = [
    db.collection("projects").doc(projectId).get(),
    db
      .collection("projects")
      .doc(projectId)
      .collection("products")
      .doc(productId)
      .collection("variables")
      .doc(variableId)
      .get(),
    db.collection("crews").doc(crewId).get(),
  ];
  if (workTypeId) {
    checks.push(db.collection("workTypes").doc(workTypeId).get());
  }
  const results = await Promise.all(checks);
  if (!results[0]?.exists) return "Proyecto no encontrado";
  if (!results[1]?.exists) return "Variable no encontrada";
  if (!results[2]?.exists) return "Cuadrilla no encontrada";
  if (workTypeId && !results[3]?.exists) return "Tipo de trabajo no encontrado";
  return null;
}

export async function createProductionEntry(
  data: unknown,
  userId: string
): Promise<FunctionResponse<ProductionEntry>> {
  const parsed = createProductionEntrySchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  try {
    // FK validation (including workTypeId)
    const fkErr = await validateFKs(
      parsed.data.projectId,
      parsed.data.productId,
      parsed.data.variableId,
      parsed.data.crewId,
      parsed.data.workTypeId
    );
    if (fkErr) return { data: null, error: fkErr };

    const docRef = db.collection(COLLECTION).doc();
    const entry = {
      id: docRef.id,
      ...stripUndefined(parsed.data),
      createdBy: userId,
      createdAt: FieldValue.serverTimestamp(),
    };
    await docRef.set(entry);
    return { data: { ...entry, createdAt: new Date() } as unknown as ProductionEntry, error: null };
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

  const { projectId, productId, crewId, date, items, notes } = parsed.data;

  try {
    if (items.length > MAX_BATCH_SIZE) {
      return {
        data: null,
        error: `Máximo ${MAX_BATCH_SIZE} items por lote (recibidos: ${items.length})`,
      };
    }

    // FK validation: check project, crew, each variable, and workTypeIds exist
    const [projectDoc, crewDoc] = await Promise.all([
      db.collection("projects").doc(projectId).get(),
      db.collection("crews").doc(crewId).get(),
    ]);
    if (!projectDoc.exists) return { data: null, error: "Proyecto no encontrado" };
    if (!crewDoc.exists) return { data: null, error: "Cuadrilla no encontrada" };

    // Validate variables exist
    const varChecks = await Promise.all(
      items.map((item) =>
        db
          .collection("projects")
          .doc(projectId)
          .collection("products")
          .doc(productId)
          .collection("variables")
          .doc(item.variableId)
          .get()
      )
    );
    for (let i = 0; i < varChecks.length; i++) {
      const check = varChecks[i];
      const item = items[i];
      if (check && !check.exists) {
        return { data: null, error: `Variable "${item?.variableId}" no encontrada` };
      }
    }

    // Validate workTypeIds exist
    const uniqueWtIds = [...new Set(items.map((it) => it.workTypeId))];
    if (uniqueWtIds.length > 0) {
      const wtChecks = await Promise.all(
        uniqueWtIds.map((wtId) => db.collection("workTypes").doc(wtId).get())
      );
      for (let i = 0; i < wtChecks.length; i++) {
        if (!wtChecks[i]?.exists) {
          return { data: null, error: `Tipo de trabajo "${uniqueWtIds[i]}" no encontrado` };
        }
      }
    }

    const batch = db.batch();
    for (const item of items) {
      const docRef = db.collection(COLLECTION).doc();
      batch.set(docRef, {
        id: docRef.id,
        projectId,
        productId,
        variableId: item.variableId,
        crewId,
        workTypeId: item.workTypeId,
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

export async function getProductionEntries(
  data: unknown
): Promise<FunctionResponse<ProductionEntry[]>> {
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

    query = query.orderBy("date", "desc").limit(2000);

    const snapshot = await query.get();
    const entries = snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
    return { data: entries as unknown as ProductionEntry[], error: null };
  } catch (err) {
    console.error("getProductionEntries error:", err);
    return { data: null, error: "Error al obtener registros de producción" };
  }
}

export async function updateProductionEntry(
  data: unknown
): Promise<FunctionResponse<ProductionEntry>> {
  const parsed = updateProductionEntrySchema.safeParse(data);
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

    // FK validation for updated references
    if (updates.crewId) {
      const crewDoc = await db.collection("crews").doc(updates.crewId).get();
      if (!crewDoc.exists) return { data: null, error: "Cuadrilla no encontrada" };
    }
    if (updates.workTypeId) {
      const wtDoc = await db.collection("workTypes").doc(updates.workTypeId).get();
      if (!wtDoc.exists) return { data: null, error: "Tipo de trabajo no encontrado" };
    }

    // If quantity reduced, check it won't cause negative stock
    if (updates.quantity != null) {
      const current = doc.data();
      const reduction = (current?.quantity ?? 0) - updates.quantity;
      if (reduction > 0) {
        // Check if reducing production by this amount would make stock negative
        const [prodSnap, dispSnap] = await Promise.all([
          db
            .collection(COLLECTION)
            .where("projectId", "==", current?.projectId)
            .where("variableId", "==", current?.variableId)
            .get(),
          db
            .collection("dispatchEntries")
            .where("projectId", "==", current?.projectId)
            .where("variableId", "==", current?.variableId)
            .get(),
        ]);
        let totalProduced = 0;
        for (const d of prodSnap.docs) totalProduced += d.data().quantity ?? 0;
        let totalDispatched = 0;
        for (const d of dispSnap.docs) totalDispatched += d.data().quantity ?? 0;
        const newProduced = totalProduced - reduction;
        if (newProduced < totalDispatched) {
          return {
            data: null,
            error: `No se puede reducir: stock quedaría en ${newProduced - totalDispatched} (despachado: ${totalDispatched})`,
          };
        }
      }
    }

    await docRef.update({ ...stripUndefined(updates), updatedAt: FieldValue.serverTimestamp() });
    const updated = await docRef.get();
    return {
      data: { ...updated.data(), id: updated.id } as unknown as ProductionEntry,
      error: null,
    };
  } catch (err) {
    console.error("updateProductionEntry error:", err);
    return { data: null, error: "Error al actualizar registro" };
  }
}

export async function deleteProductionEntry(
  data: unknown
): Promise<FunctionResponse<{ id: string }>> {
  const parsed = deleteProductionEntrySchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  try {
    const docRef = db.collection(COLLECTION).doc(parsed.data.entryId);
    const doc = await docRef.get();
    if (!doc.exists) {
      return { data: null, error: "Registro de producción no encontrado" };
    }

    // Stock validation: deleting production must not cause negative stock
    const current = doc.data()!;
    const [prodSnap, dispSnap] = await Promise.all([
      db
        .collection(COLLECTION)
        .where("projectId", "==", current.projectId)
        .where("variableId", "==", current.variableId)
        .get(),
      db
        .collection("dispatchEntries")
        .where("projectId", "==", current.projectId)
        .where("variableId", "==", current.variableId)
        .get(),
    ]);
    let totalProduced = 0;
    for (const d of prodSnap.docs) totalProduced += d.data().quantity ?? 0;
    let totalDispatched = 0;
    for (const d of dispSnap.docs) totalDispatched += d.data().quantity ?? 0;
    const newProduced = totalProduced - (current.quantity ?? 0);
    if (newProduced < totalDispatched) {
      return {
        data: null,
        error: `No se puede eliminar: stock quedaría en ${newProduced - totalDispatched} (despachado: ${totalDispatched})`,
      };
    }

    await docRef.delete();
    return { data: { id: parsed.data.entryId }, error: null };
  } catch (err) {
    console.error("deleteProductionEntry error:", err);
    return { data: null, error: "Error al eliminar registro" };
  }
}
