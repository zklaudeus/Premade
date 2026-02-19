import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type {
  Product,
  CreateProductRequest,
  UpdateProductRequest,
} from "@premade/types";
import { callFunction } from "@/lib/firebase/functions";
import { toast } from "sonner";

interface ProductStore {
  products: Product[];
  loading: boolean;
  fetchProducts: (projectId: string) => Promise<void>;
  createProduct: (data: CreateProductRequest) => Promise<boolean>;
  updateProduct: (data: UpdateProductRequest) => Promise<boolean>;
}

export const useProductStore = create<ProductStore>()(
  devtools((set, get) => ({
    products: [],
    loading: false,

    fetchProducts: async (projectId) => {
      set({ loading: true });
      try {
        const response = await callFunction<Product[]>(
          "getProductsByProjectFn",
          { projectId },
        );
        if (response.error) {
          toast.error(response.error);
          return;
        }
        set({ products: response.data ?? [] });
      } catch {
        toast.error("Error al cargar productos");
      } finally {
        set({ loading: false });
      }
    },

    createProduct: async (data) => {
      try {
        const response = await callFunction<Product>(
          "createProductFn",
          data,
        );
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
        const response = await callFunction<Product>(
          "updateProductFn",
          data,
        );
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
  })),
);
