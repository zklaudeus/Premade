import { HttpsError, onCall } from "firebase-functions/v2/https";
import { createWorkType, deleteWorkType, getWorkTypes, updateWorkType } from "./handlers.ts";

export const createWorkTypeFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return createWorkType(request.data, request.auth.uid);
});

export const getWorkTypesFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return getWorkTypes();
});

export const updateWorkTypeFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return updateWorkType(request.data, request.auth.uid);
});

export const deleteWorkTypeFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return deleteWorkType(request.data, request.auth.uid);
});
