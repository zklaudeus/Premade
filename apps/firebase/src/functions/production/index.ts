import { HttpsError, onCall } from "firebase-functions/v2/https";
import {
  bulkCreateProductionEntries,
  createProductionEntry,
  getProductionEntries,
} from "./handlers.ts";

export const createProductionEntryFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return createProductionEntry(request.data, request.auth.uid);
});

export const bulkCreateProductionEntriesFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return bulkCreateProductionEntries(request.data, request.auth.uid);
});

export const getProductionEntriesFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return getProductionEntries(request.data);
});
