import { onCall, HttpsError } from "firebase-functions/v2/https";
import {
  createProduct,
  getProductsByProject,
  updateProduct,
  createVariable,
  getVariablesByProduct,
  updateVariable,
  deleteVariable,
} from "./handlers.ts";

// ─── Products ───────────────────────────────────────────────

export const createProductFn = onCall(
  { region: "us-central1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Debes iniciar sesión");
    }
    return createProduct(request.data, request.auth.uid);
  },
);

export const getProductsByProjectFn = onCall(
  { region: "us-central1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Debes iniciar sesión");
    }
    return getProductsByProject(request.data);
  },
);

export const updateProductFn = onCall(
  { region: "us-central1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Debes iniciar sesión");
    }
    return updateProduct(request.data, request.auth.uid);
  },
);

// ─── Variables ──────────────────────────────────────────────

export const createVariableFn = onCall(
  { region: "us-central1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Debes iniciar sesión");
    }
    return createVariable(request.data, request.auth.uid);
  },
);

export const getVariablesByProductFn = onCall(
  { region: "us-central1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Debes iniciar sesión");
    }
    return getVariablesByProduct(request.data);
  },
);

export const updateVariableFn = onCall(
  { region: "us-central1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Debes iniciar sesión");
    }
    return updateVariable(request.data, request.auth.uid);
  },
);

export const deleteVariableFn = onCall(
  { region: "us-central1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Debes iniciar sesión");
    }
    return deleteVariable(request.data, request.auth.uid);
  },
);
