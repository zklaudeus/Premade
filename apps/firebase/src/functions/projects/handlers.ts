import { FieldValue } from "firebase-admin/firestore";
import type { FunctionResponse } from "@premade/types";
import { db } from "../../lib/firebase.ts";
import { createProjectSchema, updateProjectSchema } from "./schemas.ts";

const COLLECTION = "projects";

export async function createProject(
  data: unknown,
  userId: string
): Promise<FunctionResponse<any>> {
  const parsed = createProjectSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
  }

  try {
    const docRef = db.collection(COLLECTION).doc();
    const project = {
      id: docRef.id,
      ...parsed.data,
      status: "active" as const,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    await docRef.set(project);
    return { data: { ...project, createdAt: new Date(), updatedAt: new Date() }, error: null };
  } catch (err) {
    console.error("createProject error:", err);
    return { data: null, error: "Error al crear el proyecto" };
  }
}

export async function getProjects(): Promise<FunctionResponse<any[]>> {
  try {
    const snapshot = await db
      .collection(COLLECTION)
      .orderBy("createdAt", "desc")
      .get();

    const projects = snapshot.docs.map((doc) => ({
      ...doc.data(),
      id: doc.id,
    }));

    return { data: projects, error: null };
  } catch (err) {
    console.error("getProjects error:", err);
    return { data: null, error: "Error al obtener proyectos" };
  }
}

export async function updateProject(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<any>> {
  const parsed = updateProjectSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.errors[0]?.message ?? "Datos inválidos" };
  }

  const { id, ...updates } = parsed.data;

  try {
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return { data: null, error: "Proyecto no encontrado" };
    }

    await docRef.update({
      ...updates,
      updatedAt: FieldValue.serverTimestamp(),
    });

    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id }, error: null };
  } catch (err) {
    console.error("updateProject error:", err);
    return { data: null, error: "Error al actualizar el proyecto" };
  }
}
