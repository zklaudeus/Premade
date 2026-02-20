import { FieldValue } from "firebase-admin/firestore";
import type { FunctionResponse } from "@premade/types";
import { db } from "../../lib/firebase.ts";
import {
  createProductSchema,
  updateProductSchema,
  createVariableSchema,
  updateVariableSchema,
  deleteVariableSchema,
} from "./schemas.ts";

function productsCollection(projectId: string) {
  return db.collection("projects").doc(projectId).collection("products");
}

function variablesCollection(projectId: string, productId: string) {
  return db
    .collection("projects")
    .doc(projectId)
    .collection("products")
    .doc(productId)
    .collection("variables");
}

// ─── Products ───────────────────────────────────────────────

export async function createProduct(
  data: unknown,
  _userId: string,
): Promise<FunctionResponse<any>> {
  const parsed = createProductSchema.safeParse(data);
  if (!parsed.success) {
    return {
      data: null,
      error: parsed.error.errors[0]?.message ?? "Datos inválidos",
    };
  }

  const { projectId, ...rest } = parsed.data;

  try {
    const docRef = productsCollection(projectId).doc();
    const product = {
      id: docRef.id,
      ...rest,
      status: "active" as const,
      createdAt: FieldValue.serverTimestamp(),
    };

    await docRef.set(product);
    return {
      data: { ...product, createdAt: new Date() },
      error: null,
    };
  } catch (err) {
    console.error("createProduct error:", err);
    return { data: null, error: "Error al crear el producto" };
  }
}

export async function getProductsByProject(
  data: unknown,
): Promise<FunctionResponse<any[]>> {
  const projectId =
    typeof data === "object" && data !== null && "projectId" in data
      ? (data as { projectId: string }).projectId
      : null;

  if (!projectId) {
    return { data: null, error: "projectId es requerido" };
  }

  try {
    const snapshot = await productsCollection(projectId)
      .orderBy("createdAt", "desc")
      .get();

    const products = snapshot.docs.map((doc) => ({
      ...doc.data(),
      id: doc.id,
    }));

    return { data: products, error: null };
  } catch (err) {
    console.error("getProductsByProject error:", err);
    return { data: null, error: "Error al obtener productos" };
  }
}

export async function updateProduct(
  data: unknown,
  _userId: string,
): Promise<FunctionResponse<any>> {
  const parsed = updateProductSchema.safeParse(data);
  if (!parsed.success) {
    return {
      data: null,
      error: parsed.error.errors[0]?.message ?? "Datos inválidos",
    };
  }

  const { projectId, productId, ...updates } = parsed.data;

  try {
    const docRef = productsCollection(projectId).doc(productId);
    const doc = await docRef.get();

    if (!doc.exists) {
      return { data: null, error: "Producto no encontrado" };
    }

    await docRef.update(updates);
    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id }, error: null };
  } catch (err) {
    console.error("updateProduct error:", err);
    return { data: null, error: "Error al actualizar el producto" };
  }
}

// ─── Variables ──────────────────────────────────────────────

export async function createVariable(
  data: unknown,
  _userId: string,
): Promise<FunctionResponse<any>> {
  const parsed = createVariableSchema.safeParse(data);
  if (!parsed.success) {
    return {
      data: null,
      error: parsed.error.errors[0]?.message ?? "Datos inválidos",
    };
  }

  const { projectId, productId, ...rest } = parsed.data;

  try {
    const docRef = variablesCollection(projectId, productId).doc();
    const variable = {
      id: docRef.id,
      ...rest,
      createdAt: FieldValue.serverTimestamp(),
    };

    await docRef.set(variable);
    return {
      data: { ...variable, createdAt: new Date() },
      error: null,
    };
  } catch (err) {
    console.error("createVariable error:", err);
    return { data: null, error: "Error al crear la variable" };
  }
}

export async function getVariablesByProduct(
  data: unknown,
): Promise<FunctionResponse<any[]>> {
  const obj = typeof data === "object" && data !== null ? (data as Record<string, string>) : {};
  const { projectId, productId } = obj;

  if (!projectId || !productId) {
    return { data: null, error: "projectId y productId son requeridos" };
  }

  try {
    const snapshot = await variablesCollection(projectId, productId)
      .orderBy("createdAt", "desc")
      .get();

    const variables = snapshot.docs.map((doc) => ({
      ...doc.data(),
      id: doc.id,
    }));

    return { data: variables, error: null };
  } catch (err) {
    console.error("getVariablesByProduct error:", err);
    return { data: null, error: "Error al obtener variables" };
  }
}

export async function updateVariable(
  data: unknown,
  _userId: string,
): Promise<FunctionResponse<any>> {
  const parsed = updateVariableSchema.safeParse(data);
  if (!parsed.success) {
    return {
      data: null,
      error: parsed.error.errors[0]?.message ?? "Datos inválidos",
    };
  }

  const { projectId, productId, variableId, ...updates } = parsed.data;

  try {
    const docRef = variablesCollection(projectId, productId).doc(variableId);
    const doc = await docRef.get();

    if (!doc.exists) {
      return { data: null, error: "Variable no encontrada" };
    }

    await docRef.update(updates);
    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id }, error: null };
  } catch (err) {
    console.error("updateVariable error:", err);
    return { data: null, error: "Error al actualizar la variable" };
  }
}

export async function deleteVariable(
  data: unknown,
  _userId: string,
): Promise<FunctionResponse<{ success: boolean }>> {
  const parsed = deleteVariableSchema.safeParse(data);
  if (!parsed.success) {
    return {
      data: null,
      error: parsed.error.errors[0]?.message ?? "Datos inválidos",
    };
  }

  const { projectId, productId, variableId } = parsed.data;

  try {
    const docRef = variablesCollection(projectId, productId).doc(variableId);
    const doc = await docRef.get();

    if (!doc.exists) {
      return { data: null, error: "Variable no encontrada" };
    }

    await docRef.delete();
    return { data: { success: true }, error: null };
  } catch (err) {
    console.error("deleteVariable error:", err);
    return { data: null, error: "Error al eliminar la variable" };
  }
}
