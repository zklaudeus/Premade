import type { FunctionResponse, Worker } from "@premade/types";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../../lib/firebase.ts";
import { stripUndefined } from "../../lib/utils.ts";
import { createWorkerSchema, deleteWorkerSchema, updateWorkerSchema } from "./schemas.ts";

const COLLECTION = "workers";

export async function createWorker(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<Worker>> {
  const parsed = createWorkerSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  try {
    const docRef = db.collection(COLLECTION).doc();
    const { rut, ...rest } = parsed.data;
    const worker: Record<string, unknown> = {
      id: docRef.id,
      ...rest,
      status: "active" as const,
      createdAt: FieldValue.serverTimestamp(),
    };
    if (rut) worker.rut = rut;
    await docRef.set(worker);
    return { data: { ...worker, createdAt: new Date() } as unknown as Worker, error: null };
  } catch (err) {
    console.error("createWorker error:", err);
    return { data: null, error: "Error al crear trabajador" };
  }
}

export async function getWorkers(): Promise<FunctionResponse<Worker[]>> {
  try {
    const snapshot = await db.collection(COLLECTION).orderBy("createdAt", "desc").get();
    const workers = snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }));
    return { data: workers as unknown as Worker[], error: null };
  } catch (err) {
    console.error("getWorkers error:", err);
    return { data: null, error: "Error al obtener trabajadores" };
  }
}

export async function updateWorker(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<Worker>> {
  const parsed = updateWorkerSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { id, ...updates } = parsed.data;

  try {
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Trabajador no encontrado" };

    await docRef.update({ ...stripUndefined(updates), updatedAt: FieldValue.serverTimestamp() });
    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id } as unknown as Worker, error: null };
  } catch (err) {
    console.error("updateWorker error:", err);
    return { data: null, error: "Error al actualizar trabajador" };
  }
}

export async function deleteWorker(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<{ success: boolean }>> {
  const parsed = deleteWorkerSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  try {
    const workerId = parsed.data.id;

    // Check if worker is active member in any crew
    const crewsSnap = await db.collection("crews").get();
    for (const crewDoc of crewsSnap.docs) {
      const members = crewDoc.data().members ?? [];
      const activeMember = members.find(
        (m: { workerId: string; endDate?: string }) => m.workerId === workerId && !m.endDate
      );
      if (activeMember) {
        return {
          data: null,
          error: `No se puede eliminar: está activo en la cuadrilla "${crewDoc.data().name}". Quítalo primero.`,
        };
      }
    }

    const docRef = db.collection(COLLECTION).doc(workerId);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Trabajador no encontrado" };

    await docRef.delete();
    return { data: { success: true }, error: null };
  } catch (err) {
    console.error("deleteWorker error:", err);
    return { data: null, error: "Error al eliminar trabajador" };
  }
}
