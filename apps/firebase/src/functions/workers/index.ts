import { HttpsError, onCall } from "firebase-functions/v2/https";
import { createWorker, deleteWorker, getWorkers, updateWorker } from "./handlers.ts";

const callOpts = { region: "us-central1" as const, cors: true, invoker: "public" as const };

export const createWorkerFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return createWorker(request.data, request.auth.uid);
});

export const getWorkersFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return getWorkers();
});

export const updateWorkerFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return updateWorker(request.data, request.auth.uid);
});

export const deleteWorkerFn = onCall(callOpts, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  return deleteWorker(request.data, request.auth.uid);
});
