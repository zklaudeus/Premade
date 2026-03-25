import { useProductVariableMaps } from "@/lib/hooks/useProductVariableMaps";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useMockData } from "@/stores/mock-store";
import { useProjectStore } from "@/stores/project-store";
import type { DispatchEntry } from "@premade/types";
import { format, isAfter, parseISO, startOfWeek } from "date-fns";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

export function useDespachosData() {
  const { entries, loading, fetchEntries, updateEntry, deleteEntry } = useDispatchStore();
  const { projects, fetchProjects } = useProjectStore();
  const { hasMock, mockData } = useMockData();
  const searchParams = useSearchParams();

  const guidesParam = searchParams.get("guides");
  const guideFilter = useMemo(
    () =>
      guidesParam ? new Set(guidesParam.split(",").map((g) => decodeURIComponent(g.trim()))) : null,
    [guidesParam]
  );

  const [projectFilter, setProjectFilter] = useState("all");
  const [productFilter, setProductFilter] = useState("all");
  const [variableFilter, setVariableFilter] = useState("all");

  // ─── Initial fetch ────────────────────────────────────────
  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    const filters: Record<string, string> = {};
    if (projectFilter && projectFilter !== "all") filters.projectId = projectFilter;
    fetchEntries(filters);
  }, [projectFilter, fetchEntries]);

  // ─── Maps ─────────────────────────────────────────────────
  const entryProjectIds = useMemo(() => entries.map((e) => e.projectId), [entries]);
  const {
    productMap: hookProductMap,
    variableMap: hookVariableMap,
    variableCodeMap: hookVariableCodeMap,
    variablePriceMap: hookVariablePriceMap,
  } = useProductVariableMaps(entryProjectIds);

  const effectiveEntries = useMemo(
    () => (hasMock && mockData ? [...entries, ...mockData.dispEntries] : entries),
    [entries, hasMock, mockData]
  );
  const effectiveProjects = useMemo(
    () => (hasMock && mockData ? [...projects, ...mockData.projects] : projects),
    [projects, hasMock, mockData]
  );

  const projectMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of effectiveProjects) map[p.id] = p.name;
    return map;
  }, [effectiveProjects]);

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

  const effectiveVariablePriceMap = useMemo(() => {
    const base = { ...hookVariablePriceMap };
    if (hasMock && mockData) {
      for (const v of mockData.allVariables) {
        if (v.price) base[v.id] = v.price;
      }
    }
    return base;
  }, [hookVariablePriceMap, hasMock, mockData]);

  // ─── Cascading filters ────────────────────────────────────
  function handleProjectFilterChange(value: string) {
    setProjectFilter(value);
    setProductFilter("all");
    setVariableFilter("all");
  }

  function handleProductFilterChange(value: string) {
    setProductFilter(value);
    setVariableFilter("all");
  }

  const productOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const e of effectiveEntries) {
      if (projectFilter !== "all" && e.projectId !== projectFilter) continue;
      ids.add(e.productId);
    }
    return [...ids]
      .map((id) => ({ id, label: effectiveProductMap[id] ?? id }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [effectiveEntries, projectFilter, effectiveProductMap]);

  const variableOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const e of effectiveEntries) {
      if (projectFilter !== "all" && e.projectId !== projectFilter) continue;
      if (productFilter !== "all" && e.productId !== productFilter) continue;
      ids.add(e.variableId);
    }
    return [...ids]
      .map((id) => ({
        id,
        label: effectiveVariableCodeMap[id]
          ? `${effectiveVariableMap[id] ?? id} ${effectiveVariableCodeMap[id]}`
          : (effectiveVariableMap[id] ?? id),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [
    effectiveEntries,
    projectFilter,
    productFilter,
    effectiveVariableMap,
    effectiveVariableCodeMap,
  ]);

  // ─── Filtered entries ─────────────────────────────────────
  const clientFilteredEntries = useMemo(
    () =>
      effectiveEntries.filter((e) => {
        if (guideFilter && (!e.guideNumber || !guideFilter.has(e.guideNumber))) return false;
        if (productFilter !== "all" && e.productId !== productFilter) return false;
        if (variableFilter !== "all" && e.variableId !== variableFilter) return false;
        return true;
      }),
    [effectiveEntries, productFilter, variableFilter, guideFilter]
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
    return { todayTotal, weekTotal, allTotal };
  }, [clientFilteredEntries, today, weekStart]);

  // ─── Search filter ────────────────────────────────────────
  const searchFilterFn = useCallback(
    (row: { original: DispatchEntry }, _columnId: string, filterValue: string) => {
      const q = filterValue.toLowerCase();
      const e = row.original;
      return [
        e.date,
        projectMap[e.projectId] ?? e.projectId,
        effectiveProductMap[e.productId] ?? e.productId,
        effectiveVariableMap[e.variableId] ?? e.variableId,
        effectiveVariableCodeMap[e.variableId] ?? "",
        String(e.quantity),
        e.destination ?? "",
        e.guideNumber ?? "",
      ].some((f) => f.toLowerCase().includes(q));
    },
    [projectMap, effectiveProductMap, effectiveVariableMap, effectiveVariableCodeMap]
  );

  // ─── Refresh helper ───────────────────────────────────────
  function handleRefresh() {
    const filters: Record<string, string> = {};
    if (projectFilter && projectFilter !== "all") filters.projectId = projectFilter;
    fetchEntries(filters);
  }

  return {
    loading,
    entries,
    effectiveProjects,
    clientFilteredEntries,
    projectMap,
    effectiveProductMap,
    effectiveVariableMap,
    effectiveVariableCodeMap,
    effectiveVariablePriceMap,
    kpis,
    guideFilter,
    projectFilter,
    handleProjectFilterChange,
    productFilter,
    handleProductFilterChange,
    variableFilter,
    setVariableFilter,
    productOptions,
    variableOptions,
    searchFilterFn,
    updateEntry,
    deleteEntry,
    handleRefresh,
  };
}
