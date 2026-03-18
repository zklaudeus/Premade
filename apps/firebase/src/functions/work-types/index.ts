import { HttpsError, onCall } from "firebase-functions/v2/https";
import { getUserRole } from "../users/handlers.ts";
import { createWorkType, deleteWorkType, getWorkTypes, updateWorkType } from "./handlers.ts";

const callOpts = { region: "us-central1" as const, cors: true, invoker: "public" as const };

export const createWorkTypeFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return createWorkType(request.data, request.auth.uid);
});

export const getWorkTypesFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return getWorkTypes();
});

export const updateWorkTypeFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return updateWorkType(request.data, request.auth.uid);
});

export const deleteWorkTypeFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  const role = getUserRole(request.auth.token);
  if (role !== "admin") throw new HttpsError("permission-denied", "Solo administradores");
  return deleteWorkType(request.data, request.auth.uid);
});
