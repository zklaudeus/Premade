import { HttpsError, onCall } from "firebase-functions/v2/https";
import { getUserRole } from "../users/handlers.ts";
import { createCrew, deleteCrew, getCrews, updateCrew } from "./handlers.ts";

const callOpts = { region: "us-central1" as const, cors: true, invoker: "public" as const };

export const createCrewFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return createCrew(request.data, request.auth.uid);
});

export const getCrewsFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return getCrews();
});

export const updateCrewFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return updateCrew(request.data, request.auth.uid);
});

export const deleteCrewFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  const role = getUserRole(request.auth.token);
  if (role !== "admin") {
    throw new HttpsError("permission-denied", "Solo administradores pueden eliminar cuadrillas");
  }
  return deleteCrew(request.data, request.auth.uid);
});
