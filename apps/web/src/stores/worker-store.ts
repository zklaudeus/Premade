import { callFunction } from "@/lib/firebase/functions";
import type { CreateWorkerRequest, UpdateWorkerRequest, Worker } from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface WorkerStore {
  workers: Worker[];
  loading: boolean;
  error: string | null;
  fetchWorkers: () => Promise<void>;
  createWorker: (data: CreateWorkerRequest) => Promise<boolean>;
  updateWorker: (data: UpdateWorkerRequest) => Promise<boolean>;
  deleteWorker: (id: string) => Promise<boolean>;
  reset: () => void;
}

export const useWorkerStore = create<WorkerStore>()(
  devtools((set, get) => ({
    workers: [],
    loading: false,
    error: null,

    fetchWorkers: async () => {
      set({ loading: true, error: null });
      try {
        const response = await callFunction<Worker[]>("getWorkersFn");
        if (response.error) {
          toast.error(response.error);
          set({ error: response.error });
          return;
        }
        set({ workers: response.data ?? [] });
      } catch (err) {
        console.error("[worker-store] fetchWorkers:", err);
        const msg = "Error al cargar trabajadores";
        toast.error(msg);
        set({ error: msg });
      } finally {
        set({ loading: false });
      }
    },

    createWorker: async (data) => {
      try {
        const response = await callFunction<Worker>("createWorkerFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Trabajador creado");
        await get().fetchWorkers();
        return true;
      } catch (err) {
        console.error("[worker-store] createWorker:", err);
        toast.error("Error al crear trabajador");
        return false;
      }
    },

    updateWorker: async (data) => {
      try {
        const response = await callFunction<Worker>("updateWorkerFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Trabajador actualizado");
        await get().fetchWorkers();
        return true;
      } catch (err) {
        console.error("[worker-store] updateWorker:", err);
        toast.error("Error al actualizar trabajador");
        return false;
      }
    },

    deleteWorker: async (id) => {
      try {
        const response = await callFunction<{ success: boolean }>("deleteWorkerFn", { id });
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Trabajador eliminado");
        await get().fetchWorkers();
        return true;
      } catch (err) {
        console.error("[worker-store] deleteWorker:", err);
        toast.error("Error al eliminar trabajador");
        return false;
      }
    },

    reset: () => set({ workers: [], loading: false, error: null }),
  }))
);
