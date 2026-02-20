import { callFunction } from "@/lib/firebase/functions";
import type { BillingEntry } from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface GenerateReportRequest {
  projectId: string;
  crewId: string;
  startDate: string;
  endDate: string;
}

interface GetBillingFilters {
  projectId?: string;
  crewId?: string;
  startDate?: string;
  endDate?: string;
}

interface BillingStore {
  entries: BillingEntry[];
  loading: boolean;
  generating: boolean;
  fetchEntries: (filters?: GetBillingFilters) => Promise<void>;
  generateReport: (data: GenerateReportRequest) => Promise<boolean>;
  updateStatus: (id: string, status: string) => Promise<boolean>;
}

export const useBillingStore = create<BillingStore>()(
  devtools((set, get) => ({
    entries: [],
    loading: false,
    generating: false,

    fetchEntries: async (filters) => {
      set({ loading: true });
      try {
        const response = await callFunction<BillingEntry[]>("getBillingEntriesFn", filters ?? {});
        if (response.error) {
          toast.error(response.error);
          return;
        }
        set({ entries: response.data ?? [] });
      } catch {
        toast.error("Error al cargar facturación");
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
        return true;
      } catch {
        toast.error("Error al generar informe");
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
          approved: "Aprobado",
          paid: "Marcado como pagado",
        };
        toast.success(statusLabels[status] ?? "Estado actualizado");
        const entries = get().entries.map((e) => (e.id === id ? { ...e, status } : e));
        set({ entries: entries as BillingEntry[] });
        return true;
      } catch {
        toast.error("Error al actualizar estado");
        return false;
      }
    },
  }))
);
