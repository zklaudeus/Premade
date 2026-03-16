import { callFunction } from "@/lib/firebase/functions";
import type { CreateProductRequest, Product, UpdateProductRequest } from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface ProductStore {
  products: Product[];
  loading: boolean;
  error: string | null;
  fetchProducts: (projectId: string) => Promise<void>;
  createProduct: (data: CreateProductRequest) => Promise<string | null>;
  updateProduct: (data: UpdateProductRequest) => Promise<boolean>;
  deleteProduct: (projectId: string, productId: string) => Promise<boolean>;
  reset: () => void;
}

export const useProductStore = create<ProductStore>()(
  devtools((set, get) => ({
    products: [],
    loading: false,
    error: null,

    fetchProducts: async (projectId) => {
      set({ loading: true, error: null });
      try {
        const response = await callFunction<Product[]>("getProductsByProjectFn", { projectId });
        if (response.error) {
          toast.error(response.error);
          set({ error: response.error });
          return;
        }
        set({ products: response.data ?? [] });
      } catch (err) {
        console.error("[product-store] fetchProducts:", err);
        const msg = "Error al cargar tipologías";
        toast.error(msg);
        set({ error: msg });
      } finally {
        set({ loading: false });
      }
    },

    createProduct: async (data) => {
      try {
        const response = await callFunction<Product>("createProductFn", data);
        if (response.error) {
          toast.error(response.error);
          return null;
        }
        toast.success("Tipología creada");
        await get().fetchProducts(data.projectId);
        return response.data?.id ?? null;
      } catch (err) {
        console.error("[product-store] createProduct:", err);
        toast.error("Error al crear tipología");
        return null;
      }
    },

    updateProduct: async (data) => {
      try {
        const response = await callFunction<Product>("updateProductFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Tipología actualizada");
        await get().fetchProducts(data.projectId);
        return true;
      } catch (err) {
        console.error("[product-store] updateProduct:", err);
        toast.error("Error al actualizar tipología");
        return false;
      }
    },

    deleteProduct: async (projectId, productId) => {
      try {
        const response = await callFunction<{ success: boolean }>("deleteProductFn", {
          projectId,
          productId,
        });
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Tipología eliminada");
        await get().fetchProducts(projectId);
        return true;
      } catch (err) {
        console.error("[product-store] deleteProduct:", err);
        toast.error("Error al eliminar tipología");
        return false;
      }
    },

    reset: () => set({ products: [], loading: false, error: null }),
  }))
);
