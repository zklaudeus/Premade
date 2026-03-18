import { HttpsError, onCall } from "firebase-functions/v2/https";
import { getUsers, setUserRole } from "./handlers.ts";

const callOpts = { region: "us-central1" as const, cors: true, invoker: "public" as const };

export const setUserRoleFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  return setUserRole(request.data, request.auth.uid);
});

export const getUsersFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  return getUsers();
});
