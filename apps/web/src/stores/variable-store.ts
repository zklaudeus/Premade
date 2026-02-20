import { callFunction } from "@/lib/firebase/functions";
import type { CreateVariableRequest, UpdateVariableRequest, Variable } from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface DeleteVariableRequest {
  projectId: string;
  productId: string;
  variableId: string;
}

interface VariableStore {
  variables: Variable[];
  loading: boolean;
  fetchVariables: (projectId: string, productId: string) => Promise<void>;
  fetchAllVariablesForProject: (projectId: string, productIds: string[]) => Promise<Variable[]>;
  createVariable: (data: CreateVariableRequest) => Promise<boolean>;
  updateVariable: (data: UpdateVariableRequest) => Promise<boolean>;
  deleteVariable: (data: DeleteVariableRequest) => Promise<boolean>;
}

export const useVariableStore = create<VariableStore>()(
  devtools((set, get) => ({
    variables: [],
    loading: false,

    fetchVariables: async (projectId, productId) => {
      set({ loading: true });
      try {
        const response = await callFunction<Variable[]>("getVariablesByProductFn", {
          projectId,
          productId,
        });
        if (response.error) {
          toast.error(response.error);
          return;
        }
        set({ variables: response.data ?? [] });
      } catch {
        toast.error("Error al cargar variables");
      } finally {
        set({ loading: false });
      }
    },

    fetchAllVariablesForProject: async (projectId, productIds) => {
      try {
        const allVars: Variable[] = [];
        for (const productId of productIds) {
          const response = await callFunction<Variable[]>("getVariablesByProductFn", {
            projectId,
            productId,
          });
          if (response.data) {
            allVars.push(...response.data);
          }
        }
        return allVars;
      } catch {
        toast.error("Error al cargar variables del proyecto");
        return [];
      }
    },

    createVariable: async (data) => {
      try {
        const response = await callFunction<Variable>("createVariableFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Variable creada");
        await get().fetchVariables(data.projectId, data.productId);
        return true;
      } catch {
        toast.error("Error al crear variable");
        return false;
      }
    },

    updateVariable: async (data) => {
      try {
        const response = await callFunction<Variable>("updateVariableFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Variable actualizada");
        await get().fetchVariables(data.projectId, data.productId);
        return true;
      } catch {
        toast.error("Error al actualizar variable");
        return false;
      }
    },

    deleteVariable: async (data) => {
      try {
        const response = await callFunction<{ success: boolean }>("deleteVariableFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Variable eliminada");
        await get().fetchVariables(data.projectId, data.productId);
        return true;
      } catch {
        toast.error("Error al eliminar variable");
        return false;
      }
    },
  }))
);
