import type { DayActivity } from "@/components/Calendar";
import { type AnalyticsPeriod, filterByPeriod } from "@/components/PeriodFilter";
import { callFunction } from "@/lib/firebase/functions";
import { computeEffectiveProdByVar } from "@/lib/kpi-calculations";
import { useCrewStore } from "@/stores/crew-store";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useMockData } from "@/stores/mock-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useWorkTypeStore } from "@/stores/work-type-store";
import type { Product, Variable } from "@premade/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type VariableWithContext = Variable & { projectId: string; productId: string };

export interface CasasFabricadasRow {
  projectId: string;
  projectName: string;
  productId: string;
  productName: string;
  objective: number;
  casasFabricadas: number;
  porcentaje: number;
}

export function useDashboardData() {
  const { projects, loading: projectsLoading, fetchProjects } = useProjectStore();
  const { crews, loading: crewsLoading, fetchCrews, createCrew } = useCrewStore();
  const {
    workTypes,
    loading: workTypesLoading,
    fetchWorkTypes,
    updateWorkType,
  } = useWorkTypeStore();
  const {
    dashEntries: prodEntries,
    dashLoading: prodLoading,
    fetchDashEntries: fetchProdEntries,
  } = useProductionStore();
  const {
    dashEntries: dispEntries,
    dashLoading: dispLoading,
    fetchDashEntries: fetchDispEntries,
  } = useDispatchStore();
  const { useMock, mockData, hasMock, toggleMock, isDev } = useMockData();

  const [allProducts, setAllProducts] = useState<Map<string, Product[]>>(new Map());
  const [allVariables, setAllVariables] = useState<VariableWithContext[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [periodKpi, setPeriodKpi] = useState<AnalyticsPeriod>("30d");

  // ─── Initial fetch ────────────────────────────────────────
  useEffect(() => {
    fetchProjects();
    fetchCrews();
    fetchWorkTypes();
    fetchProdEntries();
    fetchDispEntries();
  }, [fetchProjects, fetchCrews, fetchWorkTypes, fetchProdEntries, fetchDispEntries]);

  // ─── Cross-project products & variables ───────────────────
  const loadIdRef = useRef(0);
  const loadAllData = useCallback(async () => {
    if (projects.length === 0) {
      setDataLoading(false);
      return;
    }
    const id = ++loadIdRef.current;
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
      if (id !== loadIdRef.current) return; // stale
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
      if (id !== loadIdRef.current) return; // stale
      for (const { projectId, productId, variables } of varResults)
        for (const v of variables) vars.push({ ...v, projectId, productId });

      setAllProducts(prodMap);
      setAllVariables(vars);
    } catch (err) {
      console.error("Error loading products/variables:", err);
    } finally {
      if (id === loadIdRef.current) setDataLoading(false);
    }
  }, [projects]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Debounce focus listener — avoid heavy refetches on rapid focus/blur
  const lastFocusFetchRef = useRef(0);
  useEffect(() => {
    const onFocus = () => {
      const now = Date.now();
      if (now - lastFocusFetchRef.current > 30_000) {
        lastFocusFetchRef.current = now;
        loadAllData();
      }
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadAllData]);

  // ─── Effective data (merge mock) ──────────────────────────
  const effectiveProjects = useMemo(
    () => (hasMock && mockData ? [...projects, ...mockData.projects] : projects),
    [projects, hasMock, mockData]
  );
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
  const effectiveDisp = useMemo(
    () => (hasMock && mockData ? [...dispEntries, ...mockData.dispEntries] : dispEntries),
    [dispEntries, hasMock, mockData]
  );
  const effectiveProducts = useMemo(() => {
    if (!hasMock || !mockData) return allProducts;
    const merged = new Map(allProducts);
    for (const [k, v] of mockData.productsByProject)
      merged.set(k, [...(merged.get(k) ?? []), ...v]);
    return merged;
  }, [allProducts, hasMock, mockData]);
  const effectiveVariables = useMemo(
    () => (hasMock && mockData ? [...allVariables, ...mockData.allVariables] : allVariables),
    [allVariables, hasMock, mockData]
  );

  // ─── Lookup maps ──────────────────────────────────────────
  const crewMap = useMemo(
    () => new Map(effectiveCrews.map((c) => [c.id, c.name])),
    [effectiveCrews]
  );
  const projectMap = useMemo(
    () => new Map(effectiveProjects.map((p) => [p.id, p.name])),
    [effectiveProjects]
  );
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
    for (const [, products] of effectiveProducts) for (const p of products) m.set(p.id, p.name);
    return m;
  }, [effectiveProducts]);
  const variableMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const v of effectiveVariables) m.set(v.id, v.name);
    return m;
  }, [effectiveVariables]);
  const variableCodeMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const v of effectiveVariables) {
      if (v.code) m.set(v.id, v.code);
    }
    return m;
  }, [effectiveVariables]);

  // ─── Calendar ─────────────────────────────────────────────
  const activityDates = useMemo(() => {
    const dates = new Set<string>();
    for (const e of effectiveProd) dates.add(e.date);
    for (const e of effectiveDisp) dates.add(e.date);
    return dates;
  }, [effectiveProd, effectiveDisp]);

  const dayActivityMap = useMemo(() => {
    const map = new Map<string, DayActivity>();
    for (const e of effectiveProd) {
      const cur = map.get(e.date) ?? { production: 0, dispatch: 0 };
      cur.production += e.quantity;
      map.set(e.date, cur);
    }
    for (const e of effectiveDisp) {
      const cur = map.get(e.date) ?? { production: 0, dispatch: 0 };
      cur.dispatch += e.quantity;
      map.set(e.date, cur);
    }
    return map;
  }, [effectiveProd, effectiveDisp]);

  // ─── KPI computations (filtered by periodKpi) ────────────
  const filteredProdKpi = useMemo(
    () => filterByPeriod(effectiveProd, periodKpi),
    [effectiveProd, periodKpi]
  );
  const filteredDispKpi = useMemo(
    () => filterByPeriod(effectiveDisp, periodKpi),
    [effectiveDisp, periodKpi]
  );

  const flatProducts = useMemo(
    () => Array.from(effectiveProducts.values()).flat(),
    [effectiveProducts]
  );
  const activeProjects = useMemo(
    () => effectiveProjects.filter((p) => p.status === "active"),
    [effectiveProjects]
  );
  const totalProd = filteredProdKpi.reduce((s, e) => s + e.quantity, 0);
  const totalDisp = filteredDispKpi.reduce((s, e) => s + e.quantity, 0);
  const totalObjective = flatProducts.reduce((s, p) => s + p.quantity, 0);

  const varM2Map = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of effectiveVariables) m.set(v.id, v.m2 ?? 0);
    return m;
  }, [effectiveVariables]);
  const totalM2Prod = filteredProdKpi.reduce(
    (s, e) => s + e.quantity * (varM2Map.get(e.variableId) ?? 0),
    0
  );
  const totalM2Disp = filteredDispKpi.reduce(
    (s, e) => s + e.quantity * (varM2Map.get(e.variableId) ?? 0),
    0
  );

  const totalFabCost = useMemo(() => {
    let total = 0;
    for (const [projectId, products] of effectiveProducts) {
      for (const product of products) {
        const pVars = effectiveVariables.filter(
          (v) => v.productId === product.id && v.projectId === projectId
        );
        total +=
          (product.costPerM2 ?? 0) *
          pVars.reduce((s, v) => s + (v.m2 ?? 0) * v.requiredPerUnit, 0) *
          product.quantity;
      }
    }
    return total;
  }, [effectiveProducts, effectiveVariables]);

  const varPriceMap = useMemo(() => {
    const m = new Map<string, number>();
    const pp = new Map<string, number>();
    for (const [, prods] of effectiveProducts)
      for (const p of prods) if (p.price) pp.set(p.id, p.price);
    for (const v of effectiveVariables) m.set(v.id, v.price ?? pp.get(v.productId) ?? 0);
    return m;
  }, [effectiveVariables, effectiveProducts]);

  const invoicedDisp = filteredDispKpi.filter((e) => e.invoiced);
  const totalInvoicedQty = invoicedDisp.reduce((s, e) => s + e.quantity, 0);
  const totalInvoicedValue = invoicedDisp.reduce(
    (s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0),
    0
  );
  const totalDispValue = filteredDispKpi.reduce(
    (s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0),
    0
  );

  // ─── Work type stats ──────────────────────────────────────
  const varWorkTypeMapEffective = useMemo(
    () => new Map(effectiveVariables.map((v) => [v.id, v.workTypeIds ?? []])),
    [effectiveVariables]
  );

  const prodByWorkType = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filteredProdKpi) {
      const wtIds = varWorkTypeMapEffective.get(e.variableId) ?? [];
      if (wtIds.length === 0) {
        const key = e.workTypeId || "sin-tipo";
        map.set(key, (map.get(key) ?? 0) + e.quantity);
      } else {
        for (const wtId of wtIds) map.set(wtId, (map.get(wtId) ?? 0) + e.quantity);
      }
    }
    return map;
  }, [filteredProdKpi, varWorkTypeMapEffective]);

  const m2ByWorkType = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filteredProdKpi) {
      const m2 = varM2Map.get(e.variableId) ?? 0;
      if (m2 === 0) continue;
      const wtIds = varWorkTypeMapEffective.get(e.variableId) ?? [];
      if (wtIds.length === 0) {
        const key = e.workTypeId || "sin-tipo";
        map.set(key, (map.get(key) ?? 0) + e.quantity * m2);
      } else {
        for (const wtId of wtIds) map.set(wtId, (map.get(wtId) ?? 0) + e.quantity * m2);
      }
    }
    return map;
  }, [filteredProdKpi, varWorkTypeMapEffective, varM2Map]);

  // ─── Casas fabricadas ─────────────────────────────────────
  // Tipologías fabricadas uses ALL-TIME production (not period-filtered)
  // A tipología is "fabricated" only when ALL its components meet the requirement
  const casasFabricadas = useMemo(() => {
    const prodByVar = computeEffectiveProdByVar(effectiveProd, varWorkTypeMapEffective);

    const rows: CasasFabricadasRow[] = [];
    for (const [projectId, products] of effectiveProducts) {
      const projName = projectMap.get(projectId) ?? projectId;
      for (const product of products) {
        const pVars = effectiveVariables.filter(
          (v) => v.projectId === projectId && v.productId === product.id && v.kind !== "material"
        );
        if (pVars.length === 0) continue;
        let minCasas = Number.POSITIVE_INFINITY;
        for (const v of pVars) {
          const produced = prodByVar.get(v.id) ?? 0;
          minCasas = Math.min(
            minCasas,
            v.requiredPerUnit > 0 ? Math.floor(produced / v.requiredPerUnit) : 0
          );
        }
        if (minCasas === Number.POSITIVE_INFINITY) minCasas = 0;
        rows.push({
          projectId,
          projectName: projName,
          productId: product.id,
          productName: product.name,
          objective: product.quantity,
          casasFabricadas: minCasas,
          porcentaje: product.quantity > 0 ? Math.round((minCasas / product.quantity) * 100) : 0,
        });
      }
    }
    return rows;
  }, [effectiveProd, effectiveProducts, effectiveVariables, projectMap, varWorkTypeMapEffective]);

  const casasByProject = useMemo(() => {
    const map = new Map<string, { name: string; fabricadas: number; objetivo: number }>();
    for (const row of casasFabricadas) {
      const prev = map.get(row.projectId) ?? { name: row.projectName, fabricadas: 0, objetivo: 0 };
      prev.fabricadas += row.casasFabricadas;
      prev.objetivo += row.objective;
      map.set(row.projectId, prev);
    }
    return Array.from(map.values());
  }, [casasFabricadas]);

  const totalCasasFabricadas = casasFabricadas.reduce((s, r) => s + r.casasFabricadas, 0);
  const totalCasasObjetivo = casasFabricadas.reduce((s, r) => s + r.objective, 0);

  return {
    // Loading
    projectsLoading,
    crewsLoading,
    workTypesLoading,
    dataLoading,
    prodLoading,
    dispLoading,
    // Core data
    effectiveProjects,
    effectiveCrews,
    effectiveWorkTypes,
    effectiveProd,
    effectiveDisp,
    effectiveProducts,
    effectiveVariables,
    flatProducts,
    // Maps
    crewMap,
    projectMap,
    productMap,
    variableMap,
    variableCodeMap,
    workTypeMap,
    workTypeRateMap,
    varWorkTypeMapEffective,
    // Calendar
    activityDates,
    dayActivityMap,
    // KPI
    periodKpi,
    setPeriodKpi,
    activeProjects,
    totalProd,
    totalDisp,
    totalObjective,
    totalM2Prod,
    totalM2Disp,
    totalFabCost,
    totalInvoicedQty,
    totalInvoicedValue,
    totalDispValue,
    // Casas
    casasFabricadas,
    casasByProject,
    totalCasasFabricadas,
    totalCasasObjetivo,
    // Work type stats
    prodByWorkType,
    m2ByWorkType,
    // Actions
    fetchProdEntries,
    fetchDispEntries,
    createCrew,
    updateWorkType,
    // Mock
    useMock,
    hasMock,
    isDev,
    toggleMock,
  };
}
