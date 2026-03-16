import { callFunction } from "@/lib/firebase/functions";
import type { CreateProjectRequest, Project, UpdateProjectRequest } from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface ProjectStore {
  projects: Project[];
  loading: boolean;
  error: string | null;
  fetchProjects: () => Promise<void>;
  createProject: (data: CreateProjectRequest) => Promise<string | null>;
  updateProject: (data: UpdateProjectRequest) => Promise<boolean>;
  deleteProject: (id: string) => Promise<boolean>;
  reset: () => void;
}

export const useProjectStore = create<ProjectStore>()(
  devtools((set, get) => ({
    projects: [],
    loading: false,
    error: null,

    fetchProjects: async () => {
      set({ loading: true, error: null });
      try {
        const response = await callFunction<Project[]>("getProjectsFn");
        if (response.error) {
          toast.error(response.error);
          set({ error: response.error });
          return;
        }
        set({ projects: response.data ?? [] });
      } catch (err) {
        console.error("[project-store] fetchProjects:", err);
        const msg = "Error al cargar proyectos";
        toast.error(msg);
        set({ error: msg });
      } finally {
        set({ loading: false });
      }
    },

    createProject: async (data) => {
      try {
        const response = await callFunction<Project>("createProjectFn", data);
        if (response.error) {
          toast.error(response.error);
          return null;
        }
        toast.success("Proyecto creado");
        await get().fetchProjects();
        return response.data?.id ?? null;
      } catch (err) {
        console.error("[project-store] createProject:", err);
        toast.error("Error al crear proyecto");
        return null;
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
      } catch (err) {
        console.error("[project-store] updateProject:", err);
        toast.error("Error al actualizar proyecto");
        return false;
      }
    },

    deleteProject: async (id) => {
      try {
        const response = await callFunction<{ success: boolean }>("deleteProjectFn", { id });
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Proyecto eliminado");
        await get().fetchProjects();
        return true;
      } catch (err) {
        console.error("[project-store] deleteProject:", err);
        toast.error("Error al eliminar proyecto");
        return false;
      }
    },

    reset: () => set({ projects: [], loading: false, error: null }),
  }))
);
