import { callFunction } from "@/lib/firebase/functions";
import type {
  AddCrewMemberRequest,
  CreateCrewRequest,
  Crew,
  UpdateCrewRequest,
} from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface CrewStore {
  crews: Crew[];
  loading: boolean;
  error: string | null;
  fetchCrews: () => Promise<void>;
  createCrew: (data: CreateCrewRequest) => Promise<boolean>;
  updateCrew: (data: UpdateCrewRequest) => Promise<boolean>;
  deleteCrew: (id: string) => Promise<boolean>;
  addCrewMember: (data: AddCrewMemberRequest) => Promise<boolean>;
  removeCrewMember: (crewId: string, workerId: string) => Promise<boolean>;
  reset: () => void;
}

export const useCrewStore = create<CrewStore>()(
  devtools((set, get) => ({
    crews: [],
    loading: false,
    error: null,

    fetchCrews: async () => {
      set({ loading: true, error: null });
      try {
        const response = await callFunction<Crew[]>("getCrewsFn");
        if (response.error) {
          toast.error(response.error);
          set({ error: response.error });
          return;
        }
        set({ crews: response.data ?? [] });
      } catch (err) {
        console.error("[crew-store] fetchCrews:", err);
        const msg = "Error al cargar cuadrillas";
        toast.error(msg);
        set({ error: msg });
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
      } catch (err) {
        console.error("[crew-store] createCrew:", err);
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
      } catch (err) {
        console.error("[crew-store] updateCrew:", err);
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
      } catch (err) {
        console.error("[crew-store] deleteCrew:", err);
        toast.error("Error al eliminar cuadrilla");
        return false;
      }
    },

    reset: () => set({ crews: [], loading: false, error: null }),

    addCrewMember: async (data) => {
      try {
        const response = await callFunction<Crew>("addCrewMemberFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Trabajador agregado a la cuadrilla");
        await get().fetchCrews();
        return true;
      } catch (err) {
        console.error("[crew-store] addCrewMember:", err);
        toast.error("Error al agregar miembro");
        return false;
      }
    },

    removeCrewMember: async (crewId, workerId) => {
      try {
        const response = await callFunction<Crew>("removeCrewMemberFn", { crewId, workerId });
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Trabajador quitado de la cuadrilla");
        await get().fetchCrews();
        return true;
      } catch (err) {
        console.error("[crew-store] removeCrewMember:", err);
        toast.error("Error al quitar miembro");
        return false;
      }
    },
  }))
);
