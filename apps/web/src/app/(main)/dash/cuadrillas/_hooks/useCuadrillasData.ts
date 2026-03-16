import { type AnalyticsPeriod, filterByPeriod } from "@/components/PeriodFilter";
import { callFunction } from "@/lib/firebase/functions";
import { useCrewStore } from "@/stores/crew-store";
import { useMockData } from "@/stores/mock-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useWorkTypeStore } from "@/stores/work-type-store";
import type { Product, Variable } from "@premade/types";
import { useCallback, useEffect, useMemo, useState } from "react";

export type VariableWithContext = Variable & { projectId: string; productId: string };

export function useCuadrillasData() {
  const { projects, fetchProjects } = useProjectStore();
  const { crews, loading: crewsLoading, fetchCrews, createCrew } = useCrewStore();
  const {
    workTypes,
    loading: workTypesLoading,
    fetchWorkTypes,
    updateWorkType,
  } = useWorkTypeStore();
  const { entries: prodEntries, fetchEntries: fetchProdEntries } = useProductionStore();
  const { hasMock, mockData } = useMockData();

  const [allProducts, setAllProducts] = useState<Map<string, Product[]>>(new Map());
  const [allVariables, setAllVariables] = useState<VariableWithContext[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [periodKpi, setPeriodKpi] = useState<AnalyticsPeriod>("30d");

  // ─── Initial fetch ────────────────────────────────────────
  useEffect(() => {
    fetchProjects();
    fetchCrews();
    fetchWorkTypes();
    fetchProdEntries({});
  }, [fetchProjects, fetchCrews, fetchWorkTypes, fetchProdEntries]);

  // ─── Cross-project products & variables ───────────────────
  const loadAllData = useCallback(async () => {
    if (projects.length === 0) return;
    setDataLoading(true);
    try {
      const prodMap = new Map<string, Product[]>();
      const vars: VariableWithContext[] = [];

      const productResults = await Promise.all(
        projects.map((p) =>
          callFunction<Product[]>("getProductsByProjectFn", { projectId: p.id }).then((r) => ({
            projectId: p.id,
            products: r.data ?? [],
          }))
        )
      );
      for (const { projectId, products } of productResults) prodMap.set(projectId, products);

      const varRequests: { projectId: string; productId: string }[] = [];
      for (const { projectId, products } of productResults)
        for (const product of products) varRequests.push({ projectId, productId: product.id });

      const varResults = await Promise.all(
        varRequests.map((req) =>
          callFunction<Variable[]>("getVariablesByProductFn", req).then((r) => ({
            ...req,
            variables: r.data ?? [],
          }))
        )
      );
      for (const { projectId, productId, variables } of varResults)
        for (const v of variables) vars.push({ ...v, projectId, productId });

      setAllProducts(prodMap);
      setAllVariables(vars);
    } catch (err) {
      console.error("Error loading products/variables:", err);
    } finally {
      setDataLoading(false);
    }
  }, [projects]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // ─── Effective data (merge mock) ──────────────────────────
  const effectiveCrews = useMemo(
    () => (hasMock && mockData ? [...crews, ...mockData.crews] : crews),
    [crews, hasMock, mockData]
  );
  const effectiveWorkTypes = useMemo(
    () => (hasMock && mockData ? [...workTypes, ...mockData.workTypes] : workTypes),
    [workTypes, hasMock, mockData]
  );
  const effectiveProd = useMemo(
    () => (hasMock && mockData ? [...prodEntries, ...mockData.prodEntries] : prodEntries),
    [prodEntries, hasMock, mockData]
  );
  const effectiveVariables = useMemo(
    () => (hasMock && mockData ? [...allVariables, ...mockData.allVariables] : allVariables),
    [allVariables, hasMock, mockData]
  );

  // ─── Lookup maps ──────────────────────────────────────────
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects]);
  const workTypeMap = useMemo(
    () => new Map(effectiveWorkTypes.map((w) => [w.id, w.name])),
    [effectiveWorkTypes]
  );
  const workTypeRateMap = useMemo(
    () => new Map(effectiveWorkTypes.map((w) => [w.id, w.ratePerM2 ?? 0])),
    [effectiveWorkTypes]
  );
  const productMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const [, products] of allProducts) for (const p of products) m.set(p.id, p.name);
    return m;
  }, [allProducts]);

  // ─── Var maps ─────────────────────────────────────────────
  const varWorkTypeMap = useMemo(
    () => new Map(effectiveVariables.map((v) => [v.id, v.workTypeIds ?? []])),
    [effectiveVariables]
  );
  const varM2Map = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of effectiveVariables) m.set(v.id, v.m2 ?? 0);
    return m;
  }, [effectiveVariables]);

  // ─── Filtered by period ───────────────────────────────────
  const filteredProd = useMemo(
    () => filterByPeriod(effectiveProd, periodKpi),
    [effectiveProd, periodKpi]
  );

  // ─── Work type stats ──────────────────────────────────────
  const prodByWorkType = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filteredProd) {
      const wtIds = varWorkTypeMap.get(e.variableId) ?? [];
      if (wtIds.length === 0) {
        const key = e.workTypeId || "sin-tipo";
        map.set(key, (map.get(key) ?? 0) + e.quantity);
      } else {
        for (const wtId of wtIds) map.set(wtId, (map.get(wtId) ?? 0) + e.quantity);
      }
    }
    return map;
  }, [filteredProd, varWorkTypeMap]);

  const m2ByWorkType = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filteredProd) {
      const m2 = varM2Map.get(e.variableId) ?? 0;
      if (m2 === 0) continue;
      const wtIds = varWorkTypeMap.get(e.variableId) ?? [];
      if (wtIds.length === 0) {
        const key = e.workTypeId || "sin-tipo";
        map.set(key, (map.get(key) ?? 0) + e.quantity * m2);
      } else {
        for (const wtId of wtIds) map.set(wtId, (map.get(wtId) ?? 0) + e.quantity * m2);
      }
    }
    return map;
  }, [filteredProd, varWorkTypeMap, varM2Map]);

  // ─── KPI totals ───────────────────────────────────────────
  const totalProduced = filteredProd.reduce((s, e) => s + e.quantity, 0);

  const totalM2 = useMemo(() => {
    let total = 0;
    for (const e of filteredProd) {
      total += e.quantity * (varM2Map.get(e.variableId) ?? 0);
    }
    return Math.round(total * 10) / 10;
  }, [filteredProd, varM2Map]);

  const totalPayment = useMemo(() => {
    let total = 0;
    for (const e of filteredProd) {
      const m2 = varM2Map.get(e.variableId) ?? 0;
      if (m2 === 0) continue;
      const wtId = e.workTypeId ?? varWorkTypeMap.get(e.variableId)?.[0];
      if (!wtId) continue;
      const rate = workTypeRateMap.get(wtId) ?? 0;
      total += e.quantity * m2 * rate;
    }
    return Math.round(total);
  }, [filteredProd, varM2Map, varWorkTypeMap, workTypeRateMap]);

  return {
    crewsLoading,
    workTypesLoading,
    dataLoading,
    effectiveCrews,
    effectiveWorkTypes,
    effectiveProd,
    filteredProd,
    effectiveVariables,
    projectMap,
    productMap,
    workTypeMap,
    workTypeRateMap,
    varWorkTypeMap,
    periodKpi,
    setPeriodKpi,
    prodByWorkType,
    m2ByWorkType,
    totalProduced,
    totalM2,
    totalPayment,
    createCrew,
    updateWorkType,
    varM2Map,
  };
}
