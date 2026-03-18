import type { Crew, FunctionResponse } from "@premade/types";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../../lib/firebase.ts";
import { stripUndefined } from "../../lib/utils.ts";
import {
  addCrewMemberSchema,
  createCrewSchema,
  deleteCrewSchema,
  removeCrewMemberSchema,
  updateCrewSchema,
} from "./schemas.ts";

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

    await docRef.update({ ...stripUndefined(updates), updatedAt: FieldValue.serverTimestamp() });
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
    const unpaidRefs = billSnap.docs.filter((d) => d.data().status !== "paid").map((d) => d.ref);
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

// ─── Crew Members ───────────────────────────────────────────

interface MemberDoc {
  workerId: string;
  startDate: string;
  endDate?: string;
}

export async function addCrewMember(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<Crew>> {
  const parsed = addCrewMemberSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { crewId, workerId, startDate } = parsed.data;

  try {
    // Verify worker exists
    const workerDoc = await db.collection("workers").doc(workerId).get();
    if (!workerDoc.exists) return { data: null, error: "Trabajador no encontrado" };

    const crewRef = db.collection(COLLECTION).doc(crewId);
    const crewDoc = await crewRef.get();
    if (!crewDoc.exists) return { data: null, error: "Cuadrilla no encontrada" };

    const members: MemberDoc[] = crewDoc.data()?.members ?? [];

    // Check: worker not already active in this crew
    const alreadyActive = members.some((m) => m.workerId === workerId && !m.endDate);
    if (alreadyActive) {
      return { data: null, error: "Este trabajador ya está en la cuadrilla" };
    }

    members.push({ workerId, startDate });
    await crewRef.update({ members, updatedAt: FieldValue.serverTimestamp() });

    const updated = await crewRef.get();
    return { data: { ...updated.data(), id: updated.id } as unknown as Crew, error: null };
  } catch (err) {
    console.error("addCrewMember error:", err);
    return { data: null, error: "Error al agregar miembro" };
  }
}

export async function removeCrewMember(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<Crew>> {
  const parsed = removeCrewMemberSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { crewId, workerId } = parsed.data;

  try {
    const crewRef = db.collection(COLLECTION).doc(crewId);
    const crewDoc = await crewRef.get();
    if (!crewDoc.exists) return { data: null, error: "Cuadrilla no encontrada" };

    const members: MemberDoc[] = crewDoc.data()?.members ?? [];

    // Find the active membership and set endDate to yesterday
    const today = new Date();
    today.setDate(today.getDate() - 1);
    const yesterday = today.toISOString().split("T")[0];

    let found = false;
    for (const m of members) {
      if (m.workerId === workerId && !m.endDate) {
        m.endDate = yesterday;
        found = true;
        break;
      }
    }

    if (!found) {
      return { data: null, error: "El trabajador no está activo en esta cuadrilla" };
    }

    await crewRef.update({ members, updatedAt: FieldValue.serverTimestamp() });

    const updated = await crewRef.get();
    return { data: { ...updated.data(), id: updated.id } as unknown as Crew, error: null };
  } catch (err) {
    console.error("removeCrewMember error:", err);
    return { data: null, error: "Error al quitar miembro" };
  }
}
