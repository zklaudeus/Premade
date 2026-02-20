import { callFunction } from "@/lib/firebase/functions";
import type {
  BulkCreateProductionEntryRequest,
  CreateProductionEntryRequest,
  ProductionEntry,
} from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface GetProductionFilters {
  projectId?: string;
  crewId?: string;
  startDate?: string;
  endDate?: string;
}

interface ProductionStore {
  entries: ProductionEntry[];
  loading: boolean;
  fetchEntries: (filters?: GetProductionFilters) => Promise<void>;
  createEntry: (data: CreateProductionEntryRequest) => Promise<boolean>;
  bulkCreateEntries: (data: BulkCreateProductionEntryRequest) => Promise<boolean>;
}

export const useProductionStore = create<ProductionStore>()(
  devtools((set) => ({
    entries: [],
    loading: false,

    fetchEntries: async (filters) => {
      set({ loading: true });
      try {
        const response = await callFunction<ProductionEntry[]>(
          "getProductionEntriesFn",
          filters ?? {}
        );
        if (response.error) {
          toast.error(response.error);
          return;
        }
        set({ entries: response.data ?? [] });
      } catch {
        toast.error("Error al cargar producción");
      } finally {
        set({ loading: false });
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
        return true;
      } catch {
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
        return true;
      } catch {
        toast.error("Error al registrar producción");
        return false;
      }
    },
  }))
);
