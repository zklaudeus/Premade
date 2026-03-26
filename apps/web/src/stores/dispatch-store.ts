import { callFunction } from "@/lib/firebase/functions";
import type {
  BulkCreateDispatchRequest,
  CreateDispatchEntryRequest,
  DispatchEntry,
} from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

export interface GetDispatchFilters {
  projectId?: string;
  startDate?: string;
  endDate?: string;
}

interface DispatchStore {
  entries: DispatchEntry[];
  loading: boolean;
  error: string | null;
  _lastFilters: GetDispatchFilters | undefined;
  /** Dashboard-scoped entries (all, no filters) — never overwritten by page fetches */
  dashEntries: DispatchEntry[];
  dashLoading: boolean;
  fetchEntries: (filters?: GetDispatchFilters) => Promise<void>;
  /** Fetch ALL entries for dashboard (no filters), writes to dashEntries */
  fetchDashEntries: () => Promise<void>;
  createEntry: (data: CreateDispatchEntryRequest) => Promise<boolean>;
  bulkCreateEntries: (data: BulkCreateDispatchRequest) => Promise<boolean>;
  updateEntry: (
    entryId: string,
    updates: {
      date?: string;
      quantity?: number;
      destination?: string;
      guideNumber?: string;
      invoiced?: boolean;
      notes?: string;
    }
  ) => Promise<boolean>;
  deleteEntry: (entryId: string) => Promise<boolean>;
  reset: () => void;
}

export const useDispatchStore = create<DispatchStore>()(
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
        const response = await callFunction<DispatchEntry[]>("getDispatchEntriesFn", filters ?? {});
        if (response.error) {
          toast.error(response.error);
          set({ error: response.error });
          return;
        }
        set({ entries: response.data ?? [] });
      } catch (err) {
        console.error("[dispatch-store] fetchEntries:", err);
        const msg = "Error al cargar despachos";
        toast.error(msg);
        set({ error: msg });
      } finally {
        set({ loading: false });
      }
    },

    fetchDashEntries: async () => {
      set({ dashLoading: true });
      try {
        const response = await callFunction<DispatchEntry[]>("getDispatchEntriesFn", {});
        if (response.error) {
          console.error("[dispatch-store] fetchDashEntries:", response.error);
          return;
        }
        set({ dashEntries: response.data ?? [] });
      } catch (err) {
        console.error("[dispatch-store] fetchDashEntries:", err);
      } finally {
        set({ dashLoading: false });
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
        await get().fetchEntries(get()._lastFilters);
        if (get().dashEntries.length > 0) await get().fetchDashEntries();
        return true;
      } catch (err) {
        console.error("[dispatch-store] createEntry:", err);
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
        toast.success(`${response.data?.count ?? 0} despachos registrados`);
        await get().fetchEntries(get()._lastFilters);
        if (get().dashEntries.length > 0) await get().fetchDashEntries();
        return true;
      } catch (err) {
        console.error("[dispatch-store] bulkCreateEntries:", err);
        toast.error("Error al registrar despacho");
        return false;
      }
    },

    updateEntry: async (entryId, updates) => {
      try {
        const response = await callFunction<DispatchEntry>("updateDispatchEntryFn", {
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
        toast.success("Despacho actualizado");
        return true;
      } catch (err) {
        console.error("[dispatch-store] updateEntry:", err);
        toast.error("Error al actualizar despacho");
        return false;
      }
    },

    deleteEntry: async (entryId) => {
      try {
        const response = await callFunction<{ id: string }>("deleteDispatchEntryFn", { entryId });
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        set((state) => ({
          entries: state.entries.filter((e) => e.id !== entryId),
        }));
        toast.success("Despacho eliminado");
        return true;
      } catch (err) {
        console.error("[dispatch-store] deleteEntry:", err);
        toast.error("Error al eliminar despacho");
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
