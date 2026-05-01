import { type AnalyticsPeriod, filterByPeriod, getDateRange } from "@/components/PeriodFilter";
import { callFunction } from "@/lib/firebase/functions";
import { computeEffectiveProdByVar } from "@/lib/kpi-calculations";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useMockData } from "@/stores/mock-store";
import { useProductStore } from "@/stores/product-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import type { Product, Variable } from "@premade/types";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

// ── Helpers ──
function getPreviousPeriodEntries<T extends { date: string }>(
  entries: T[],
  period: AnalyticsPeriod
): T[] {
  if (period === "all") return [];
  const { start, end } = getDateRange(period);
  if (!start) return [];
  const durationMs = end.getTime() - start.getTime();
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs);
  const prevStartStr = prevStart.toISOString().slice(0, 10);
  const prevEndStr = prevEnd.toISOString().slice(0, 10);
  return entries.filter((e) => e.date >= prevStartStr && e.date <= prevEndStr);
}

function calcChange(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 1 : null;
  return (current - previous) / previous;
}

export function useProjectDetailData(projectId: string) {
  const { projects, loading: projectLoading, fetchProjects } = useProjectStore();
  const {
    products,
    loading: productsLoading,
    fetchProducts,
    createProduct,
    updateProduct,
    deleteProduct,
  } = useProductStore();
  const { entries: prodEntries, fetchEntries: fetchProdEntries } = useProductionStore();
  const { entries: dispEntries, fetchEntries: fetchDispEntries } = useDispatchStore();
  const { createVariable } = useVariableStore();
  const { mockData } = useMockData();

  const [variablesByProduct, setVariablesByProduct] = useState<Map<string, Variable[]>>(new Map());
  const [period, setPeriod] = useState<AnalyticsPeriod>("all");
  const [statsProductFilter, setStatsProductFilter] = useState("all");
  const [statsVariableFilter, setStatsVariableFilter] = useState("all");
  const [showComparison, setShowComparison] = useState(false);

  const isMockProject = projectId.startsWith("proj-");

  const project = isMockProject
    ? mockData?.projects.find((p) => p.id === projectId)
    : projects.find((p) => p.id === projectId);

  // ── Effective data (mock vs real) ──
  const effectiveProducts = useMemo(() => {
    if (isMockProject) return mockData?.productsByProject.get(projectId) ?? [];
    return products;
  }, [isMockProject, projectId, products, mockData]);

  const allVariables = useMemo(() => {
    const vars: Variable[] = [];
    for (const v of variablesByProduct.values()) vars.push(...v);
    return vars;
  }, [variablesByProduct]);

  const effectiveVars = useMemo(() => {
    if (isMockProject) return mockData?.allVariables.filter((v) => v.projectId === projectId) ?? [];
    return allVariables;
  }, [isMockProject, projectId, allVariables, mockData]);

  const effectiveVarsByProduct = useMemo(() => {
    if (isMockProject && mockData) {
      const map = new Map<string, Variable[]>();
      for (const p of mockData.productsByProject.get(projectId) ?? [])
        map.set(
          p.id,
          mockData.allVariables.filter((v) => v.productId === p.id)
        );
      return map;
    }
    return variablesByProduct;
  }, [isMockProject, projectId, mockData, variablesByProduct]);

  const effectiveProdEntries = useMemo(
    () =>
      isMockProject
        ? (mockData?.prodEntries.filter((e) => e.projectId === projectId) ?? [])
        : prodEntries,
    [isMockProject, projectId, prodEntries, mockData]
  );
  const effectiveDispEntries = useMemo(
    () =>
      isMockProject
        ? (mockData?.dispEntries.filter((e) => e.projectId === projectId) ?? [])
        : dispEntries,
    [isMockProject, projectId, dispEntries, mockData]
  );

  // ── Fetching ──
  useEffect(() => {
    if (projects.length === 0) fetchProjects();
  }, [projects.length, fetchProjects]);

  useEffect(() => {
    if (projectId && !isMockProject) {
      fetchProducts(projectId);
      fetchProdEntries({ projectId });
      fetchDispEntries({ projectId });
    }
  }, [projectId, isMockProject, fetchProducts, fetchProdEntries, fetchDispEntries]);

  const loadVariables = useCallback(async () => {
    if (!projectId || isMockProject || products.length === 0) return;
    const entries = await Promise.all(
      products.map(async (p) => {
        const r = await callFunction<Variable[]>("getVariablesByProductFn", {
          projectId,
          productId: p.id,
        });
        return [p.id, r.data ?? []] as [string, Variable[]];
      })
    );
    setVariablesByProduct(new Map(entries));
  }, [projectId, isMockProject, products]);

  // Optimistic update: instantly set variables for a product, then background-sync
  const updateProductVariables = useCallback(
    (productId: string, variables: Variable[]) => {
      setVariablesByProduct((prev) => {
        const next = new Map(prev);
        next.set(productId, variables);
        return next;
      });
      // Background re-fetch to sync with server (silent, no UI delay)
      loadVariables();
    },
    [loadVariables]
  );

  useEffect(() => {
    loadVariables();
  }, [loadVariables]);

  // ── Period-filtered entries ──
  const filteredProd = useMemo(
    () => filterByPeriod(effectiveProdEntries, period),
    [effectiveProdEntries, period]
  );
  const filteredDisp = useMemo(
    () => filterByPeriod(effectiveDispEntries, period),
    [effectiveDispEntries, period]
  );

  // ── Stats filters ──
  function handleStatsProductChange(value: string) {
    setStatsProductFilter(value);
    setStatsVariableFilter("all");
  }

  const statsProductOptions = useMemo(
    () =>
      effectiveProducts
        .map((p) => ({ id: p.id, label: p.name }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [effectiveProducts]
  );

  const statsVariableOptions = useMemo(() => {
    const vars =
      statsProductFilter !== "all"
        ? (effectiveVarsByProduct.get(statsProductFilter) ?? [])
        : effectiveVars;
    return vars
      .map((v) => ({ id: v.id, label: v.code ? `${v.name} ${v.code}` : v.name }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [statsProductFilter, effectiveVars, effectiveVarsByProduct]);

  const statsProd = useMemo(
    () =>
      filteredProd.filter((e) => {
        if (statsProductFilter !== "all" && e.productId !== statsProductFilter) return false;
        if (statsVariableFilter !== "all" && e.variableId !== statsVariableFilter) return false;
        return true;
      }),
    [filteredProd, statsProductFilter, statsVariableFilter]
  );
  const statsDisp = useMemo(
    () =>
      filteredDisp.filter((e) => {
        if (statsProductFilter !== "all" && e.productId !== statsProductFilter) return false;
        if (statsVariableFilter !== "all" && e.variableId !== statsVariableFilter) return false;
        return true;
      }),
    [filteredDisp, statsProductFilter, statsVariableFilter]
  );

  // ── KPIs ──
  const projectKpis = useMemo(() => {
    const totalProd = statsProd.reduce((s, e) => s + e.quantity, 0);
    const totalDisp = statsDisp.reduce((s, e) => s + e.quantity, 0);

    // Price maps
    const productPriceMap = new Map<string, number>();
    const productQtyMap = new Map<string, number>();
    for (const p of effectiveProducts) {
      if (p.price) productPriceMap.set(p.id, p.price);
      productQtyMap.set(p.id, p.quantity ?? 0);
    }
    // varPriceMap: variable.price ?? product.price ?? 0 (same fallback as useKpisData)
    // Use effectiveVarsByProduct to resolve product price without needing v.productId
    const varPriceMap = new Map<string, number>();
    for (const [productId, vars] of effectiveVarsByProduct) {
      const productPrice = productPriceMap.get(productId) ?? 0;
      for (const v of vars) {
        varPriceMap.set(v.id, v.price ?? productPrice);
      }
    }
    function getPrice(entry: { variableId: string; productId: string }) {
      return varPriceMap.get(entry.variableId) ?? productPriceMap.get(entry.productId) ?? 0;
    }

    // ── Period-scoped KPIs (respect time + product/variable filters) ──

    // Producción valorizada — work-type-aware (only fully completed components count)
    const wtMap = new Map(effectiveVars.map((v) => [v.id, v.workTypeIds ?? []]));
    const statsProdByVar = computeEffectiveProdByVar(statsProd, wtMap);
    let produccionValorizada = 0;
    for (const [vid, qty] of statsProdByVar) {
      produccionValorizada += qty * (varPriceMap.get(vid) ?? 0);
    }

    // Saldo despachado = Σ(despachado_en_periodo × precio)
    let saldoDespachado = 0;
    for (const e of statsDisp) {
      saldoDespachado += e.quantity * getPrice(e);
    }

    // Facturado y por facturar (period-scoped)
    let totalInvoicedValue = 0;
    let saldoPorFacturar = 0;
    for (const e of statsDisp) {
      const val = e.quantity * getPrice(e);
      if (e.invoiced) totalInvoicedValue += val;
      else saldoPorFacturar += val;
    }

    // ── ALL-TIME KPIs (respect product/variable filters, NOT period) ──
    // These represent current project state, not period activity.

    // All-time production by variable (filtered by product/variable dimension only)
    const allTimeProdByVar = new Map<string, number>();
    for (const e of effectiveProdEntries) {
      if (statsProductFilter !== "all" && e.productId !== statsProductFilter) continue;
      if (statsVariableFilter !== "all" && e.variableId !== statsVariableFilter) continue;
      allTimeProdByVar.set(e.variableId, (allTimeProdByVar.get(e.variableId) ?? 0) + e.quantity);
    }

    // All-time dispatch by variable (filtered by product/variable dimension only)
    const allTimeDispByVar = new Map<string, number>();
    for (const e of effectiveDispEntries) {
      if (statsProductFilter !== "all" && e.productId !== statsProductFilter) continue;
      if (statsVariableFilter !== "all" && e.variableId !== statsVariableFilter) continue;
      allTimeDispByVar.set(e.variableId, (allTimeDispByVar.get(e.variableId) ?? 0) + e.quantity);
    }

    // Saldo por producir — ALL-TIME remaining (required - allTimeProduced)
    let saldoPorProducir = 0;
    const varToProductId = new Map<string, string>();
    for (const [prodId, vars] of effectiveVarsByProduct)
      for (const v of vars) varToProductId.set(v.id, prodId);
    // Use effectiveVarsByProduct for correct product-scoped variable filtering
    const varsToConsider =
      statsProductFilter !== "all"
        ? (effectiveVarsByProduct.get(statsProductFilter) ?? []).filter((v) =>
            statsVariableFilter !== "all" ? v.id === statsVariableFilter : true
          )
        : effectiveVars;
    for (const v of varsToConsider) {
      // Materials don't count towards "saldo por producir" — only components
      if (v.kind === "material") continue;
      const prodQty = productQtyMap.get(varToProductId.get(v.id) ?? "") ?? 0;
      const required = (v.requiredPerUnit ?? 0) * prodQty;
      const produced = allTimeProdByVar.get(v.id) ?? 0;
      const remaining = Math.max(0, required - produced);
      saldoPorProducir += remaining * (varPriceMap.get(v.id) ?? 0);
    }

    // Saldo en stock — ALL-TIME current inventory value (produced - dispatched)
    // Use work-type-aware quantities so multi-step components aren't double-counted
    const allTimeProdByVarEffective = computeEffectiveProdByVar(
      [...effectiveProdEntries].filter((e) => {
        if (statsProductFilter !== "all" && e.productId !== statsProductFilter) return false;
        if (statsVariableFilter !== "all" && e.variableId !== statsVariableFilter) return false;
        return true;
      }),
      wtMap
    );
    let saldoEnStock = 0;
    for (const [vid, produced] of allTimeProdByVarEffective) {
      const dispatched = allTimeDispByVar.get(vid) ?? 0;
      const inStock = Math.max(0, produced - dispatched);
      saldoEnStock += inStock * (varPriceMap.get(vid) ?? 0);
    }

    // Stock: only components (materials are purchased, not fabricated)
    const materialIds = new Set(effectiveVars.filter((v) => v.kind === "material").map((v) => v.id));
    const compProd = statsProd.filter((e) => !materialIds.has(e.variableId)).reduce((s, e) => s + e.quantity, 0);
    const compDisp = statsDisp.filter((e) => !materialIds.has(e.variableId)).reduce((s, e) => s + e.quantity, 0);

    return {
      totalProducido: totalProd,
      totalDespachado: totalDisp,
      stock: Math.max(0, compProd - compDisp),
      totalInvoicedValue,
      produccionValorizada,
      saldoDespachado,
      saldoPorProducir,
      saldoPorFacturar,
      saldoEnStock,
    };
  }, [
    statsProd,
    statsDisp,
    effectiveVars,
    effectiveProducts,
    effectiveVarsByProduct,
    effectiveProdEntries,
    effectiveDispEntries,
    statsProductFilter,
    statsVariableFilter,
  ]);

  // ── Comparison ──
  const prevProd = useMemo(() => getPreviousPeriodEntries(statsProd, period), [statsProd, period]);
  const prevDisp = useMemo(() => getPreviousPeriodEntries(statsDisp, period), [statsDisp, period]);
  const prevTotalProd = prevProd.reduce((s, e) => s + e.quantity, 0);
  const prevTotalDisp = prevDisp.reduce((s, e) => s + e.quantity, 0);
  const changeProd = calcChange(projectKpis.totalProducido, prevTotalProd);
  const changeDisp = calcChange(projectKpis.totalDespachado, prevTotalDisp);
  const changeStock = calcChange(projectKpis.stock, prevTotalProd - prevTotalDisp);

  const filteredProducts = useMemo(
    () =>
      statsProductFilter === "all"
        ? effectiveProducts
        : effectiveProducts.filter((p) => p.id === statsProductFilter),
    [effectiveProducts, statsProductFilter]
  );

  // Work-type-aware variable map
  const varWorkTypeIdsMap = useMemo(
    () => new Map(effectiveVars.map((v) => [v.id, v.workTypeIds ?? []])),
    [effectiveVars]
  );

  // Tipologías fabricadas — uses ALL-TIME production, not period-filtered
  // A tipología is "fabricated" only when ALL its components meet the requirement
  const casasFabricadas = useMemo(() => {
    const prodByVar = computeEffectiveProdByVar(effectiveProdEntries, varWorkTypeIdsMap);
    return filteredProducts.map((product) => {
      // Use effectiveVarsByProduct but only count components (not materials)
      const varsForProduct = (effectiveVarsByProduct.get(product.id) ?? []).filter(
        (v) => v.kind !== "material"
      );
      if (varsForProduct.length === 0)
        return {
          productName: product.name,
          objective: product.quantity,
          fabricadas: 0,
          porcentaje: 0,
        };
      let minCasas = Number.POSITIVE_INFINITY;
      for (const v of varsForProduct) {
        const produced = prodByVar.get(v.id) ?? 0;
        minCasas = Math.min(
          minCasas,
          v.requiredPerUnit > 0 ? Math.floor(produced / v.requiredPerUnit) : 0
        );
      }
      if (minCasas === Number.POSITIVE_INFINITY) minCasas = 0;
      return {
        productName: product.name,
        objective: product.quantity,
        fabricadas: minCasas,
        porcentaje: product.quantity > 0 ? Math.round((minCasas / product.quantity) * 100) : 0,
      };
    });
  }, [effectiveProdEntries, filteredProducts, effectiveVarsByProduct, varWorkTypeIdsMap]);

  const totalCasasFab = casasFabricadas.reduce((s, r) => s + r.fabricadas, 0);
  const totalCasasObj = casasFabricadas.reduce((s, r) => s + r.objective, 0);

  const prodByVariable = useMemo(
    () => computeEffectiveProdByVar(statsProd, varWorkTypeIdsMap),
    [statsProd, varWorkTypeIdsMap]
  );

  // Dispatch by variable — ALL-TIME, for detail table
  const dispByVariable = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of effectiveDispEntries) m.set(e.variableId, (m.get(e.variableId) ?? 0) + e.quantity);
    return m;
  }, [effectiveDispEntries]);

  // Total production per variable (ALL TIME, no period filter) — for tipología completion calculation
  const totalProdByVariable = useMemo(
    () => computeEffectiveProdByVar(effectiveProdEntries, varWorkTypeIdsMap),
    [effectiveProdEntries, varWorkTypeIdsMap]
  );

  // ── Product CRUD handlers ──
  async function handleToggleStatus(p: Product) {
    await updateProduct({
      projectId,
      productId: p.id,
      status: p.status === "active" ? "completed" : "active",
    });
  }

  async function handleDeleteProduct(target: Product) {
    await deleteProduct(projectId, target.id);
  }

  async function handleDuplicateProduct(product: Product) {
    const newId = await createProduct({
      projectId,
      name: `${product.name} (copia)`,
      code: `${product.code}-copia`,
      quantity: product.quantity,
    });
    if (newId) {
      await Promise.all(
        (effectiveVarsByProduct.get(product.id) ?? []).map((v) =>
          createVariable({
            projectId,
            productId: newId,
            name: v.name,
            code: v.code,
            requiredPerUnit: v.requiredPerUnit,
            m2: v.m2,
            price: v.price,
            unit: v.unit,
            workTypeIds: v.workTypeIds ?? [],
          })
        )
      );
      toast.success("Tipología duplicada");
      loadVariables();
    }
  }

  return {
    // Core
    project,
    projectId,
    projectLoading,
    productsLoading,
    isMockProject,
    loadVariables,
    updateProductVariables,

    // Products & variables
    effectiveProducts,
    effectiveVars,
    effectiveVarsByProduct,
    prodByVariable,
    dispByVariable,
    totalProdByVariable,

    // Stats
    period,
    setPeriod,
    showComparison,
    setShowComparison,
    statsProductFilter,
    statsVariableFilter,
    handleStatsProductChange,
    setStatsVariableFilter,
    statsProductOptions,
    statsVariableOptions,
    projectKpis,
    changeProd,
    changeDisp,
    changeStock,
    casasFabricadas,
    totalCasasFab,
    totalCasasObj,

    // Handlers
    handleToggleStatus,
    handleDeleteProduct,
    handleDuplicateProduct,
  };
}
