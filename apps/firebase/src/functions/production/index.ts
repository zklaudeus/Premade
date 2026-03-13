import { HttpsError, onCall } from "firebase-functions/v2/https";
import {
  bulkCreateProductionEntries,
  createProductionEntry,
  deleteProductionEntry,
  getProductionEntries,
  updateProductionEntry,
} from "./handlers.ts";

const callOpts = { region: "us-central1" as const, cors: true, invoker: "public" as const };

export const createProductionEntryFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return createProductionEntry(request.data, request.auth.uid);
});

export const bulkCreateProductionEntriesFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return bulkCreateProductionEntries(request.data, request.auth.uid);
});

export const getProductionEntriesFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return getProductionEntries(request.data);
});

export const updateProductionEntryFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return updateProductionEntry(request.data);
});

export const deleteProductionEntryFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return deleteProductionEntry(request.data);
});
