import { HttpsError, onCall } from "firebase-functions/v2/https";
import { getUserRole } from "../users/handlers.ts";
import { createProject, deleteProject, getProjects, updateProject } from "./handlers.ts";

const callOpts = { region: "us-central1" as const, cors: true, invoker: "public" as const };

export const createProjectFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  return createProject(request.data, request.auth.uid);
});

export const getProjectsFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  return getProjects();
});

export const updateProjectFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  return updateProject(request.data, request.auth.uid);
});

export const deleteProjectFn = onCall(callOpts, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión");
  }
  const role = getUserRole(request.auth.token);
  if (role !== "admin") {
    throw new HttpsError("permission-denied", "Solo administradores pueden eliminar proyectos");
  }
  return deleteProject(request.data, request.auth.uid);
});
