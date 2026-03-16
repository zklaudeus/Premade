import { callFunction } from "@/lib/firebase/functions";
import type { CreateWorkTypeRequest, UpdateWorkTypeRequest, WorkType } from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface WorkTypeStore {
  workTypes: WorkType[];
  loading: boolean;
  error: string | null;
  fetchWorkTypes: () => Promise<void>;
  createWorkType: (data: CreateWorkTypeRequest) => Promise<boolean>;
  updateWorkType: (data: UpdateWorkTypeRequest) => Promise<boolean>;
  deleteWorkType: (id: string) => Promise<boolean>;
  reset: () => void;
}

export const useWorkTypeStore = create<WorkTypeStore>()(
  devtools((set, get) => ({
    workTypes: [],
    loading: false,
    error: null,

    fetchWorkTypes: async () => {
      set({ loading: true, error: null });
      try {
        const response = await callFunction<WorkType[]>("getWorkTypesFn");
        if (response.error) {
          toast.error(response.error);
          set({ error: response.error });
          return;
        }
        set({ workTypes: response.data ?? [] });
      } catch (err) {
        console.error("[work-type-store] fetchWorkTypes:", err);
        const msg = "Error al cargar tipos de trabajo";
        toast.error(msg);
        set({ error: msg });
      } finally {
        set({ loading: false });
      }
    },

    createWorkType: async (data) => {
      try {
        const response = await callFunction<WorkType>("createWorkTypeFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Tipo de trabajo creado");
        await get().fetchWorkTypes();
        return true;
      } catch (err) {
        console.error("[work-type-store] createWorkType:", err);
        toast.error("Error al crear tipo de trabajo");
        return false;
      }
    },

    updateWorkType: async (data) => {
      try {
        const response = await callFunction<WorkType>("updateWorkTypeFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Tipo de trabajo actualizado");
        await get().fetchWorkTypes();
        return true;
      } catch (err) {
        console.error("[work-type-store] updateWorkType:", err);
        toast.error("Error al actualizar tipo de trabajo");
        return false;
      }
    },

    deleteWorkType: async (id) => {
      try {
        const response = await callFunction<{ success: boolean }>("deleteWorkTypeFn", { id });
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Tipo de trabajo eliminado");
        await get().fetchWorkTypes();
        return true;
      } catch (err) {
        console.error("[work-type-store] deleteWorkType:", err);
        toast.error("Error al eliminar tipo de trabajo");
        return false;
      }
    },

    reset: () => set({ workTypes: [], loading: false, error: null }),
  }))
);
