import { callFunction } from "@/lib/firebase/functions";
import type { CreateProjectRequest, Project, UpdateProjectRequest } from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface ProjectStore {
  projects: Project[];
  loading: boolean;
  fetchProjects: () => Promise<void>;
  createProject: (data: CreateProjectRequest) => Promise<boolean>;
  updateProject: (data: UpdateProjectRequest) => Promise<boolean>;
}

export const useProjectStore = create<ProjectStore>()(
  devtools((set, get) => ({
    projects: [],
    loading: false,

    fetchProjects: async () => {
      set({ loading: true });
      try {
        const response = await callFunction<Project[]>("getProjectsFn");
        if (response.error) {
          toast.error(response.error);
          return;
        }
        set({ projects: response.data ?? [] });
      } catch {
        toast.error("Error al cargar proyectos");
      } finally {
        set({ loading: false });
      }
    },

    createProject: async (data) => {
      try {
        const response = await callFunction<Project>("createProjectFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Proyecto creado");
        await get().fetchProjects();
        return true;
      } catch {
        toast.error("Error al crear proyecto");
        return false;
      }
    },

    updateProject: async (data) => {
      try {
        const response = await callFunction<Project>("updateProjectFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Proyecto actualizado");
        await get().fetchProjects();
        return true;
      } catch {
        toast.error("Error al actualizar proyecto");
        return false;
      }
    },
  }))
);
