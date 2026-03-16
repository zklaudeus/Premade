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
  error: string | null;
  fetchVariables: (projectId: string, productId: string) => Promise<void>;
  fetchAllVariablesForProject: (projectId: string, productIds: string[]) => Promise<Variable[]>;
  createVariable: (data: CreateVariableRequest) => Promise<boolean>;
  updateVariable: (data: UpdateVariableRequest) => Promise<boolean>;
  deleteVariable: (data: DeleteVariableRequest) => Promise<boolean>;
  reset: () => void;
}

export const useVariableStore = create<VariableStore>()(
  devtools((set, get) => ({
    variables: [],
    loading: false,
    error: null,

    fetchVariables: async (projectId, productId) => {
      set({ loading: true, error: null });
      try {
        const response = await callFunction<Variable[]>("getVariablesByProductFn", {
          projectId,
          productId,
        });
        if (response.error) {
          toast.error(response.error);
          set({ error: response.error });
          return;
        }
        set({ variables: response.data ?? [] });
      } catch (err) {
        console.error("[variable-store] fetchVariables:", err);
        const msg = "Error al cargar variables";
        toast.error(msg);
        set({ error: msg });
      } finally {
        set({ loading: false });
      }
    },

    fetchAllVariablesForProject: async (projectId, productIds) => {
      try {
        const results = await Promise.all(
          productIds.map((productId) =>
            callFunction<Variable[]>("getVariablesByProductFn", {
              projectId,
              productId,
            })
          )
        );
        const allVars: Variable[] = [];
        for (const response of results) {
          if (response.data) {
            allVars.push(...response.data);
          }
        }
        return allVars;
      } catch (err) {
        console.error("[variable-store] fetchAllVariablesForProject:", err);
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
        toast.success("Componente creado");
        await get().fetchVariables(data.projectId, data.productId);
        return true;
      } catch (err) {
        console.error("[variable-store] createVariable:", err);
        toast.error("Error al crear componente");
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
        toast.success("Componente actualizado");
        await get().fetchVariables(data.projectId, data.productId);
        return true;
      } catch (err) {
        console.error("[variable-store] updateVariable:", err);
        toast.error("Error al actualizar componente");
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
        toast.success("Componente eliminado");
        await get().fetchVariables(data.projectId, data.productId);
        return true;
      } catch (err) {
        console.error("[variable-store] deleteVariable:", err);
        toast.error("Error al eliminar componente");
        return false;
      }
    },

    reset: () => set({ variables: [], loading: false, error: null }),
  }))
);
