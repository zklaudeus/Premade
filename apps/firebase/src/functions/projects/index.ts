import { onCall, HttpsError } from "firebase-functions/v2/https";
import { createProject, getProjects, updateProject } from "./handlers.ts";

export const createProjectFn = onCall(
  { region: "us-central1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Debes iniciar sesión");
    }
    return createProject(request.data, request.auth.uid);
  }
);

export const getProjectsFn = onCall(
  { region: "us-central1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Debes iniciar sesión");
    }
    return getProjects();
  }
);

export const updateProjectFn = onCall(
  { region: "us-central1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Debes iniciar sesión");
    }
    return updateProject(request.data, request.auth.uid);
  }
);
