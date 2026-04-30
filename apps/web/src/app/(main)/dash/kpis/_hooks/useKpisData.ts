import type { FilterDef } from "@/components/FilterDropdown";
import { type AnalyticsPeriod, filterByPeriod, getDateRange } from "@/components/PeriodFilter";
import { formatCLP } from "@/lib/format";
import { calculateStock, computeEffectiveProdByVar } from "@/lib/kpi-calculations";
import { useInvoiceStore } from "@/stores/invoice-store";
import { useWorkerStore } from "@/stores/worker-store";
import type { DispatchEntry, ProductionEntry } from "@premade/types";
import { useEffect, useMemo, useState } from "react";
import { useDashboardData } from "../../_hooks/useDashboardData";

// ─── Types ──────────────────────────────────────────────────

export interface RankingItem {
  label: string;
  value: number;
  displayValue: string;
  /** Tooltip shown on hover */
  tooltip?: string;
  /** Per-item bar denominator (overrides card maxValue for this row) */
  barMax?: number;
}

// ─── Helpers ────────────────────────────────────────────────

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
  return entries.filter(
    (e) =>
      e.date >= prevStart.toISOString().slice(0, 10) && e.date <= prevEnd.toISOString().slice(0, 10)
  );
}

function calcChange(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 1 : null;
  return (current - previous) / previous;
}

/** Build cumulative data for 2-line chart: production + dispatch (with component/material breakdown) */
function cumulativeDual(
  prod: ProductionEntry[],
  disp: DispatchEntry[],
  materialVarIds: Set<string>
): Array<{
  date: string;
  production: number;
  dispatch: number;
  dispComponents: number;
  dispMaterials: number;
}> {
  const dailyProd = new Map<string, number>();
  const dailyDispComp = new Map<string, number>();
  const dailyDispMat = new Map<string, number>();
  for (const e of prod) dailyProd.set(e.date, (dailyProd.get(e.date) ?? 0) + e.quantity);
  for (const e of disp) {
    if (materialVarIds.has(e.variableId)) {
      dailyDispMat.set(e.date, (dailyDispMat.get(e.date) ?? 0) + e.quantity);
    } else {
      dailyDispComp.set(e.date, (dailyDispComp.get(e.date) ?? 0) + e.quantity);
    }
  }
  const allDates = new Set([
    ...dailyProd.keys(),
    ...dailyDispComp.keys(),
    ...dailyDispMat.keys(),
  ]);
  const sorted = Array.from(allDates).sort();
  let cumProd = 0;
  let cumDispComp = 0;
  let cumDispMat = 0;
  return sorted.map((date) => {
    cumProd += dailyProd.get(date) ?? 0;
    cumDispComp += dailyDispComp.get(date) ?? 0;
    cumDispMat += dailyDispMat.get(date) ?? 0;
    return {
      date,
      production: cumProd,
      dispatch: cumDispComp + cumDispMat,
      dispComponents: cumDispComp,
      dispMaterials: cumDispMat,
    };
  });
}

// ─── Ranking formatters ─────────────────────────────────────

export function toProjectItems(
  data: Array<{
    label: string;
    avance: number;
    dispatched: number;
    produced: number;
    invoiced: number;
    totalDispValue: number;
    typologyBreakdown: Array<{ name: string; produced: number; required: number }>;
  }>,
  tab: string
): RankingItem[] {
  return data
    .map((p) => {
      if (tab === "desp")
        return {
          label: p.label,
          value: p.dispatched,
          displayValue: p.dispatched.toLocaleString("es-CL"),
          barMax: Math.max(p.produced, p.dispatched) || 1,
          tooltip: `${p.dispatched.toLocaleString("es-CL")} de ${p.produced.toLocaleString("es-CL")} producidos`,
        };
      if (tab === "facturado")
        return {
          label: p.label,
          value: p.invoiced,
          displayValue: formatCLP(p.invoiced),
          barMax: Math.max(p.totalDispValue, p.invoiced) || 1,
          tooltip: `de ${formatCLP(p.totalDispValue)} despachado total`,
        };
      // Avance — tooltip shows typology count + breakdown
      const total = p.typologyBreakdown.length;
      if (total === 0) return { label: p.label, value: p.avance, displayValue: `${p.avance}%` };
      const shown = p.typologyBreakdown.slice(0, 5);
      const details = shown.map((t) => `${t.name}: ${t.produced}/${t.required}`).join(" · ");
      const extra = total > 5 ? ` (+${total - 5} más)` : "";
      const tip = `${total} tipología${total === 1 ? "" : "s"} — ${details}${extra}`;
      return { label: p.label, value: p.avance, displayValue: `${p.avance}%`, tooltip: tip };
    })
    .sort((a, b) => b.value - a.value);
}

export function toTypologyItems(
  data: Array<{
    name: string;
    pct: number;
    stock: number;
    stockValue: number;
    projectName: string;
    fabricated: number;
    objective: number;
  }>,
  tab: string
): RankingItem[] {
  // Detect duplicate names to disambiguate with project name
  const nameCounts = new Map<string, number>();
  for (const t of data) nameCounts.set(t.name, (nameCounts.get(t.name) ?? 0) + 1);

  return data
    .map((t) => {
      const hasDupes = (nameCounts.get(t.name) ?? 0) > 1;
      const label = hasDupes ? `${t.name} · ${t.projectName}` : t.name;
      if (tab === "cantidad")
        return {
          label,
          value: t.fabricated,
          displayValue: `${t.fabricated} / ${t.objective}`,
          barMax: t.objective || 1,
          tooltip: `${t.projectName} — ${t.fabricated} tip. fabricadas de ${t.objective}`,
        };
      if (tab === "stock")
        return {
          label,
          value: t.stock,
          displayValue: t.stock.toLocaleString("es-CL"),
          tooltip: t.projectName,
        };
      if (tab === "valor")
        return {
          label,
          value: t.stockValue,
          displayValue: formatCLP(t.stockValue),
          tooltip: t.projectName,
        };
      return {
        label,
        value: t.pct,
        displayValue: `${t.pct}%`,
        tooltip: `${t.projectName}: ${t.pct}%`,
      };
    })
    .sort((a, b) => b.value - a.value);
}

export function toFinancialItems(
  data: Array<{ label: string; invoiced: number; unpaid: number; uninvoiced: number }>,
  tab: string
): RankingItem[] {
  return data
    .map((f) => {
      const total = f.invoiced + f.uninvoiced;
      if (tab === "por-cobrar")
        return { label: f.label, value: f.unpaid, displayValue: formatCLP(f.unpaid) };
      if (tab === "sin-facturar")
        return {
          label: f.label,
          value: f.uninvoiced,
          displayValue: formatCLP(f.uninvoiced),
          barMax: total || 1,
          tooltip: `de ${formatCLP(total)} despachado total`,
        };
      return {
        label: f.label,
        value: f.invoiced,
        displayValue: formatCLP(f.invoiced),
        barMax: total || 1,
        tooltip: `${total > 0 ? Math.round((f.invoiced / total) * 100) : 0}% del total despachado`,
      };
    })
    .sort((a, b) => b.value - a.value);
}

export function toStockItems(
  data: Array<{
    variableName: string;
    variableCode?: string;
    produced: number;
    dispatched: number;
    stock: number;
    required: number;
    projectName: string;
    productName: string;
    price: number;
    saldo: number;
  }>,
  tab: string
): RankingItem[] {
  return data
    .map((s) => {
      const tip = `${s.projectName} — ${s.productName}`;
      const label = s.variableCode ? `${s.variableName} ${s.variableCode}` : s.variableName;
      if (tab === "producido")
        return {
          label,
          value: s.produced,
          displayValue: `${s.produced.toLocaleString("es-CL")} / ${s.required.toLocaleString("es-CL")}`,
          barMax: s.required > 0 ? s.required : undefined,
          tooltip: tip,
        };
      if (tab === "despachado")
        return {
          label,
          value: s.dispatched,
          displayValue: s.dispatched.toLocaleString("es-CL"),
          tooltip: tip,
        };
      if (tab === "requerido")
        return {
          label,
          value: s.required,
          displayValue: `${s.produced.toLocaleString("es-CL")} / ${s.required.toLocaleString("es-CL")}`,
          tooltip: tip,
        };
      if (tab === "saldo")
        return {
          label,
          value: s.saldo,
          displayValue: formatCLP(s.saldo),
          tooltip: `${tip} — faltan ${Math.max(0, s.required - s.produced).toLocaleString("es-CL")} uds × ${formatCLP(s.price)}`,
        };
      // stock tab (default)
      return {
        label,
        value: Math.max(s.stock, 0),
        displayValue: s.stock.toLocaleString("es-CL"),
        tooltip: tip,
      };
    })
    .sort((a, b) => b.value - a.value);
}

export function toCrewItems(
  data: Array<{
    label: string;
    qty: number;
    m2: number;
    workTypes: string;
    totalEntries: number;
    wtM2Breakdown: Array<{ name: string; m2: number }>;
  }>,
  tab: string
): RankingItem[] {
  return data
    .map((c) => {
      if (tab === "m2") {
        const tip =
          c.wtM2Breakdown.length > 0
            ? c.wtM2Breakdown
                .map((w) => `${w.name}: ${w.m2.toLocaleString("es-CL")} m²`)
                .join(" · ")
            : undefined;
        return {
          label: c.label,
          value: c.m2,
          displayValue: `${c.m2.toLocaleString("es-CL")} m²`,
          tooltip: tip,
        };
      }
      if (tab === "tipo")
        return {
          label: c.label,
          value: c.qty,
          displayValue: c.workTypes,
          tooltip: `${c.totalEntries} trabajos realizados`,
        };
      return { label: c.label, value: c.qty, displayValue: c.qty.toLocaleString("es-CL") };
    })
    .sort((a, b) => b.value - a.value);
}

export function toProgressItems(
  data: Array<{ label: string; pct: number; extra: string }>
): RankingItem[] {
  return data
    .map((p) => ({
      label: p.label,
      value: p.pct,
      displayValue: `${p.pct}%`,
    }))
    .sort((a, b) => b.value - a.value);
}

export function toWorkerItems(
  data: Array<{
    label: string;
    m2: number;
    crewBreakdown: Array<{ name: string; m2: number }>;
  }>
): RankingItem[] {
  return data
    .map((w) => {
      const tip =
        w.crewBreakdown.length > 0
          ? w.crewBreakdown.map((c) => `${c.name}: ${c.m2.toLocaleString("es-CL")} m²`).join(" · ")
          : undefined;
      return {
        label: w.label,
        value: w.m2,
        displayValue: `${w.m2.toLocaleString("es-CL")} m²`,
        tooltip: tip,
      };
    })
    .sort((a, b) => b.value - a.value);
}

export function toWorkTypeItems(
  data: Array<{
    label: string;
    qty: number;
    m2: number;
    entryCount: number;
    crewBreakdown: Array<{ name: string; m2: number; pct: number }>;
  }>,
  tab: string
): RankingItem[] {
  return data
    .map((w) => {
      if (tab === "m2") {
        const tip =
          w.crewBreakdown.length > 0
            ? w.crewBreakdown.map((c) => `${c.name}: ${c.pct}%`).join(" · ")
            : undefined;
        return {
          label: w.label,
          value: w.m2,
          displayValue: `${w.m2.toLocaleString("es-CL")} m²`,
          tooltip: tip,
        };
      }
      return {
        label: w.label,
        value: w.qty,
        displayValue: w.qty.toLocaleString("es-CL"),
        tooltip: `${w.entryCount} trabajos`,
      };
    })
    .sort((a, b) => b.value - a.value);
}

// ─── Hook ───────────────────────────────────────────────────

export function useKpisData() {
  const {
    dataLoading,
    effectiveProjects,
    effectiveCrews,
    effectiveProd,
    effectiveDisp,
    effectiveProducts,
    effectiveVariables,
    flatProducts,
    crewMap,
    projectMap,
    workTypeMap,
    varWorkTypeMapEffective,
  } = useDashboardData();

  const { workers, fetchWorkers } = useWorkerStore();
  const invoices = useInvoiceStore((s) => s.invoices);
  const fetchInvoices = useInvoiceStore((s) => s.fetchInvoices);

  useEffect(() => {
    fetchWorkers();
    fetchInvoices();
  }, [fetchWorkers, fetchInvoices]);

  // Build set of invoiced dispatch entry IDs from actual Invoice objects
  // This is the source of truth — bypasses potentially stale `invoiced` flags on entries
  const invoicedEntryIds = useMemo(() => {
    const ids = new Set<string>();
    for (const inv of invoices) {
      for (const item of inv.items) {
        ids.add(item.dispatchEntryId);
      }
    }
    return ids;
  }, [invoices]);

  // Map each dispatch entry ID → its actual invoice value (including tax)
  // This matches what the facturación page shows (invoice.total includes IVA)
  const invoicedValueByEntryId = useMemo(() => {
    const m = new Map<string, number>();
    for (const inv of invoices) {
      const taxMultiplier = inv.subtotal > 0 ? inv.total / inv.subtotal : 1;
      for (const item of inv.items) {
        m.set(item.dispatchEntryId, item.total * taxMultiplier);
      }
    }
    return m;
  }, [invoices]);

  const [period, setPeriod] = useState<AnalyticsPeriod>("all");
  const [showComparison, setShowComparison] = useState(false);
  const [projectFilter, setProjectFilter] = useState("all");
  const [crewFilter, setCrewFilter] = useState("all");

  // ── Filtered entries ──────────────────────────────────────
  const filteredProd = useMemo(() => {
    let entries = effectiveProd;
    if (projectFilter !== "all") entries = entries.filter((e) => e.projectId === projectFilter);
    if (crewFilter !== "all") entries = entries.filter((e) => e.crewId === crewFilter);
    return entries;
  }, [effectiveProd, projectFilter, crewFilter]);

  const filteredDisp = useMemo(() => {
    let entries = effectiveDisp;
    if (projectFilter !== "all") entries = entries.filter((e) => e.projectId === projectFilter);
    return entries;
  }, [effectiveDisp, projectFilter]);

  const periodProd = useMemo(() => filterByPeriod(filteredProd, period), [filteredProd, period]);
  const periodDisp = useMemo(() => filterByPeriod(filteredDisp, period), [filteredDisp, period]);

  // ── Core maps ─────────────────────────────────────────────
  const varPriceMap = useMemo(() => {
    const m = new Map<string, number>();
    const pp = new Map<string, number>();
    for (const [, prods] of effectiveProducts)
      for (const p of prods) if (p.price) pp.set(p.id, p.price);
    for (const v of effectiveVariables) m.set(v.id, v.price ?? pp.get(v.productId) ?? 0);
    return m;
  }, [effectiveVariables, effectiveProducts]);

  const varM2Map = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of effectiveVariables) m.set(v.id, v.m2 ?? 0);
    return m;
  }, [effectiveVariables]);

  const productNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const [, prods] of effectiveProducts) for (const p of prods) m.set(p.id, p.name);
    return m;
  }, [effectiveProducts]);

  const productProjectNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const [projId, prods] of effectiveProducts) {
      const projName = projectMap.get(projId) ?? projId;
      for (const p of prods) m.set(p.id, projName);
    }
    return m;
  }, [effectiveProducts, projectMap]);

  const filteredProductsList = useMemo(() => {
    if (projectFilter === "all") return flatProducts;
    return flatProducts.filter((p) => {
      const prods = effectiveProducts.get(projectFilter);
      return prods?.some((pp) => pp.id === p.id) ?? false;
    });
  }, [flatProducts, projectFilter, effectiveProducts]);

  const filteredVars = useMemo(() => {
    if (projectFilter === "all") return effectiveVariables;
    return effectiveVariables.filter((v) => v.projectId === projectFilter);
  }, [effectiveVariables, projectFilter]);

  // Set of material variableIds for fast lookup — materials are purchased, not fabricated
  const materialVarIds = useMemo(
    () => new Set(filteredVars.filter((v) => v.kind === "material").map((v) => v.id)),
    [filteredVars]
  );
  // Component-only variables (excludes materials)
  const componentVarsOnly = useMemo(
    () => filteredVars.filter((v) => v.kind !== "material"),
    [filteredVars]
  );

  // ── KPIs ──────────────────────────────────────────────────
  const totalProd = periodProd.reduce((s, e) => s + e.quantity, 0);
  const totalDisp = periodDisp.reduce((s, e) => s + e.quantity, 0);

  // Stock = inventario real acumulado (all-time), no afectado por período
  // Exclude materials from both sides — materials are purchased, not produced
  const stock = useMemo(() => {
    const allProd = filteredProd
      .filter((e) => !materialVarIds.has(e.variableId))
      .reduce((s, e) => s + e.quantity, 0);
    const allDisp = filteredDisp
      .filter((e) => !materialVarIds.has(e.variableId))
      .reduce((s, e) => s + e.quantity, 0);
    return allProd - allDisp;
  }, [filteredProd, filteredDisp, materialVarIds]);

  // Avance global (all-time, % of required produced)
  // Use each product's quantity, NOT totalHouses, because requiredPerUnit is per tipología
  const productQtyMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const [, prods] of effectiveProducts) for (const p of prods) m.set(p.id, p.quantity);
    return m;
  }, [effectiveProducts]);

  const { avanceGlobal, totalRequired } = useMemo(() => {
    const prodByVar = computeEffectiveProdByVar(filteredProd, varWorkTypeMapEffective);
    let totalReq = 0;
    let totalProdQty = 0;
    for (const v of filteredVars) {
      // Materials are purchased, not fabricated — exclude from avance
      if (v.kind === "material") continue;
      const productQty = productQtyMap.get(v.productId) ?? 0;
      const req = v.requiredPerUnit * productQty;
      totalReq += req;
      totalProdQty += Math.min(prodByVar.get(v.id) ?? 0, req);
    }
    return {
      avanceGlobal: totalReq > 0 ? Math.round((totalProdQty / totalReq) * 100) : 0,
      totalRequired: totalReq,
    };
  }, [filteredProd, filteredVars, productQtyMap, varWorkTypeMapEffective]);

  // Ratio despacho — compare component dispatches vs component production only
  const dispatchRatio = useMemo(() => {
    const compProd = periodProd
      .filter((e) => !materialVarIds.has(e.variableId))
      .reduce((s, e) => s + e.quantity, 0);
    if (compProd === 0) return 0;
    const compDisp = periodDisp
      .filter((e) => !materialVarIds.has(e.variableId))
      .reduce((s, e) => s + e.quantity, 0);
    return Math.round((compDisp / compProd) * 100);
  }, [periodProd, periodDisp, materialVarIds]);

  // Ratio despacho global — dispatched (all, incl materials) vs total required (all-time)
  // "Del total del proyecto, ¿cuánto se ha despachado?"
  const dispatchRatioGlobal = useMemo(() => {
    // Total required = sum of (requiredPerUnit × productQty) for ALL variables (components + materials)
    let totalReqAll = 0;
    for (const v of filteredVars) {
      const productQty = productQtyMap.get(v.productId) ?? 0;
      totalReqAll += v.requiredPerUnit * productQty;
    }
    if (totalReqAll === 0) return 0;
    // Total dispatched (all-time, incl materials) — uses filteredDisp (respects project filter)
    const totalDispAll = filteredDisp.reduce((s, e) => s + e.quantity, 0);
    return Math.round((totalDispAll / totalReqAll) * 100);
  }, [filteredVars, productQtyMap, filteredDisp]);

  // Velocidad (componentes/día en el período seleccionado — excluye materiales)
  const velocity = useMemo(() => {
    const compProd = periodProd.filter((e) => !materialVarIds.has(e.variableId));
    if (compProd.length === 0) return 0;
    const days = new Set(compProd.map((e) => e.date)).size;
    return days > 0 ? Math.round(compProd.reduce((s, e) => s + e.quantity, 0) / days) : 0;
  }, [periodProd, materialVarIds]);

  // ETA (days to finish at current velocity)
  const etaDays = useMemo(() => {
    if (velocity <= 0 || totalRequired <= 0) return null;
    const allTimeProd = filteredProd.reduce((s, e) => s + e.quantity, 0);
    const remaining = totalRequired - allTimeProd;
    if (remaining <= 0) return 0;
    return Math.ceil(remaining / velocity);
  }, [velocity, totalRequired, filteredProd]);

  // Financial — from dispatch entries
  const { totalInvoicedValue, totalUninvoicedValue, stockValue } = useMemo(() => {
    const invoicedDisp = periodDisp.filter((e) => invoicedEntryIds.has(e.id));
    const uninvoicedDisp = periodDisp.filter((e) => !invoicedEntryIds.has(e.id));
    // Use actual invoice amounts (includes IVA) — matches facturación page
    const inv = invoicedDisp.reduce(
      (s, e) => s + (invoicedValueByEntryId.get(e.id) ?? 0),
      0
    );
    const uninv = uninvoicedDisp.reduce(
      (s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0),
      0
    );
    // Stock value = (produced - dispatched) × price, per variable
    let sv = 0;
    const prodMap = computeEffectiveProdByVar(filteredProd, varWorkTypeMapEffective);
    const dispMap = new Map<string, number>();
    for (const e of filteredDisp)
      dispMap.set(e.variableId, (dispMap.get(e.variableId) ?? 0) + e.quantity);
    for (const [vid, produced] of prodMap) {
      const dispatched = dispMap.get(vid) ?? 0;
      const stk = produced - dispatched;
      if (stk > 0) sv += stk * (varPriceMap.get(vid) ?? 0);
    }
    return { totalInvoicedValue: inv, totalUninvoicedValue: uninv, stockValue: sv };
  }, [periodDisp, varPriceMap, filteredProd, filteredDisp, varWorkTypeMapEffective, invoicedEntryIds, invoicedValueByEntryId]);

  // Valor producido (components only — work-type-aware, excludes materials)
  const totalProdValue = useMemo(() => {
    const periodProdComp = periodProd.filter((e) => !materialVarIds.has(e.variableId));
    const effectiveByVar = computeEffectiveProdByVar(periodProdComp, varWorkTypeMapEffective);
    let total = 0;
    for (const [vid, qty] of effectiveByVar) {
      total += qty * (varPriceMap.get(vid) ?? 0);
    }
    return total;
  }, [periodProd, materialVarIds, varPriceMap, varWorkTypeMapEffective]);

  // Valor despachado (includes materials)
  const totalDispValue = useMemo(() => {
    return periodDisp.reduce(
      (s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0),
      0
    );
  }, [periodDisp, varPriceMap]);

  // Saldo por producir global (components only — sum across all filtered projects)
  const saldoPorProducirGlobal = useMemo(() => {
    const prodByVar = computeEffectiveProdByVar(filteredProd, varWorkTypeMapEffective);
    let total = 0;
    for (const v of filteredVars) {
      if (v.kind === "material") continue;
      const productQty = productQtyMap.get(v.productId) ?? 0;
      const required = v.requiredPerUnit * productQty;
      const produced = prodByVar.get(v.id) ?? 0;
      total += Math.max(0, required - produced) * (varPriceMap.get(v.id) ?? 0);
    }
    return Math.round(total);
  }, [filteredProd, filteredVars, productQtyMap, varWorkTypeMapEffective]);

  // ── Comparison ────────────────────────────────────────────
  const prevProd = useMemo(
    () => getPreviousPeriodEntries(filteredProd, period),
    [filteredProd, period]
  );
  const prevDisp = useMemo(
    () => getPreviousPeriodEntries(filteredDisp, period),
    [filteredDisp, period]
  );
  const prevTotalProd = prevProd.reduce((s, e) => s + e.quantity, 0);
  const changeDispRatio = calcChange(
    dispatchRatio,
    prevTotalProd === 0
      ? 0
      : Math.round(
          (prevDisp
            .filter((e) => !materialVarIds.has(e.variableId))
            .reduce((s, e) => s + e.quantity, 0) /
            prevTotalProd) *
            100
        )
  );
  const changeVelocity = calcChange(
    velocity,
    (() => {
      if (prevProd.length === 0) return 0;
      const days = new Set(prevProd.map((e) => e.date)).size;
      return days > 0 ? Math.round(prevProd.reduce((s, e) => s + e.quantity, 0) / days) : 0;
    })()
  );
  const changeInvoiced = calcChange(
    totalInvoicedValue,
    prevDisp
      .filter((e) => invoicedEntryIds.has(e.id))
      .reduce((s, e) => s + (invoicedValueByEntryId.get(e.id) ?? 0), 0)
  );

  // ── Stock table data — components only ─────────────────
  const stockData = useMemo(
    () => calculateStock(filteredProd, filteredDisp, componentVarsOnly, productQtyMap),
    [filteredProd, filteredDisp, componentVarsOnly, productQtyMap]
  );

  const enrichedStockData = useMemo(() => {
    const varCtx = new Map<string, { projectName: string; productName: string }>();
    for (const v of filteredVars) {
      varCtx.set(v.id, {
        projectName: projectMap.get(v.projectId) ?? "—",
        productName: productNameMap.get(v.productId) ?? "—",
      });
    }
    return stockData.map((s) => {
      const price = varPriceMap.get(s.variableId) ?? 0;
      const saldo = Math.max(0, s.required - s.produced) * price;
      return {
        ...s,
        projectName: varCtx.get(s.variableId)?.projectName ?? "—",
        productName: varCtx.get(s.variableId)?.productName ?? "—",
        price,
        saldo,
      };
    });
  }, [stockData, filteredVars, projectMap, productNameMap, varPriceMap]);

  // ── Dual cumulative chart ─────────────────────────────────
  const cumulativeData = useMemo(
    () => cumulativeDual(periodProd, periodDisp, materialVarIds),
    [periodProd, periodDisp, materialVarIds]
  );

  // ── Per-project detailed stats (for print report) ─────────
  const perProjectStats = useMemo(() => {
    const projs =
      projectFilter !== "all"
        ? effectiveProjects.filter((p) => p.id === projectFilter)
        : effectiveProjects;

    return projs.map((proj) => {
      const projVars = effectiveVariables.filter((v) => v.projectId === proj.id);

      // Period production & dispatch for this project (components only for counts/stock)
      const projProdPeriod = periodProd.filter(
        (e) => e.projectId === proj.id && !materialVarIds.has(e.variableId)
      );
      const projDispPeriodComp = periodDisp.filter(
        (e) => e.projectId === proj.id && !materialVarIds.has(e.variableId)
      );
      // All dispatches (incl. materials) for financial calculations
      const projDispPeriodAll = periodDisp.filter((e) => e.projectId === proj.id);

      const totalProducido = projProdPeriod.reduce((s, e) => s + e.quantity, 0);
      const totalDespachado = projDispPeriodComp.reduce((s, e) => s + e.quantity, 0);
      const stockQty = totalProducido - totalDespachado;

      // Producción valorizada
      let produccionValorizada = 0;
      for (const e of projProdPeriod) {
        produccionValorizada += e.quantity * (varPriceMap.get(e.variableId) ?? 0);
      }

      // Saldo despachado (includes materials — they cost money)
      let saldoDespachado = 0;
      for (const e of projDispPeriodAll) {
        saldoDespachado += e.quantity * (varPriceMap.get(e.variableId) ?? 0);
      }

      // Facturado / por facturar (includes materials)
      // Use actual invoice amounts (with IVA) for consistency with facturación page
      let facturado = 0;
      let saldoPorFacturar = 0;
      for (const e of projDispPeriodAll) {
        if (invoicedEntryIds.has(e.id)) {
          facturado += invoicedValueByEntryId.get(e.id) ?? 0;
        } else {
          saldoPorFacturar += e.quantity * (varPriceMap.get(e.variableId) ?? 0);
        }
      }

      // All-time prod/disp by variable for this project (work-type-aware)
      const projProdAllTime = filteredProd.filter((x) => x.projectId === proj.id);
      const atProdByVar = computeEffectiveProdByVar(projProdAllTime, varWorkTypeMapEffective);
      const atDispByVar = new Map<string, number>();
      for (const e of filteredDisp.filter((x) => x.projectId === proj.id))
        atDispByVar.set(e.variableId, (atDispByVar.get(e.variableId) ?? 0) + e.quantity);

      // Saldo por producir (only components, not materials)
      let saldoPorProducir = 0;
      for (const v of projVars) {
        if (v.kind === "material") continue;
        const prodQty = productQtyMap.get(v.productId) ?? 0;
        const required = v.requiredPerUnit * prodQty;
        const produced = atProdByVar.get(v.id) ?? 0;
        saldoPorProducir += Math.max(0, required - produced) * (varPriceMap.get(v.id) ?? 0);
      }

      // Saldo en stock
      let saldoEnStock = 0;
      for (const [vid, produced] of atProdByVar) {
        const dispatched = atDispByVar.get(vid) ?? 0;
        saldoEnStock += Math.max(0, produced - dispatched) * (varPriceMap.get(vid) ?? 0);
      }

      // Ratio despacho global per project (all-time dispatched / total required, incl materials)
      let projTotalReqAll = 0;
      let projTotalDispAll = 0;
      for (const v of projVars) {
        const prodQty = productQtyMap.get(v.productId) ?? 0;
        projTotalReqAll += v.requiredPerUnit * prodQty;
        projTotalDispAll += atDispByVar.get(v.id) ?? 0;
      }
      const ratioDespachoGlobal = projTotalReqAll > 0 ? Math.round((projTotalDispAll / projTotalReqAll) * 100) : 0;

      // Tipologías fabricadas (reuse atProdByVar — same all-time effective production)
      const projProducts = effectiveProducts.get(proj.id) ?? [];
      let tipFabricadas = 0;
      let tipObjetivo = 0;

      // Build detailed typology breakdown for print report
      const typologies: Array<{
        name: string;
        code: string;
        fabricated: number;
        quantity: number;
        priceTotal: number;
        variables: Array<{
          name: string;
          code: string;
          kind: string;
          requiredPerUnit: number;
          fabricated: number;
          dispatched: number;
          totalRequired: number;
          pct: number;
          priceTotal: number;
        }>;
      }> = [];

      for (const product of projProducts) {
        const pVars = projVars.filter((v) => v.productId === product.id);
        const componentVars = pVars.filter((v) => v.kind !== "material");

        // Fabricated = min(floor(produced / requiredPerUnit)) across components only
        let minCasas = Number.POSITIVE_INFINITY;
        if (componentVars.length > 0) {
          for (const v of componentVars) {
            const produced = atProdByVar.get(v.id) ?? 0;
            minCasas = Math.min(
              minCasas,
              v.requiredPerUnit > 0 ? Math.floor(produced / v.requiredPerUnit) : 0
            );
          }
        }
        if (minCasas === Number.POSITIVE_INFINITY) minCasas = 0;
        tipFabricadas += minCasas;
        tipObjetivo += product.quantity;

        // Build variable details (both components & materials)
        let productPriceTotal = 0;
        const variables = pVars.map((v) => {
          const fabricated = atProdByVar.get(v.id) ?? 0;
          const dispatched = atDispByVar.get(v.id) ?? 0;
          const totalRequired = v.requiredPerUnit * product.quantity;
          const pct = totalRequired > 0 ? Math.min(100, Math.round((fabricated / totalRequired) * 100)) : 0;
          const priceTotal = (v.price ?? 0) * v.requiredPerUnit;
          productPriceTotal += priceTotal;
          return {
            name: v.name,
            code: v.code ?? "",
            kind: v.kind ?? "component",
            requiredPerUnit: v.requiredPerUnit,
            fabricated,
            dispatched,
            totalRequired,
            pct,
            priceTotal,
          };
        });

        typologies.push({
          name: product.name,
          code: product.code ?? "",
          fabricated: minCasas,
          quantity: product.quantity,
          priceTotal: productPriceTotal * product.quantity,
          variables,
        });
      }

      return {
        projectName: proj.name,
        totalProducido,
        totalDespachado,
        stock: stockQty,
        produccionValorizada: Math.round(produccionValorizada),
        saldoDespachado: Math.round(saldoDespachado),
        saldoPorProducir: Math.round(saldoPorProducir),
        facturado: Math.round(facturado),
        saldoPorFacturar: Math.round(saldoPorFacturar),
        saldoEnStock: Math.round(saldoEnStock),
        ratioDespachoGlobal,
        tipFabricadas,
        tipObjetivo,
        typologies,
      };
    });
  }, [
    effectiveProjects,
    effectiveVariables,
    effectiveProducts,
    periodProd,
    periodDisp,
    filteredProd,
    filteredDisp,
    varPriceMap,
    productQtyMap,
    projectFilter,
    varWorkTypeMapEffective,
    invoicedEntryIds,
    invoicedValueByEntryId,
    materialVarIds,
  ]);

  // ── Rankings ──────────────────────────────────────────────

  // 1. Projects: avance % + dispatched qty + invoiced $
  const projectRanking = useMemo(() => {
    const prodByVar = computeEffectiveProdByVar(filteredProd, varWorkTypeMapEffective);
    const dispByProj = new Map<string, number>();
    for (const e of periodDisp)
      dispByProj.set(e.projectId, (dispByProj.get(e.projectId) ?? 0) + e.quantity);
    const invByProj = new Map<string, number>();
    for (const e of periodDisp.filter((d) => invoicedEntryIds.has(d.id)))
      invByProj.set(
        e.projectId,
        (invByProj.get(e.projectId) ?? 0) + (invoicedValueByEntryId.get(e.id) ?? 0)
      );

    const projs =
      projectFilter !== "all"
        ? effectiveProjects.filter((p) => p.id === projectFilter)
        : effectiveProjects;

    return projs.map((proj) => {
      const pVars = effectiveVariables.filter((v) => v.projectId === proj.id);
      let totalReq = 0;
      let totalProdQty = 0;
      // Group variables by product to compute tipología-level fabricadas
      const prodGroupVars = new Map<
        string,
        { name: string; qty: number; vars: Array<{ id: string; requiredPerUnit: number }> }
      >();
      for (const v of pVars) {
        // Materials are purchased, not fabricated — exclude from avance
        if (v.kind === "material") continue;
        const productQty = productQtyMap.get(v.productId) ?? 0;
        const req = v.requiredPerUnit * productQty;
        totalReq += req;
        const produced = Math.min(prodByVar.get(v.id) ?? 0, req);
        totalProdQty += produced;
        const pn = productNameMap.get(v.productId) ?? v.productId;
        const existing = prodGroupVars.get(v.productId);
        if (existing) {
          existing.vars.push({ id: v.id, requiredPerUnit: v.requiredPerUnit });
        } else {
          prodGroupVars.set(v.productId, {
            name: pn,
            qty: productQty,
            vars: [{ id: v.id, requiredPerUnit: v.requiredPerUnit }],
          });
        }
      }
      // Calculate tipologías fabricadas per product (min of floor(produced/requiredPerUnit))
      const typologyBreakdown = Array.from(prodGroupVars.values())
        .filter((g) => g.qty > 0)
        .map((g) => {
          let minFab = Number.POSITIVE_INFINITY;
          for (const v of g.vars) {
            const produced = prodByVar.get(v.id) ?? 0;
            minFab = Math.min(
              minFab,
              v.requiredPerUnit > 0 ? Math.floor(produced / v.requiredPerUnit) : 0
            );
          }
          if (minFab === Number.POSITIVE_INFINITY) minFab = 0;
          return { name: g.name, produced: minFab, required: g.qty };
        })
        .sort((a, b) => b.required - a.required);
      const pct = totalReq > 0 ? Math.round((totalProdQty / totalReq) * 100) : 0;
      // Total produced qty for this project (all entries, not capped)
      const prodQty = filteredProd
        .filter((e) => e.projectId === proj.id)
        .reduce((s, e) => s + e.quantity, 0);
      // Total dispatch value ($) for this project
      const dispVal = periodDisp
        .filter((e) => e.projectId === proj.id)
        .reduce((s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0), 0);
      return {
        label: proj.name,
        avance: pct,
        dispatched: dispByProj.get(proj.id) ?? 0,
        produced: prodQty,
        invoiced: Math.round(invByProj.get(proj.id) ?? 0),
        totalDispValue: Math.round(dispVal),
        typologyBreakdown,
      };
    });
  }, [
    filteredProd,
    periodDisp,
    effectiveProjects,
    effectiveVariables,
    projectFilter,
    varPriceMap,
    productNameMap,
    productQtyMap,
    varWorkTypeMapEffective,
    invoicedEntryIds,
    invoicedValueByEntryId,
  ]);

  // 2. Typologies: avance % + stock qty + stock value
  const typologyRanking = useMemo(() => {
    const prodByVar = computeEffectiveProdByVar(filteredProd, varWorkTypeMapEffective);
    const dispByVar = new Map<string, number>();
    for (const e of filteredDisp)
      dispByVar.set(e.variableId, (dispByVar.get(e.variableId) ?? 0) + e.quantity);

    return filteredProductsList.map((product) => {
      const pVars = filteredVars.filter((v) => v.productId === product.id);
      const componentVars = pVars.filter((v) => v.kind !== "material");
      let totalReq = 0;
      let totalProdQty = 0;
      // Compute avance — materials excluded (purchased, not fabricated)
      for (const v of componentVars) {
        const req = v.requiredPerUnit * product.quantity;
        totalReq += req;
        const produced = prodByVar.get(v.id) ?? 0;
        totalProdQty += Math.min(produced, req);
      }
      // Stock = complete typology units (min of component stock / requiredPerUnit)
      // Only use components — materials are never produced so always give min=0
      let stkQty = 0;
      let stkVal = 0;
      if (componentVars.length > 0) {
        let minStock = Number.POSITIVE_INFINITY;
        let unitValue = 0;
        for (const v of componentVars) {
          const produced = prodByVar.get(v.id) ?? 0;
          const dispatched = dispByVar.get(v.id) ?? 0;
          const componentStock = produced - dispatched;
          if (v.requiredPerUnit > 0) {
            minStock = Math.min(minStock, Math.floor(componentStock / v.requiredPerUnit));
          }
          unitValue += v.requiredPerUnit * (varPriceMap.get(v.id) ?? 0);
        }
        stkQty = minStock === Number.POSITIVE_INFINITY ? 0 : Math.max(minStock, 0);
        stkVal = stkQty * unitValue;
      }
      // Fabricated = min(floor(produced / requiredPerUnit)) across NON-material components
      let fabricated = 0;
      if (componentVars.length > 0) {
        let minFab = Number.POSITIVE_INFINITY;
        for (const v of componentVars) {
          const produced = prodByVar.get(v.id) ?? 0;
          if (v.requiredPerUnit > 0) {
            minFab = Math.min(minFab, Math.floor(produced / v.requiredPerUnit));
          }
        }
        fabricated = minFab === Number.POSITIVE_INFINITY ? 0 : Math.max(minFab, 0);
      }
      return {
        name: product.name,
        pct: totalReq > 0 ? Math.round((totalProdQty / totalReq) * 100) : 0,
        stock: stkQty,
        stockValue: Math.round(stkVal),
        projectName: productProjectNameMap.get(product.id) ?? "—",
        fabricated: Math.min(fabricated, product.quantity),
        objective: product.quantity,
        totalReq,
        totalProdQty,
      };
    });
  }, [
    filteredProd,
    filteredDisp,
    filteredProductsList,
    filteredVars,
    varPriceMap,
    productProjectNameMap,
    varWorkTypeMapEffective,
  ]);

  // 3. Financial: invoiced $ + uninvoiced $ per project
  const financialRanking = useMemo(() => {
    const inv = new Map<string, number>();
    const uninv = new Map<string, number>();
    for (const e of periodDisp) {
      if (invoicedEntryIds.has(e.id)) {
        const val = invoicedValueByEntryId.get(e.id) ?? 0;
        inv.set(e.projectId, (inv.get(e.projectId) ?? 0) + val);
      } else {
        const val = e.quantity * (varPriceMap.get(e.variableId) ?? 0);
        uninv.set(e.projectId, (uninv.get(e.projectId) ?? 0) + val);
      }
    }
    const allIds = new Set([...inv.keys(), ...uninv.keys()]);
    return Array.from(allIds).map((id) => ({
      label: projectMap.get(id) ?? id,
      invoiced: Math.round(inv.get(id) ?? 0),
      unpaid: 0, // Would need invoice status data — placeholder
      uninvoiced: Math.round(uninv.get(id) ?? 0),
    }));
  }, [periodDisp, varPriceMap, projectMap, invoicedEntryIds, invoicedValueByEntryId]);

  // 4. Components: stock / produced / required
  // (uses stockData already computed)

  // 5. Crews: qty + m² + dominant work type + breakdown
  const crewRanking = useMemo(() => {
    const map = new Map<
      string,
      {
        qty: number;
        m2: number;
        entries: number;
        wtCount: Map<string, number>;
        wtM2: Map<string, number>;
        wtEntries: Map<string, number>;
      }
    >();
    for (const e of periodProd) {
      const key = e.crewId || "sin-cuadrilla";
      const prev = map.get(key) ?? {
        qty: 0,
        m2: 0,
        entries: 0,
        wtCount: new Map<string, number>(),
        wtM2: new Map<string, number>(),
        wtEntries: new Map<string, number>(),
      };
      const entryM2 = e.quantity * (varM2Map.get(e.variableId) ?? 0);
      prev.qty += e.quantity;
      prev.m2 += entryM2;
      prev.entries += 1;
      // Track work types per crew — use entry's workTypeId (actual work performed)
      const wtIds = varWorkTypeMapEffective.get(e.variableId) ?? [];
      const wtId = e.workTypeId || wtIds[0] || "sin-tipo";
      if (wtId) {
        prev.wtCount.set(wtId, (prev.wtCount.get(wtId) ?? 0) + e.quantity);
        prev.wtM2.set(wtId, (prev.wtM2.get(wtId) ?? 0) + entryM2);
        prev.wtEntries.set(wtId, (prev.wtEntries.get(wtId) ?? 0) + 1);
      }
      map.set(key, prev);
    }
    return Array.from(map.entries())
      .map(([id, d]) => {
        // Build all work type names (sorted by qty desc)
        const allWorkTypes = Array.from(d.wtCount.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([wtId]) => workTypeMap.get(wtId) ?? wtId)
          .join(", ");
        // Build m² breakdown by work type
        const wtM2Breakdown = Array.from(d.wtM2.entries())
          .map(([wtId, m2]) => ({
            name: workTypeMap.get(wtId) ?? wtId,
            m2: Math.round(m2 * 10) / 10,
          }))
          .sort((a, b) => b.m2 - a.m2);
        return {
          label: crewMap.get(id) ?? "Sin cuadrilla",
          qty: d.qty,
          m2: Math.round(d.m2 * 10) / 10,
          workTypes: allWorkTypes || "—",
          totalEntries: d.entries,
          wtM2Breakdown,
        };
      })
      .sort((a, b) => b.qty - a.qty);
  }, [periodProd, crewMap, varM2Map, varWorkTypeMapEffective, workTypeMap]);

  // 6. Work types: qty + m² + crew breakdown
  const workTypeRanking = useMemo(() => {
    const map = new Map<
      string,
      { qty: number; m2: number; entryCount: number; crewM2: Map<string, number> }
    >();
    for (const e of periodProd) {
      // Use the entry's workTypeId (actual work performed) as primary key
      const wtIds = varWorkTypeMapEffective.get(e.variableId) ?? [];
      const wtId = e.workTypeId || wtIds[0] || "sin-tipo";
      const prev = map.get(wtId) ?? {
        qty: 0,
        m2: 0,
        entryCount: 0,
        crewM2: new Map<string, number>(),
      };
      const entryM2 = e.quantity * (varM2Map.get(e.variableId) ?? 0);
      prev.qty += e.quantity;
      prev.m2 += entryM2;
      prev.entryCount += 1;
      const crewKey = e.crewId || "sin-cuadrilla";
      prev.crewM2.set(crewKey, (prev.crewM2.get(crewKey) ?? 0) + entryM2);
      map.set(wtId, prev);
    }
    return Array.from(map.entries())
      .map(([id, d]) => {
        const crewBreakdown = Array.from(d.crewM2.entries())
          .map(([crewId, m2]) => ({
            name: crewMap.get(crewId) ?? "Sin cuadrilla",
            m2: Math.round(m2 * 10) / 10,
            pct: d.m2 > 0 ? Math.round((m2 / d.m2) * 100) : 0,
          }))
          .sort((a, b) => b.m2 - a.m2);
        return {
          label: workTypeMap.get(id) ?? id,
          qty: d.qty,
          m2: Math.round(d.m2 * 10) / 10,
          entryCount: d.entryCount,
          crewBreakdown,
        };
      })
      .sort((a, b) => b.qty - a.qty);
  }, [periodProd, varWorkTypeMapEffective, varM2Map, crewMap, workTypeMap]);

  // 7. Avance: by typology % and by project %
  const progressByTypology = useMemo(() => {
    // Aggregate by typology name to avoid duplicates across projects
    const grouped = new Map<string, { totalReq: number; totalProdQty: number; stock: number }>();
    for (const t of typologyRanking) {
      const prev = grouped.get(t.name) ?? { totalReq: 0, totalProdQty: 0, stock: 0 };
      prev.totalReq += t.totalReq;
      prev.totalProdQty += t.totalProdQty;
      prev.stock += t.stock;
      grouped.set(t.name, prev);
    }
    return Array.from(grouped.entries()).map(([name, d]) => ({
      label: name,
      pct: d.totalReq > 0 ? Math.round((d.totalProdQty / d.totalReq) * 100) : 0,
      extra: `${d.stock} en stock`,
    }));
  }, [typologyRanking]);

  const progressByProject = useMemo(() => {
    return projectRanking.map((p) => ({
      label: p.label,
      pct: p.avance,
      extra: `${p.dispatched} despachados`,
    }));
  }, [projectRanking]);

  // 8. Worker ranking: m² attributed based on crew membership dates
  const workerRanking = useMemo(() => {
    const workerMap = new Map<string, string>();
    for (const w of workers) workerMap.set(w.id, w.name);

    // Build a map: workerId → { m2, crewM2: Map<crewName, m2> }
    const map = new Map<string, { m2: number; crewM2: Map<string, number> }>();

    for (const crew of effectiveCrews) {
      const members = crew.members ?? [];
      if (members.length === 0) continue;

      // Get production entries for this crew in the period
      const crewEntries = periodProd.filter((e) => e.crewId === crew.id);

      for (const entry of crewEntries) {
        const entryM2 = entry.quantity * (varM2Map.get(entry.variableId) ?? 0);
        if (entryM2 === 0) continue;

        // Active members on this specific entry date
        const activeMembers = members.filter((m) => {
          if (!m.endDate) return true;
          return entry.date >= m.startDate && entry.date <= m.endDate;
        });
        if (activeMembers.length === 0) continue;

        // Divide m² equally among active members on this date (rounded up)
        const share = Math.ceil((entryM2 / activeMembers.length) * 10) / 10;
        for (const m of activeMembers) {
          const prev = map.get(m.workerId) ?? { m2: 0, crewM2: new Map() };
          prev.m2 += share;
          const crewName = crew.name;
          prev.crewM2.set(crewName, (prev.crewM2.get(crewName) ?? 0) + share);
          map.set(m.workerId, prev);
        }
      }
    }

    return Array.from(map.entries())
      .map(([workerId, d]) => ({
        label: workerMap.get(workerId) ?? "Desconocido",
        m2: Math.round(d.m2 * 10) / 10,
        crewBreakdown: Array.from(d.crewM2.entries())
          .map(([name, m2]) => ({ name, m2: Math.round(m2 * 10) / 10 }))
          .sort((a, b) => b.m2 - a.m2),
      }))
      .sort((a, b) => b.m2 - a.m2);
  }, [workers, effectiveCrews, periodProd, varM2Map]);

  // ── Filter definitions ────────────────────────────────────
  const filterDefs = useMemo<FilterDef[]>(
    () => [
      {
        key: "project",
        value: projectFilter,
        onChange: (v: string) => {
          setProjectFilter(v);
          setCrewFilter("all");
        },
        placeholder: "Proyecto",
        allLabel: "Todos los proyectos",
        options: effectiveProjects.map((p) => ({ id: p.id, label: p.name })),
      },

    ],
    [effectiveProjects, projectFilter]
  );

  return {
    dataLoading,
    period,
    setPeriod,
    showComparison,
    setShowComparison,
    filterDefs,
    // KPI values
    avanceGlobal,
    stock,
    dispatchRatio,
    dispatchRatioGlobal,
    velocity,
    saldoPorProducirGlobal,
    etaDays,
    totalInvoicedValue,
    totalUninvoicedValue,
    stockValue,
    totalProdValue,
    totalDispValue,
    // Comparison
    changeDispRatio,
    changeVelocity,
    changeInvoiced,
    // Totals (period-filtered)
    totalProd,
    totalDisp,
    // Chart
    cumulativeData,
    // Rankings
    projectRanking,
    typologyRanking,
    financialRanking,
    stockData: enrichedStockData,
    crewRanking,
    workTypeRanking,
    progressByTypology,
    progressByProject,
    workerRanking,
    perProjectStats,
  };
}
