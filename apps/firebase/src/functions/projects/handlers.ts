import type { FunctionResponse, Project } from "@premade/types";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../../lib/firebase.ts";
import { stripUndefined } from "../../lib/utils.ts";
import { createProjectSchema, deleteProjectSchema, updateProjectSchema } from "./schemas.ts";

const COLLECTION = "projects";

export async function createProject(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<Project>> {
  const parsed = createProjectSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  try {
    // Code uniqueness check
    if (parsed.data.code) {
      const existing = await db
        .collection(COLLECTION)
        .where("code", "==", parsed.data.code)
        .limit(1)
        .get();
      if (!existing.empty) {
        return { data: null, error: `Ya existe un proyecto con código "${parsed.data.code}"` };
      }
    }

    const docRef = db.collection(COLLECTION).doc();
    const project = {
      id: docRef.id,
      ...parsed.data,
      status: "active" as const,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    await docRef.set(project);
    return {
      data: { ...project, createdAt: new Date(), updatedAt: new Date() } as unknown as Project,
      error: null,
    };
  } catch (err) {
    console.error("createProject error:", err);
    return { data: null, error: "Error al crear el proyecto" };
  }
}

export async function getProjects(): Promise<FunctionResponse<Project[]>> {
  try {
    const snapshot = await db.collection(COLLECTION).orderBy("createdAt", "desc").get();

    const projects = snapshot.docs.map((doc) => ({
      ...doc.data(),
      id: doc.id,
    }));

    return { data: projects as unknown as Project[], error: null };
  } catch (err) {
    console.error("getProjects error:", err);
    return { data: null, error: "Error al obtener proyectos" };
  }
}

export async function updateProject(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<Project>> {
  const parsed = updateProjectSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { id, ...updates } = parsed.data;

  try {
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return { data: null, error: "Proyecto no encontrado" };
    }

    // Code uniqueness check on update
    if (updates.code) {
      const existing = await db
        .collection(COLLECTION)
        .where("code", "==", updates.code)
        .limit(1)
        .get();
      if (!existing.empty && existing.docs[0]?.id !== id) {
        return { data: null, error: `Ya existe un proyecto con código "${updates.code}"` };
      }
    }

    await docRef.update({
      ...stripUndefined(updates),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id } as unknown as Project, error: null };
  } catch (err) {
    console.error("updateProject error:", err);
    return { data: null, error: "Error al actualizar el proyecto" };
  }
}

export async function deleteProject(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<{ success: boolean }>> {
  const parsed = deleteProjectSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { id } = parsed.data;

  try {
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Proyecto no encontrado" };

    // Helper to batch-delete docs in chunks of 400
    async function batchDeleteCollection(collectionName: string, field: string, value: string) {
      const snap = await db.collection(collectionName).where(field, "==", value).get();
      const chunks: FirebaseFirestore.DocumentReference[][] = [];
      let current: FirebaseFirestore.DocumentReference[] = [];
      for (const d of snap.docs) {
        current.push(d.ref);
        if (current.length >= 400) {
          chunks.push(current);
          current = [];
        }
      }
      if (current.length > 0) chunks.push(current);
      for (const chunk of chunks) {
        const b = db.batch();
        for (const ref of chunk) b.delete(ref);
        await b.commit();
      }
    }

    // Cascade delete related entries
    await Promise.all([
      batchDeleteCollection("productionEntries", "projectId", id),
      batchDeleteCollection("dispatchEntries", "projectId", id),
      batchDeleteCollection("billingEntries", "projectId", id),
      batchDeleteCollection("invoices", "projectId", id),
    ]);

    // Delete subcollections: products → variables (chunked to avoid >500 ops)
    const productsSnap = await docRef.collection("products").get();
    const subRefs: FirebaseFirestore.DocumentReference[] = [];
    for (const productDoc of productsSnap.docs) {
      const varsSnap = await productDoc.ref.collection("variables").get();
      for (const varDoc of varsSnap.docs) {
        subRefs.push(varDoc.ref);
      }
      subRefs.push(productDoc.ref);
    }
    subRefs.push(docRef);

    // Chunked batch delete
    for (let i = 0; i < subRefs.length; i += 400) {
      const chunk = subRefs.slice(i, i + 400);
      const b = db.batch();
      for (const ref of chunk) b.delete(ref);
      await b.commit();
    }

    return { data: { success: true }, error: null };
  } catch (err) {
    console.error("deleteProject error:", err);
    return { data: null, error: "Error al eliminar el proyecto" };
  }
}
