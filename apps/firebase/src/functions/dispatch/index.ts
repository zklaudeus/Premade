import { HttpsError, onCall } from "firebase-functions/v2/https";
import {
  bulkCreateDispatch,
  createDispatchEntry,
  deleteDispatchEntry,
  getDispatchEntries,
  updateDispatchEntry,
} from "./handlers.ts";

const callOpts = { region: "us-central1" as const, cors: true, invoker: "public" as const };

export const createDispatchEntryFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return createDispatchEntry(request.data, request.auth.uid);
});

export const bulkCreateDispatchFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return bulkCreateDispatch(request.data, request.auth.uid);
});

export const getDispatchEntriesFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return getDispatchEntries(request.data);
});

export const updateDispatchEntryFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return updateDispatchEntry(request.data);
});

export const deleteDispatchEntryFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return deleteDispatchEntry(request.data);
});
