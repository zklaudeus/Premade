import { HttpsError, onCall } from "firebase-functions/v2/https";
import { getUserRole, getUsers, setUserRole } from "./handlers.ts";

const callOpts = { region: "us-central1" as const, cors: true, invoker: "public" as const };

export const setUserRoleFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  // Only admins can manage roles
  const callerRole = getUserRole(request.auth.token);
  if (callerRole !== "admin") {
    throw new HttpsError("permission-denied", "Solo administradores pueden gestionar roles");
  }
  return setUserRole(request.data, request.auth.uid);
});

export const getUsersFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  const callerRole = getUserRole(request.auth.token);
  if (callerRole !== "admin") {
    throw new HttpsError("permission-denied", "Solo administradores pueden ver usuarios");
  }
  return getUsers();
});
