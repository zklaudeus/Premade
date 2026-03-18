import { useBillingStore } from "@/stores/billing-store";
import { useCrewStore } from "@/stores/crew-store";
import { useMockData } from "@/stores/mock-store";
import { useProjectStore } from "@/stores/project-store";
import { useWorkerStore } from "@/stores/worker-store";
import { useEffect, useMemo, useState } from "react";

export const STATUS_CONFIG = {
  unpaid: { label: "Pendiente", className: "bg-gray-100 text-gray-700 border-gray-200" },
  paid: { label: "Pagado", className: "bg-green-50 text-green-700 border-green-200" },
} as const satisfies Record<string, { label: string; className: string }>;

export function usePagosData() {
  const {
    entries,
    loading,
    generating,
    fetchEntries,
    generateMonthlyReport,
    generateWorkerReport,
    updateStatus,
    deleteEntry,
  } = useBillingStore();
  const { projects, fetchProjects } = useProjectStore();
  const { crews, fetchCrews } = useCrewStore();
  const { workers, fetchWorkers } = useWorkerStore();
  const { hasMock, mockData } = useMockData();

  const [crewFilter, setCrewFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // ─── Initial fetch ────────────────────────────────────────
  useEffect(() => {
    fetchProjects();
    fetchCrews();
    fetchWorkers();
  }, [fetchProjects, fetchCrews, fetchWorkers]);

  useEffect(() => {
    const filters: Record<string, string> = {};
    if (crewFilter !== "all") filters.crewId = crewFilter;
    fetchEntries(filters);
  }, [crewFilter, fetchEntries]);

  // ─── Effective data (merge mock) ──────────────────────────
  const effectiveEntries = useMemo(() => {
    const merged = hasMock && mockData ? [...entries, ...mockData.billingEntries] : entries;
    if (statusFilter === "all") return merged;
    return merged.filter((e) => e.status === statusFilter);
  }, [entries, hasMock, mockData, statusFilter]);

  const effectiveCrews = useMemo(
    () => (hasMock && mockData ? [...crews, ...mockData.crews] : crews),
    [crews, hasMock, mockData]
  );

  // ─── Maps ─────────────────────────────────────────────────
  const projectMap = useMemo(() => {
    const all = hasMock && mockData ? [...projects, ...mockData.projects] : projects;
    const m: Record<string, string> = {};
    for (const p of all) m[p.id] = p.name;
    return m;
  }, [projects, hasMock, mockData]);

  const crewMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const c of effectiveCrews) m[c.id] = c.name;
    return m;
  }, [effectiveCrews]);

  const workerMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const w of workers) m[w.id] = w.name;
    return m;
  }, [workers]);

  const totalAmount = useMemo(
    () => effectiveEntries.reduce((s, e) => s + e.totalAmount, 0),
    [effectiveEntries]
  );

  // ─── Refresh helper ───────────────────────────────────────
  function refreshEntries() {
    const filters: Record<string, string> = {};
    if (crewFilter !== "all") filters.crewId = crewFilter;
    fetchEntries(filters);
  }

  return {
    loading,
    entries,
    generating,
    effectiveEntries,
    effectiveCrews,
    workers,
    projectMap,
    crewMap,
    workerMap,
    totalAmount,
    crewFilter,
    setCrewFilter,
    statusFilter,
    setStatusFilter,
    generateMonthlyReport,
    generateWorkerReport,
    updateStatus,
    deleteEntry,
    refreshEntries,
  };
}
