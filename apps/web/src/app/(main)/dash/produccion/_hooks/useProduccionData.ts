import { useProductVariableMaps } from "@/lib/hooks/useProductVariableMaps";
import { useCrewStore } from "@/stores/crew-store";
import { useMockData } from "@/stores/mock-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useWorkTypeStore } from "@/stores/work-type-store";
import type { ProductionEntry } from "@premade/types";
import { format, isAfter, parseISO, startOfWeek } from "date-fns";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

export function useProduccionData() {
  const { entries, loading, fetchEntries, updateEntry, deleteEntry } = useProductionStore();
  const { projects, fetchProjects } = useProjectStore();
  const { crews, fetchCrews } = useCrewStore();
  const { workTypes, fetchWorkTypes } = useWorkTypeStore();
  const { hasMock, mockData } = useMockData();
  const searchParams = useSearchParams();

  const [projectFilter, setProjectFilter] = useState("all");
  const [productFilter, setProductFilter] = useState("all");
  const [variableFilter, setVariableFilter] = useState("all");
  const [workTypeFilter, setWorkTypeFilter] = useState("all");
  const [crewFilter, setCrewFilter] = useState(searchParams.get("crew") ?? "all");

  // ─── Initial fetch ────────────────────────────────────────
  useEffect(() => {
    fetchProjects();
    fetchCrews();
    fetchWorkTypes();
  }, [fetchProjects, fetchCrews, fetchWorkTypes]);

  useEffect(() => {
    const filters: Record<string, string> = {};
    if (projectFilter && projectFilter !== "all") filters.projectId = projectFilter;
    fetchEntries(filters);
  }, [projectFilter, fetchEntries]);

  // ─── Maps ─────────────────────────────────────────────────
  const workTypeMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const wt of workTypes) map[wt.id] = wt.name;
    return map;
  }, [workTypes]);

  const entryProjectIds = useMemo(() => entries.map((e) => e.projectId), [entries]);
  const {
    productMap: hookProductMap,
    variableMap: hookVariableMap,
    variableCodeMap: hookVariableCodeMap,
  } = useProductVariableMaps(entryProjectIds);

  // ─── Effective data (merge mock) ──────────────────────────
  const effectiveEntries = useMemo(
    () => (hasMock && mockData ? [...entries, ...mockData.prodEntries] : entries),
    [entries, hasMock, mockData]
  );
  const effectiveProjects = useMemo(
    () => (hasMock && mockData ? [...projects, ...mockData.projects] : projects),
    [projects, hasMock, mockData]
  );
  const effectiveCrews = useMemo(
    () => (hasMock && mockData ? [...crews, ...mockData.crews] : crews),
    [crews, hasMock, mockData]
  );

  const projectMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of effectiveProjects) map[p.id] = p.name;
    return map;
  }, [effectiveProjects]);

  const crewMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of effectiveCrews) map[c.id] = c.name;
    return map;
  }, [effectiveCrews]);

  const effectiveProductMap = useMemo(() => {
    const base = { ...hookProductMap };
    if (hasMock && mockData) {
      for (const [, products] of mockData.productsByProject) {
        for (const p of products) base[p.id] = p.name;
      }
    }
    return base;
  }, [hookProductMap, hasMock, mockData]);

  const effectiveVariableMap = useMemo(() => {
    const base = { ...hookVariableMap };
    if (hasMock && mockData) {
      for (const v of mockData.allVariables) base[v.id] = v.name;
    }
    return base;
  }, [hookVariableMap, hasMock, mockData]);

  const effectiveVariableCodeMap = useMemo(() => {
    const base = { ...hookVariableCodeMap };
    if (hasMock && mockData) {
      for (const v of mockData.allVariables) {
        if (v.code) base[v.id] = v.code;
      }
    }
    return base;
  }, [hookVariableCodeMap, hasMock, mockData]);

  // ─── Cascading filters ────────────────────────────────────
  function handleProjectFilterChange(value: string) {
    setProjectFilter(value);
    setProductFilter("all");
    setVariableFilter("all");
    setWorkTypeFilter("all");
  }

  function handleProductFilterChange(value: string) {
    setProductFilter(value);
    setVariableFilter("all");
    setWorkTypeFilter("all");
  }

  function handleVariableFilterChange(value: string) {
    setVariableFilter(value);
    setWorkTypeFilter("all");
  }

  // ─── 3-level tree: Product → Variable → WorkType ─────────
  const typologyTreeOptions = useMemo(() => {
    const prodToVars: Record<string, Set<string>> = {};
    const pvToWt: Record<string, Set<string>> = {};

    for (const e of effectiveEntries) {
      if (projectFilter !== "all" && e.projectId !== projectFilter) continue;
      if (crewFilter !== "all" && e.crewId !== crewFilter) continue;

      if (!prodToVars[e.productId]) prodToVars[e.productId] = new Set();
      prodToVars[e.productId]!.add(e.variableId);

      const pvKey = `${e.productId}:${e.variableId}`;
      if (!pvToWt[pvKey]) pvToWt[pvKey] = new Set();
      pvToWt[pvKey]!.add(e.workTypeId);
    }

    return Object.entries(prodToVars)
      .map(([prodId, varIds]) => ({
        id: prodId,
        label: effectiveProductMap[prodId] ?? prodId,
        children: {
          filterKey: "variable",
          options: [...varIds]
            .map((varId) => ({
              id: varId,
              label: effectiveVariableCodeMap[varId]
                ? `${effectiveVariableMap[varId] ?? varId} ${effectiveVariableCodeMap[varId]}`
                : (effectiveVariableMap[varId] ?? varId),
              children: {
                filterKey: "workType",
                options: [...(pvToWt[`${prodId}:${varId}`] ?? [])]
                  .map((wtId) => ({ id: wtId, label: workTypeMap[wtId] ?? wtId }))
                  .sort((a, b) => a.label.localeCompare(b.label)),
              },
            }))
            .sort((a, b) => a.label.localeCompare(b.label)),
        },
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [
    effectiveEntries,
    projectFilter,
    crewFilter,
    effectiveProductMap,
    effectiveVariableMap,
    effectiveVariableCodeMap,
    workTypeMap,
  ]);

  const allVariableOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const e of effectiveEntries) ids.add(e.variableId);
    return [...ids]
      .map((id) => ({
        id,
        label: effectiveVariableCodeMap[id]
          ? `${effectiveVariableMap[id] ?? id} ${effectiveVariableCodeMap[id]}`
          : (effectiveVariableMap[id] ?? id),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [effectiveEntries, effectiveVariableMap, effectiveVariableCodeMap]);

  const allWorkTypeOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const e of effectiveEntries) ids.add(e.workTypeId);
    return [...ids]
      .map((id) => ({ id, label: workTypeMap[id] ?? id }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [effectiveEntries, workTypeMap]);

  const crewOptions = useMemo(
    () =>
      effectiveCrews
        .map((c) => ({ id: c.id, label: c.name }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [effectiveCrews]
  );

  // ─── Filtered entries ─────────────────────────────────────
  const clientFilteredEntries = useMemo(
    () =>
      effectiveEntries.filter((e) => {
        if (productFilter !== "all" && e.productId !== productFilter) return false;
        if (variableFilter !== "all" && e.variableId !== variableFilter) return false;
        if (workTypeFilter !== "all" && e.workTypeId !== workTypeFilter) return false;
        if (crewFilter !== "all" && e.crewId !== crewFilter) return false;
        return true;
      }),
    [effectiveEntries, productFilter, variableFilter, workTypeFilter, crewFilter]
  );

  // ─── KPIs ─────────────────────────────────────────────────
  const today = format(new Date(), "yyyy-MM-dd");
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });

  const kpis = useMemo(() => {
    let todayTotal = 0;
    let weekTotal = 0;
    let allTotal = 0;
    for (const entry of clientFilteredEntries) {
      allTotal += entry.quantity;
      if (entry.date === today) todayTotal += entry.quantity;
      try {
        const d = parseISO(entry.date);
        if (isAfter(d, weekStart) || entry.date === format(weekStart, "yyyy-MM-dd"))
          weekTotal += entry.quantity;
      } catch {
        /* skip */
      }
    }
    return { todayTotal, weekTotal, allTotal, totalEntries: clientFilteredEntries.length };
  }, [clientFilteredEntries, today, weekStart]);

  // ─── Search filter ────────────────────────────────────────
  const searchFilterFn = useCallback(
    (row: { original: ProductionEntry }, _columnId: string, filterValue: string) => {
      const q = filterValue.toLowerCase();
      const e = row.original;
      return [
        e.date,
        projectMap[e.projectId] ?? e.projectId,
        crewMap[e.crewId] ?? e.crewId,
        effectiveProductMap[e.productId] ?? e.productId,
        effectiveVariableMap[e.variableId] ?? e.variableId,
        effectiveVariableCodeMap[e.variableId] ?? "",
        workTypeMap[e.workTypeId] ?? "",
        String(e.quantity),
      ].some((f) => f.toLowerCase().includes(q));
    },
    [
      projectMap,
      crewMap,
      effectiveProductMap,
      effectiveVariableMap,
      effectiveVariableCodeMap,
      workTypeMap,
    ]
  );

  // ─── Refresh helper ───────────────────────────────────────
  function handleRefresh() {
    const filters: Record<string, string> = {};
    if (projectFilter && projectFilter !== "all") filters.projectId = projectFilter;
    fetchEntries(filters);
  }

  return {
    // Loading
    loading,
    entries,
    // Effective data
    effectiveProjects,
    clientFilteredEntries,
    // Maps
    projectMap,
    crewMap,
    effectiveProductMap,
    effectiveVariableMap,
    effectiveVariableCodeMap,
    workTypeMap,
    // KPIs
    kpis,
    // Filters
    projectFilter,
    handleProjectFilterChange,
    productFilter,
    handleProductFilterChange,
    variableFilter,
    handleVariableFilterChange,
    workTypeFilter,
    setWorkTypeFilter,
    crewFilter,
    setCrewFilter,
    // Filter options
    typologyTreeOptions,
    allVariableOptions,
    allWorkTypeOptions,
    crewOptions,
    // Search
    searchFilterFn,
    // Actions
    updateEntry,
    deleteEntry,
    handleRefresh,
    // Raw data for edit dialog
    workTypes,
    crews,
  };
}
