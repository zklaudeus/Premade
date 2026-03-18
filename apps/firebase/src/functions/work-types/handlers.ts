import type { FunctionResponse, WorkType } from "@premade/types";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../../lib/firebase.ts";
import { stripUndefined } from "../../lib/utils.ts";
import { createWorkTypeSchema, deleteWorkTypeSchema, updateWorkTypeSchema } from "./schemas.ts";

const COLLECTION = "workTypes";

export async function createWorkType(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<WorkType>> {
  const parsed = createWorkTypeSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  try {
    const docRef = db.collection(COLLECTION).doc();
    const workType = {
      id: docRef.id,
      ...parsed.data,
      status: "active" as const,
      createdAt: FieldValue.serverTimestamp(),
    };
    await docRef.set(workType);
    return { data: { ...workType, createdAt: new Date() } as unknown as WorkType, error: null };
  } catch (err) {
    console.error("createWorkType error:", err);
    return { data: null, error: "Error al crear tipo de trabajo" };
  }
}

export async function getWorkTypes(): Promise<FunctionResponse<WorkType[]>> {
  try {
    const snapshot = await db.collection(COLLECTION).orderBy("createdAt", "desc").get();
    const workTypes = snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
    return { data: workTypes as unknown as WorkType[], error: null };
  } catch (err) {
    console.error("getWorkTypes error:", err);
    return { data: null, error: "Error al obtener tipos de trabajo" };
  }
}

export async function updateWorkType(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<WorkType>> {
  const parsed = updateWorkTypeSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { id, ...updates } = parsed.data;

  try {
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Tipo de trabajo no encontrado" };

    await docRef.update({ ...stripUndefined(updates), updatedAt: FieldValue.serverTimestamp() });
    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id } as unknown as WorkType, error: null };
  } catch (err) {
    console.error("updateWorkType error:", err);
    return { data: null, error: "Error al actualizar tipo de trabajo" };
  }
}

export async function deleteWorkType(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<{ success: boolean }>> {
  const parsed = deleteWorkTypeSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  try {
    const docRef = db.collection(COLLECTION).doc(parsed.data.id);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Tipo de trabajo no encontrado" };

    // Check for production entries referencing this work type
    const prodSnap = await db
      .collection("productionEntries")
      .where("workTypeId", "==", parsed.data.id)
      .limit(1)
      .get();
    if (!prodSnap.empty) {
      return {
        data: null,
        error: "No se puede eliminar: hay registros de producción con este tipo de trabajo",
      };
    }

    // Check for variables that reference this work type in their workTypeIds
    const allProjects = await db.collection("projects").get();
    for (const projectDoc of allProjects.docs) {
      const productsSnap = await projectDoc.ref.collection("products").get();
      for (const productDoc of productsSnap.docs) {
        const varsSnap = await productDoc.ref
          .collection("variables")
          .where("workTypeIds", "array-contains", parsed.data.id)
          .limit(1)
          .get();
        if (!varsSnap.empty) {
          return {
            data: null,
            error:
              "No se puede eliminar: hay componentes que usan este tipo de trabajo. Quita la referencia primero.",
          };
        }
      }
    }

    await docRef.delete();
    return { data: { success: true }, error: null };
  } catch (err) {
    console.error("deleteWorkType error:", err);
    return { data: null, error: "Error al eliminar tipo de trabajo" };
  }
}
