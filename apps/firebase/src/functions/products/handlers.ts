import type { FunctionResponse, Product, Variable } from "@premade/types";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../../lib/firebase.ts";
import { stripUndefined } from "../../lib/utils.ts";
import {
  createProductSchema,
  createVariableSchema,
  deleteProductSchema,
  deleteVariableSchema,
  getProductsByProjectSchema,
  getVariablesByProductSchema,
  updateProductSchema,
  updateVariableSchema,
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
  _userId: string
): Promise<FunctionResponse<Product>> {
  const parsed = createProductSchema.safeParse(data);
  if (!parsed.success) {
    return {
      data: null,
      error: parsed.error.issues[0]?.message ?? "Datos inválidos",
    };
  }

  const { projectId, ...rest } = parsed.data;

  try {
    // FK validation: verify project exists
    const projectDoc = await db.collection("projects").doc(projectId).get();
    if (!projectDoc.exists) {
      return { data: null, error: "Proyecto no encontrado" };
    }

    // Code uniqueness within project
    if (rest.code) {
      const existing = await productsCollection(projectId)
        .where("code", "==", rest.code)
        .limit(1)
        .get();
      if (!existing.empty) {
        return {
          data: null,
          error: `Ya existe un producto con código "${rest.code}" en este proyecto`,
        };
      }
    }

    const docRef = productsCollection(projectId).doc();
    const product = {
      id: docRef.id,
      ...stripUndefined(rest),
      status: "active" as const,
      createdAt: FieldValue.serverTimestamp(),
    };

    await docRef.set(product);
    return {
      data: { ...product, createdAt: new Date() } as unknown as Product,
      error: null,
    };
  } catch (err) {
    console.error("createProduct error:", err);
    return { data: null, error: "Error al crear el producto" };
  }
}

export async function getProductsByProject(data: unknown): Promise<FunctionResponse<Product[]>> {
  const parsed = getProductsByProjectSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { projectId } = parsed.data;

  try {
    const snapshot = await productsCollection(projectId).orderBy("createdAt", "desc").get();

    const products = snapshot.docs.map((doc) => ({
      ...doc.data(),
      id: doc.id,
    }));

    return { data: products as unknown as Product[], error: null };
  } catch (err) {
    console.error("getProductsByProject error:", err);
    return { data: null, error: "Error al obtener productos" };
  }
}

export async function updateProduct(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<Product>> {
  const parsed = updateProductSchema.safeParse(data);
  if (!parsed.success) {
    return {
      data: null,
      error: parsed.error.issues[0]?.message ?? "Datos inválidos",
    };
  }

  const { projectId, productId, ...updates } = parsed.data;

  try {
    const docRef = productsCollection(projectId).doc(productId);
    const doc = await docRef.get();

    if (!doc.exists) {
      return { data: null, error: "Producto no encontrado" };
    }

    // Code uniqueness check on update
    if (updates.code) {
      const existing = await productsCollection(projectId)
        .where("code", "==", updates.code)
        .limit(1)
        .get();
      if (!existing.empty && existing.docs[0]?.id !== productId) {
        return {
          data: null,
          error: `Ya existe un producto con código "${updates.code}" en este proyecto`,
        };
      }
    }

    await docRef.update({ ...stripUndefined(updates), updatedAt: FieldValue.serverTimestamp() });
    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id } as unknown as Product, error: null };
  } catch (err) {
    console.error("updateProduct error:", err);
    return { data: null, error: "Error al actualizar el producto" };
  }
}

// ─── Variables ──────────────────────────────────────────────

export async function createVariable(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<Variable>> {
  const parsed = createVariableSchema.safeParse(data);
  if (!parsed.success) {
    return {
      data: null,
      error: parsed.error.issues[0]?.message ?? "Datos inválidos",
    };
  }

  const { projectId, productId, ...rest } = parsed.data;

  // Strip null values (arrive as null when undefined is JSON-serialized)
  const cleanRest = Object.fromEntries(
    Object.entries(rest).filter(([, v]) => v !== null && v !== undefined)
  );

  try {
    // FK validation: verify product exists under project
    const productDoc = await productsCollection(projectId).doc(productId).get();
    if (!productDoc.exists) {
      return { data: null, error: "Producto no encontrado" };
    }

    // Code uniqueness within this product (tipología)
    if (cleanRest.code) {
      const existing = await variablesCollection(projectId, productId)
        .where("code", "==", cleanRest.code)
        .limit(1)
        .get();
      if (!existing.empty) {
        return {
          data: null,
          error: `Ya existe un componente con código "${cleanRest.code}" en esta tipología`,
        };
      }
    }

    // Validate workTypeIds exist
    if (cleanRest.workTypeIds && (cleanRest.workTypeIds as string[]).length > 0) {
      const wtChecks = await Promise.all(
        (cleanRest.workTypeIds as string[]).map((id: string) =>
          db.collection("workTypes").doc(id).get()
        )
      );
      for (let i = 0; i < wtChecks.length; i++) {
        if (!wtChecks[i]?.exists) {
          return {
            data: null,
            error: `Tipo de trabajo "${(cleanRest.workTypeIds as string[])[i]}" no encontrado`,
          };
        }
      }
    }

    const docRef = variablesCollection(projectId, productId).doc();
    const variable = {
      id: docRef.id,
      ...cleanRest,
      createdAt: FieldValue.serverTimestamp(),
    };

    await docRef.set(variable);
    return {
      data: { ...variable, createdAt: new Date() } as unknown as Variable,
      error: null,
    };
  } catch (err) {
    console.error("createVariable error:", err);
    return { data: null, error: "Error al crear la variable" };
  }
}

export async function getVariablesByProduct(data: unknown): Promise<FunctionResponse<Variable[]>> {
  const parsed = getVariablesByProductSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { projectId, productId } = parsed.data;

  try {
    const snapshot = await variablesCollection(projectId, productId)
      .orderBy("createdAt", "desc")
      .get();

    const variables = snapshot.docs.map((doc) => ({
      ...doc.data(),
      id: doc.id,
    }));

    return { data: variables as unknown as Variable[], error: null };
  } catch (err) {
    console.error("getVariablesByProduct error:", err);
    return { data: null, error: "Error al obtener variables" };
  }
}

export async function updateVariable(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<Variable>> {
  const parsed = updateVariableSchema.safeParse(data);
  if (!parsed.success) {
    return {
      data: null,
      error: parsed.error.issues[0]?.message ?? "Datos inválidos",
    };
  }

  const { projectId, productId, variableId, ...rawUpdates } = parsed.data;

  // Convert null values to FieldValue.delete() so they are actually removed from Firestore,
  // and strip undefined values (not provided)
  const updates: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rawUpdates)) {
    if (value === undefined) continue;
    if (value === null) {
      updates[key] = FieldValue.delete();
    } else {
      updates[key] = value;
    }
  }

  try {
    const docRef = variablesCollection(projectId, productId).doc(variableId);
    const doc = await docRef.get();

    if (!doc.exists) {
      return { data: null, error: "Variable no encontrada" };
    }

    // Code uniqueness check on update
    if (updates.code) {
      const existing = await variablesCollection(projectId, productId)
        .where("code", "==", updates.code)
        .limit(1)
        .get();
      if (!existing.empty && existing.docs[0]?.id !== variableId) {
        return {
          data: null,
          error: `Ya existe un componente con código "${updates.code}" en esta tipología`,
        };
      }
    }

    // Validate workTypeIds if being updated
    if (updates.workTypeIds && (updates.workTypeIds as string[]).length > 0) {
      const wtChecks = await Promise.all(
        (updates.workTypeIds as string[]).map((id: string) =>
          db.collection("workTypes").doc(id).get()
        )
      );
      for (let i = 0; i < wtChecks.length; i++) {
        if (!wtChecks[i]?.exists) {
          return {
            data: null,
            error: `Tipo de trabajo "${(updates.workTypeIds as string[])[i]}" no encontrado`,
          };
        }
      }
    }

    await docRef.update({ ...updates, updatedAt: FieldValue.serverTimestamp() });
    const updated = await docRef.get();
    return { data: { ...updated.data(), id: updated.id } as unknown as Variable, error: null };
  } catch (err) {
    console.error("updateVariable error:", err);
    return { data: null, error: "Error al actualizar la variable" };
  }
}

export async function deleteVariable(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<{ success: boolean }>> {
  const parsed = deleteVariableSchema.safeParse(data);
  if (!parsed.success) {
    return {
      data: null,
      error: parsed.error.issues[0]?.message ?? "Datos inválidos",
    };
  }

  const { projectId, productId, variableId } = parsed.data;

  try {
    const docRef = variablesCollection(projectId, productId).doc(variableId);
    const doc = await docRef.get();

    if (!doc.exists) {
      return { data: null, error: "Variable no encontrada" };
    }

    // Cascade delete: remove production & dispatch entries referencing this variable
    const [prodSnap, dispSnap] = await Promise.all([
      db
        .collection("productionEntries")
        .where("projectId", "==", projectId)
        .where("variableId", "==", variableId)
        .get(),
      db
        .collection("dispatchEntries")
        .where("projectId", "==", projectId)
        .where("variableId", "==", variableId)
        .get(),
    ]);
    const cascadeRefs = [...prodSnap.docs.map((d) => d.ref), ...dispSnap.docs.map((d) => d.ref)];
    for (let i = 0; i < cascadeRefs.length; i += 400) {
      const chunk = cascadeRefs.slice(i, i + 400);
      const batch = db.batch();
      for (const ref of chunk) batch.delete(ref);
      await batch.commit();
    }

    await docRef.delete();
    return { data: { success: true }, error: null };
  } catch (err) {
    console.error("deleteVariable error:", err);
    return { data: null, error: "Error al eliminar la variable" };
  }
}

export async function deleteProduct(
  data: unknown,
  _userId: string
): Promise<FunctionResponse<{ success: boolean }>> {
  const parsed = deleteProductSchema.safeParse(data);
  if (!parsed.success) {
    return { data: null, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { projectId, productId } = parsed.data;

  try {
    const docRef = productsCollection(projectId).doc(productId);
    const doc = await docRef.get();
    if (!doc.exists) return { data: null, error: "Producto no encontrado" };

    // Cascade delete: remove production & dispatch entries referencing this product
    const [prodSnap, dispSnap] = await Promise.all([
      db
        .collection("productionEntries")
        .where("projectId", "==", projectId)
        .where("productId", "==", productId)
        .get(),
      db
        .collection("dispatchEntries")
        .where("projectId", "==", projectId)
        .where("productId", "==", productId)
        .get(),
    ]);

    // Delete subcollection variables + cascade refs in chunked batches
    const varsSnap = await docRef.collection("variables").get();
    const allRefs = [
      ...varsSnap.docs.map((d) => d.ref),
      ...prodSnap.docs.map((d) => d.ref),
      ...dispSnap.docs.map((d) => d.ref),
      docRef,
    ];
    for (let i = 0; i < allRefs.length; i += 400) {
      const chunk = allRefs.slice(i, i + 400);
      const batch = db.batch();
      for (const ref of chunk) batch.delete(ref);
      await batch.commit();
    }

    return { data: { success: true }, error: null };
  } catch (err) {
    console.error("deleteProduct error:", err);
    return { data: null, error: "Error al eliminar el producto" };
  }
}
