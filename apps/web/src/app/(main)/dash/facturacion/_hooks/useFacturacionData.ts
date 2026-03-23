import { callFunction } from "@/lib/firebase/functions";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useInvoiceStore } from "@/stores/invoice-store";
import { useProjectStore } from "@/stores/project-store";
import type { DispatchEntry, InvoiceStatus, Product, Variable } from "@premade/types";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

/** Normalize legacy statuses (draft/sent) to the new model */
export function resolveStatus(status: string): InvoiceStatus {
  if (status === "paid") return "paid";
  return "unpaid";
}

export const STATUS_CONFIG: Record<InvoiceStatus, { label: string; className: string }> = {
  paid: { label: "Pagada", className: "bg-green-50 text-green-700 border-green-200" },
  unpaid: { label: "Pendiente", className: "bg-gray-50 text-gray-700 border-gray-200" },
};

export function useFacturacionData() {
  const { invoices, loading, fetchInvoices, createInvoice, updateStatus, deleteInvoice } =
    useInvoiceStore();
  const { projects, fetchProjects } = useProjectStore();
  const { dashEntries: dispatchEntries, fetchDashEntries: fetchDispatch } = useDispatchStore();

  const [projectFilter, setProjectFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [variableMap, setVariableMap] = useState<
    Record<string, { name: string; code: string; price: number }>
  >({});
  const [productNameMap, setProductNameMap] = useState<Record<string, string>>({});

  // ─── Initial fetch ────────────────────────────────────────
  useEffect(() => {
    fetchProjects();
    fetchInvoices();
    fetchDispatch();
  }, [fetchProjects, fetchInvoices, fetchDispatch]);

  // ─── Lookup maps ──────────────────────────────────────────
  const projectMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of projects) map[p.id] = p.name;
    return map;
  }, [projects]);

  // ─── Variable data for price resolution ───────────────────
  const loadVariableData = useCallback(async () => {
    const projectIds = [...new Set(dispatchEntries.map((e) => e.projectId))];
    const vMap: Record<string, { name: string; code: string; price: number }> = {};
    const pMap: Record<string, string> = {};
    try {
      const productResults = await Promise.all(
        projectIds.map((pid) =>
          callFunction<Product[]>("getProductsByProjectFn", { projectId: pid }).then((r) => ({
            projectId: pid,
            products: r.data ?? [],
          }))
        )
      );
      const varRequests: Array<{ projectId: string; productId: string }> = [];
      for (const { projectId, products } of productResults) {
        for (const p of products) {
          pMap[p.id] = p.name;
          varRequests.push({ projectId, productId: p.id });
        }
      }
      const varResults = await Promise.all(
        varRequests.map((req) =>
          callFunction<Variable[]>("getVariablesByProductFn", req).then((r) => r.data ?? [])
        )
      );
      for (const vars of varResults) {
        for (const v of vars)
          vMap[v.id] = { name: v.name, code: v.code ?? "", price: v.price ?? 0 };
      }
    } catch (err) {
      console.error("[facturacion] loadVariableData:", err);
      toast.error("Error al cargar datos de variables");
    }
    setVariableMap(vMap);
    setProductNameMap(pMap);
  }, [dispatchEntries]);

  useEffect(() => {
    if (dispatchEntries.length > 0) loadVariableData();
  }, [dispatchEntries.length, loadVariableData]);

  // ─── Uninvoiced guides ────────────────────────────────────
  const uninvoicedEntries = useMemo(
    () => dispatchEntries.filter((e) => !e.invoiced && e.guideNumber),
    [dispatchEntries]
  );

  const groupedByGuide = useMemo(() => {
    const map = new Map<string, DispatchEntry[]>();
    for (const e of uninvoicedEntries) {
      const key = e.guideNumber ?? e.id;
      const arr = map.get(key) ?? [];
      arr.push(e);
      map.set(key, arr);
    }
    return map;
  }, [uninvoicedEntries]);

  // ─── Filtered + KPIs ─────────────────────────────────────
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (projectFilter !== "all" && inv.projectId !== projectFilter) return false;
      if (statusFilter !== "all" && resolveStatus(inv.status) !== statusFilter) return false;
      return true;
    });
  }, [invoices, projectFilter, statusFilter]);

  const kpis = useMemo(() => {
    let total = 0;
    let paid = 0;
    let pending = 0;
    for (const inv of filteredInvoices) {
      total += inv.total;
      if (resolveStatus(inv.status) === "paid") paid += inv.total;
      else pending += inv.total;
    }
    return { total, paid, pending, count: filteredInvoices.length };
  }, [filteredInvoices]);

  return {
    // Loading
    loading,
    // Core data
    invoices,
    projects,
    filteredInvoices,
    dispatchEntries,
    // Maps
    projectMap,
    variableMap,
    productNameMap,
    // Uninvoiced
    groupedByGuide,
    // KPIs
    kpis,
    // Filters
    projectFilter,
    setProjectFilter,
    statusFilter,
    setStatusFilter,
    // Actions
    createInvoice,
    updateStatus,
    deleteInvoice,
    fetchDispatch,
  };
}
