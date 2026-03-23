import { callFunction } from "@/lib/firebase/functions";
import type { BillingEntry } from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

export interface GenerateReportRequest {
  projectId: string;
  crewId: string;
  startDate: string;
  endDate: string;
}

export interface GenerateMonthlyReportRequest {
  crewId: string;
  month: string;
}

export interface GenerateWorkerReportRequest {
  workerId: string;
  month: string;
}

interface GetBillingFilters {
  projectId?: string;
  crewId?: string;
  month?: string;
}

interface BillingStore {
  entries: BillingEntry[];
  loading: boolean;
  error: string | null;
  generating: boolean;
  _lastFilters: GetBillingFilters | undefined;
  fetchEntries: (filters?: GetBillingFilters) => Promise<void>;
  generateReport: (data: GenerateReportRequest) => Promise<boolean>;
  generateMonthlyReport: (data: GenerateMonthlyReportRequest) => Promise<boolean>;
  generateWorkerReport: (data: GenerateWorkerReportRequest) => Promise<boolean>;
  updateStatus: (id: string, status: "unpaid" | "paid") => Promise<boolean>;
  deleteEntry: (id: string) => Promise<boolean>;
  reset: () => void;
}

export const useBillingStore = create<BillingStore>()(
  devtools((set, get) => ({
    entries: [],
    loading: false,
    error: null,
    generating: false,
    _lastFilters: undefined,

    fetchEntries: async (filters) => {
      set({ loading: true, error: null, _lastFilters: filters });
      try {
        const response = await callFunction<BillingEntry[]>("getBillingEntriesFn", filters ?? {});
        if (response.error) {
          toast.error(response.error);
          set({ error: response.error });
          return;
        }
        set({ entries: response.data ?? [] });
      } catch (err) {
        console.error("[billing-store] fetchEntries:", err);
        const msg = "Error al cargar pagos";
        toast.error(msg);
        set({ error: msg });
      } finally {
        set({ loading: false });
      }
    },

    generateReport: async (data) => {
      set({ generating: true });
      try {
        const response = await callFunction<BillingEntry>("generateBillingReportFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Informe generado");
        await get().fetchEntries(get()._lastFilters);
        return true;
      } catch (err) {
        console.error("[billing-store] generateReport:", err);
        toast.error("Error al generar informe");
        return false;
      } finally {
        set({ generating: false });
      }
    },

    generateMonthlyReport: async (data) => {
      set({ generating: true });
      try {
        const response = await callFunction<BillingEntry>("generateMonthlyBillingFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Informe mensual generado");
        await get().fetchEntries(get()._lastFilters);
        return true;
      } catch (err) {
        console.error("[billing-store] generateMonthlyReport:", err);
        toast.error("Error al generar informe mensual");
        return false;
      } finally {
        set({ generating: false });
      }
    },

    generateWorkerReport: async (data) => {
      set({ generating: true });
      try {
        const response = await callFunction<BillingEntry>("generateWorkerBillingFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Informe del trabajador generado");
        await get().fetchEntries(get()._lastFilters);
        return true;
      } catch (err) {
        console.error("[billing-store] generateWorkerReport:", err);
        toast.error("Error al generar informe del trabajador");
        return false;
      } finally {
        set({ generating: false });
      }
    },

    updateStatus: async (id, status) => {
      try {
        const response = await callFunction<BillingEntry>("updateBillingStatusFn", { id, status });
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        const statusLabels: Record<string, string> = {
          unpaid: "Marcado como pendiente",
          paid: "Marcado como pagado",
        };
        toast.success(statusLabels[status] ?? "Estado actualizado");
        const entries = get().entries.map((e) => (e.id === id ? { ...e, status } : e));
        set({ entries });
        return true;
      } catch (err) {
        console.error("[billing-store] updateStatus:", err);
        toast.error("Error al actualizar estado");
        return false;
      }
    },

    deleteEntry: async (id) => {
      try {
        const response = await callFunction<{ success: boolean }>("deleteBillingEntryFn", { id });
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Informe eliminado");
        set({ entries: get().entries.filter((e) => e.id !== id) });
        return true;
      } catch (err) {
        console.error("[billing-store] deleteEntry:", err);
        toast.error("Error al eliminar informe");
        return false;
      }
    },

    reset: () =>
      set({ entries: [], loading: false, error: null, generating: false, _lastFilters: undefined }),
  }))
);
