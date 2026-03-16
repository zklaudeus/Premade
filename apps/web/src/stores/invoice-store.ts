import { callFunction } from "@/lib/firebase/functions";
import type { CreateInvoiceRequest, Invoice, InvoiceStatus } from "@premade/types";
import { toast } from "sonner";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface InvoiceStore {
  invoices: Invoice[];
  loading: boolean;
  error: string | null;
  fetchInvoices: (filters?: { projectId?: string }) => Promise<void>;
  createInvoice: (data: CreateInvoiceRequest) => Promise<boolean>;
  updateStatus: (invoiceId: string, status: InvoiceStatus) => Promise<boolean>;
  deleteInvoice: (invoiceId: string) => Promise<boolean>;
  reset: () => void;
}

export const useInvoiceStore = create<InvoiceStore>()(
  devtools((set, get) => ({
    invoices: [],
    loading: false,
    error: null,

    fetchInvoices: async (filters) => {
      set({ loading: true, error: null });
      try {
        const response = await callFunction<Invoice[]>("getInvoicesFn", filters ?? {});
        if (response.error) {
          toast.error(response.error);
          set({ error: response.error });
          return;
        }
        set({ invoices: response.data ?? [] });
      } catch (err) {
        console.error("[invoice-store] fetchInvoices:", err);
        const msg = "Error al cargar facturas";
        toast.error(msg);
        set({ error: msg });
      } finally {
        set({ loading: false });
      }
    },

    createInvoice: async (data) => {
      try {
        const response = await callFunction<Invoice>("createInvoiceFn", data);
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        toast.success("Factura creada");
        await get().fetchInvoices();
        return true;
      } catch (err) {
        console.error("[invoice-store] createInvoice:", err);
        toast.error("Error al crear factura");
        return false;
      }
    },

    updateStatus: async (invoiceId, status) => {
      try {
        const response = await callFunction<Invoice>("updateInvoiceStatusFn", {
          invoiceId,
          status,
        });
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        set((state) => ({
          invoices: state.invoices.map((i) => (i.id === invoiceId ? { ...i, status } : i)),
        }));
        toast.success("Estado actualizado");
        return true;
      } catch (err) {
        console.error("[invoice-store] updateStatus:", err);
        toast.error("Error al actualizar estado");
        return false;
      }
    },

    deleteInvoice: async (invoiceId) => {
      try {
        const response = await callFunction<{ id: string }>("deleteInvoiceFn", { invoiceId });
        if (response.error) {
          toast.error(response.error);
          return false;
        }
        set((state) => ({
          invoices: state.invoices.filter((i) => i.id !== invoiceId),
        }));
        toast.success("Factura eliminada");
        return true;
      } catch (err) {
        console.error("[invoice-store] deleteInvoice:", err);
        toast.error("Error al eliminar factura");
        return false;
      }
    },

    reset: () => set({ invoices: [], loading: false, error: null }),
  }))
);
