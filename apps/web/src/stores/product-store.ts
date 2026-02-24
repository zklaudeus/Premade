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
  createProduct: (data: CreateProductRequest) => Promise<boolean>;
  updateProduct: (data: UpdateProductRequest) => Promise<boolean>;
  deleteProduct: (projectId: string, productId: string) => Promise<boolean>;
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
      } catch {
        const msg = "Error al cargar productos";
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
          return false;
        }
        toast.success("Producto creado");
        await get().fetchProducts(data.projectId);
        return true;
      } catch {
        toast.error("Error al crear producto");
        return false;
      }
    },

    updateProduct: async (data) => {
      try {
        const response = await callFunction<Product>("updateProductFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Producto actualizado");
        await get().fetchProducts(data.projectId);
        return true;
      } catch {
        toast.error("Error al actualizar producto");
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
        toast.success("Producto eliminado");
        await get().fetchProducts(projectId);
        return true;
      } catch {
        toast.error("Error al eliminar producto");
        return false;
      }
    },
  }))
);
