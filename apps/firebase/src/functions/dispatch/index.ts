import { HttpsError, onCall } from "firebase-functions/v2/https";
import { bulkCreateDispatch, createDispatchEntry, getDispatchEntries } from "./handlers.ts";

export const createDispatchEntryFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return createDispatchEntry(request.data, request.auth.uid);
});

export const bulkCreateDispatchFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return bulkCreateDispatch(request.data, request.auth.uid);
});

export const getDispatchEntriesFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return getDispatchEntries(request.data);
});
