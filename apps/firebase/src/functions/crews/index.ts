import { HttpsError, onCall } from "firebase-functions/v2/https";
import { createCrew, deleteCrew, getCrews, updateCrew } from "./handlers.ts";

export const createCrewFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return createCrew(request.data, request.auth.uid);
});

export const getCrewsFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return getCrews();
});

export const updateCrewFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return updateCrew(request.data, request.auth.uid);
});

export const deleteCrewFn = onCall({ region: "us-central1" }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return deleteCrew(request.data, request.auth.uid);
});
