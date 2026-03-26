import { callFunction } from "@/lib/firebase/functions";
import type {
  BulkCreateProductionEntryRequest,
  CreateProductionEntryRequest,
  ProductionEntry,
} from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

export interface GetProductionFilters {
  projectId?: string;
  crewId?: string;
  startDate?: string;
  endDate?: string;
}

interface ProductionStore {
  entries: ProductionEntry[];
  loading: boolean;
  error: string | null;
  _lastFilters: GetProductionFilters | undefined;
  /** Dashboard-scoped entries (all, no filters) — never overwritten by page fetches */
  dashEntries: ProductionEntry[];
  dashLoading: boolean;
  fetchEntries: (filters?: GetProductionFilters) => Promise<void>;
  /** Fetch ALL entries for dashboard (no filters), writes to dashEntries */
  fetchDashEntries: () => Promise<void>;
  createEntry: (data: CreateProductionEntryRequest) => Promise<boolean>;
  bulkCreateEntries: (data: BulkCreateProductionEntryRequest) => Promise<boolean>;
  updateEntry: (
    entryId: string,
    updates: { date?: string; quantity?: number; workTypeId?: string; crewId?: string; notes?: string }
  ) => Promise<boolean>;
  deleteEntry: (entryId: string) => Promise<boolean>;
  reset: () => void;
}

export const useProductionStore = create<ProductionStore>()(
  devtools((set, get) => ({
    entries: [],
    loading: false,
    error: null,
    _lastFilters: undefined,
    dashEntries: [],
    dashLoading: false,

    fetchEntries: async (filters) => {
      set({ loading: true, error: null, _lastFilters: filters });
      try {
        const response = await callFunction<ProductionEntry[]>(
          "getProductionEntriesFn",
          filters ?? {}
        );
        if (response.error) {
          toast.error(response.error);
          set({ error: response.error });
          return;
        }
        set({ entries: response.data ?? [] });
      } catch (err) {
        console.error("[production-store] fetchEntries:", err);
        const msg = "Error al cargar producción";
        toast.error(msg);
        set({ error: msg });
      } finally {
        set({ loading: false });
      }
    },

    fetchDashEntries: async () => {
      set({ dashLoading: true });
      try {
        const response = await callFunction<ProductionEntry[]>("getProductionEntriesFn", {});
        if (response.error) {
          console.error("[production-store] fetchDashEntries:", response.error);
          return;
        }
        set({ dashEntries: response.data ?? [] });
      } catch (err) {
        console.error("[production-store] fetchDashEntries:", err);
      } finally {
        set({ dashLoading: false });
      }
    },

    createEntry: async (data) => {
      try {
        const response = await callFunction<ProductionEntry>("createProductionEntryFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Producción registrada");
        await get().fetchEntries(get()._lastFilters);
        if (get().dashEntries.length > 0) await get().fetchDashEntries();
        return true;
      } catch (err) {
        console.error("[production-store] createEntry:", err);
        toast.error("Error al registrar producción");
        return false;
      }
    },

    bulkCreateEntries: async (data) => {
      try {
        const response = await callFunction<{ count: number }>(
          "bulkCreateProductionEntriesFn",
          data
        );
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success(`${response.data?.count ?? 0} registros creados`);
        await get().fetchEntries(get()._lastFilters);
        if (get().dashEntries.length > 0) await get().fetchDashEntries();
        return true;
      } catch (err) {
        console.error("[production-store] bulkCreateEntries:", err);
        toast.error("Error al registrar producción");
        return false;
      }
    },

    updateEntry: async (entryId, updates) => {
      try {
        const response = await callFunction<ProductionEntry>("updateProductionEntryFn", {
          entryId,
          ...updates,
        });
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        set((state) => ({
          entries: state.entries.map((e) =>
            e.id === entryId ? { ...e, ...(response.data ?? updates) } : e
          ),
        }));
        toast.success("Registro actualizado");
        return true;
      } catch (err) {
        console.error("[production-store] updateEntry:", err);
        toast.error("Error al actualizar registro");
        return false;
      }
    },

    deleteEntry: async (entryId) => {
      try {
        const response = await callFunction<{ id: string }>("deleteProductionEntryFn", { entryId });
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        set((state) => ({
          entries: state.entries.filter((e) => e.id !== entryId),
        }));
        toast.success("Registro eliminado");
        return true;
      } catch (err) {
        console.error("[production-store] deleteEntry:", err);
        toast.error("Error al eliminar registro");
        return false;
      }
    },

    reset: () =>
      set({
        entries: [],
        loading: false,
        error: null,
        _lastFilters: undefined,
        dashEntries: [],
        dashLoading: false,
      }),
  }))
);
