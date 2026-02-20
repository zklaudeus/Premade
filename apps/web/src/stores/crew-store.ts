import { callFunction } from "@/lib/firebase/functions";
import type { CreateCrewRequest, Crew, UpdateCrewRequest } from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface CrewStore {
  crews: Crew[];
  loading: boolean;
  fetchCrews: () => Promise<void>;
  createCrew: (data: CreateCrewRequest) => Promise<boolean>;
  updateCrew: (data: UpdateCrewRequest) => Promise<boolean>;
  deleteCrew: (id: string) => Promise<boolean>;
}

export const useCrewStore = create<CrewStore>()(
  devtools((set, get) => ({
    crews: [],
    loading: false,

    fetchCrews: async () => {
      set({ loading: true });
      try {
        const response = await callFunction<Crew[]>("getCrewsFn");
        if (response.error) {
          toast.error(response.error);
          return;
        }
        set({ crews: response.data ?? [] });
      } catch {
        toast.error("Error al cargar cuadrillas");
      } finally {
        set({ loading: false });
      }
    },

    createCrew: async (data) => {
      try {
        const response = await callFunction<Crew>("createCrewFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Cuadrilla creada");
        await get().fetchCrews();
        return true;
      } catch {
        toast.error("Error al crear cuadrilla");
        return false;
      }
    },

    updateCrew: async (data) => {
      try {
        const response = await callFunction<Crew>("updateCrewFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Cuadrilla actualizada");
        await get().fetchCrews();
        return true;
      } catch {
        toast.error("Error al actualizar cuadrilla");
        return false;
      }
    },

    deleteCrew: async (id) => {
      try {
        const response = await callFunction<{ success: boolean }>("deleteCrewFn", { id });
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Cuadrilla eliminada");
        await get().fetchCrews();
        return true;
      } catch {
        toast.error("Error al eliminar cuadrilla");
        return false;
      }
    },
  }))
);
