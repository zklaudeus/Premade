import { callFunction } from "@/lib/firebase/functions";
import type { BulkCreateDispatchRequest, CreateDispatchEntryRequest, DispatchEntry } from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface GetDispatchFilters {
  projectId?: string;
  startDate?: string;
  endDate?: string;
}

interface DispatchStore {
  entries: DispatchEntry[];
  loading: boolean;
  fetchEntries: (filters?: GetDispatchFilters) => Promise<void>;
  createEntry: (data: CreateDispatchEntryRequest) => Promise<boolean>;
  bulkCreateEntries: (data: BulkCreateDispatchRequest) => Promise<boolean>;
}

export const useDispatchStore = create<DispatchStore>()(
  devtools((set) => ({
    entries: [],
    loading: false,

    fetchEntries: async (filters) => {
      set({ loading: true });
      try {
        const response = await callFunction<DispatchEntry[]>("getDispatchEntriesFn", filters ?? {});
        if (response.error) {
          toast.error(response.error);
          return;
        }
        set({ entries: response.data ?? [] });
      } catch {
        toast.error("Error al cargar despachos");
      } finally {
        set({ loading: false });
      }
    },

    createEntry: async (data) => {
      try {
        const response = await callFunction<DispatchEntry>("createDispatchEntryFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Despacho registrado");
        return true;
      } catch {
        toast.error("Error al registrar despacho");
        return false;
      }
    },

    bulkCreateEntries: async (data) => {
      try {
        const response = await callFunction<{ count: number }>("bulkCreateDispatchFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Despacho registrado");
        return true;
      } catch {
        toast.error("Error al registrar despacho");
        return false;
      }
    },
  }))
);
