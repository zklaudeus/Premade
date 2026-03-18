import type { Crew, FunctionResponse } from "@premade/types";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../../lib/firebase.ts";
import { createCrewSchema, deleteCrewSchema, updateCrewSchema } from "./schemas.ts";

const COLLECTION = "crews";

export async function createCrew(data: unknown, _userId: string): Promise<FunctionResponse<Crew>> {
  const parsed = createCrewSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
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
    return { data: { ...crew, createdAt: new Date() } as unknown as Crew, error: null };
  } catch (err) {
    console.error("createCrew error:", err);
    return { data: null, error: "Error al crear la cuadrilla" };
  }
}

export async function getCrews(): Promise<FunctionResponse<Crew[]>> {
  try {
    const snapshot = await db.collection(COLLECTION).orderBy("createdAt", "desc").get();
    const crews = snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
    return { data: crews as unknown as Crew[], error: null };
  } catch (err) {
    console.error("getCrews error:", err);
    return { data: null, error: "Error al obtener cuadrillas" };
  }
}

export async function updateCrew(data: unknown, _userId: string): Promise<FunctionResponse<Crew>> {
  const parsed = updateCrewSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { id, ...updates } = parsed.data;

  try {
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Cuadrilla no encontrada" };

    await docRef.update({ ...updates, updatedAt: FieldValue.serverTimestamp() });
    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id } as unknown as Crew, error: null };
  } catch (err) {
    console.error("updateCrew error:", err);
    return { data: null, error: "Error al actualizar la cuadrilla" };
  }
}

export async function deleteCrew(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<{ success: boolean }>> {
  const parsed = deleteCrewSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  try {
    const docRef = db.collection(COLLECTION).doc(parsed.data.id);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Cuadrilla no encontrada" };

    // Block deletion if crew has production entries (would corrupt stock)
    const prodSnap = await db
      .collection("productionEntries")
      .where("crewId", "==", parsed.data.id)
      .limit(1)
      .get();
    if (!prodSnap.empty) {
      return {
        data: null,
        error:
          "No se puede eliminar: esta cuadrilla tiene registros de producción. Desactívala en su lugar.",
      };
    }

    // Safe to delete: no production entries, clean up unpaid billing only
    const billSnap = await db
      .collection("billingEntries")
      .where("crewId", "==", parsed.data.id)
      .get();
    const unpaidRefs = billSnap.docs
      .filter((d) => d.data().status !== "paid")
      .map((d) => d.ref);
    for (let i = 0; i < unpaidRefs.length; i += 400) {
      const chunk = unpaidRefs.slice(i, i + 400);
      const batch = db.batch();
      for (const ref of chunk) batch.delete(ref);
      await batch.commit();
    }

    await docRef.delete();
    return { data: { success: true }, error: null };
  } catch (err) {
    console.error("deleteCrew error:", err);
    return { data: null, error: "Error al eliminar la cuadrilla" };
  }
}
