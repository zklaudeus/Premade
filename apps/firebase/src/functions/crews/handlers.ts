import { FieldValue } from "firebase-admin/firestore";
import type { FunctionResponse } from "@premade/types";
import { db } from "../../lib/firebase.ts";
import { createCrewSchema, updateCrewSchema, deleteCrewSchema } from "./schemas.ts";

const COLLECTION = "crews";

export async function createCrew(
  data: unknown,
  _userId: string,
): Promise<FunctionResponse<any>> {
  const parsed = createCrewSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
  }

  try {
    const docRef = db.collection(COLLECTION).doc();
    const crew = {
      id: docRef.id,
      ...parsed.data,
      status: "active" as const,
      createdAt: FieldValue.serverTimestamp(),
    };
    await docRef.set(crew);
    return { data: { ...crew, createdAt: new Date() }, error: null };
  } catch (err) {
    console.error("createCrew error:", err);
    return { data: null, error: "Error al crear la cuadrilla" };
  }
}

export async function getCrews(): Promise<FunctionResponse<any[]>> {
  try {
    const snapshot = await db.collection(COLLECTION).orderBy("createdAt", "desc").get();
    const crews = snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
    return { data: crews, error: null };
  } catch (err) {
    console.error("getCrews error:", err);
    return { data: null, error: "Error al obtener cuadrillas" };
  }
}

export async function updateCrew(
  data: unknown,
  _userId: string,
): Promise<FunctionResponse<any>> {
  const parsed = updateCrewSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
  }

  const { id, ...updates } = parsed.data;

  try {
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Cuadrilla no encontrada" };

    await docRef.update(updates);
    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id }, error: null };
  } catch (err) {
    console.error("updateCrew error:", err);
    return { data: null, error: "Error al actualizar la cuadrilla" };
  }
}

export async function deleteCrew(
  data: unknown,
  _userId: string,
): Promise<FunctionResponse<{ success: boolean }>> {
  const parsed = deleteCrewSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
  }

  try {
    const docRef = db.collection(COLLECTION).doc(parsed.data.id);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Cuadrilla no encontrada" };

    await docRef.delete();
    return { data: { success: true }, error: null };
  } catch (err) {
    console.error("deleteCrew error:", err);
    return { data: null, error: "Error al eliminar la cuadrilla" };
  }
}
