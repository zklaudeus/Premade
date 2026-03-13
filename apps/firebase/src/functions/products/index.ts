import { HttpsError, onCall } from "firebase-functions/v2/https";
import {
  createProduct,
  createVariable,
  deleteProduct,
  deleteVariable,
  getProductsByProject,
  getVariablesByProduct,
  updateProduct,
  updateVariable,
} from "./handlers.ts";

const callOpts = { region: "us-central1" as const, cors: true, invoker: "public" as const };

// ─── Products ───────────────────────────────────────────────

export const createProductFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  return createProduct(request.data, request.auth.uid);
});

export const getProductsByProjectFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  return getProductsByProject(request.data);
});

export const updateProductFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  return updateProduct(request.data, request.auth.uid);
});

// ─── Variables ──────────────────────────────────────────────

export const createVariableFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  return createVariable(request.data, request.auth.uid);
});

export const getVariablesByProductFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  return getVariablesByProduct(request.data);
});

export const updateVariableFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  return updateVariable(request.data, request.auth.uid);
});

export const deleteVariableFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  return deleteVariable(request.data, request.auth.uid);
});

export const deleteProductFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  return deleteProduct(request.data, request.auth.uid);
});
