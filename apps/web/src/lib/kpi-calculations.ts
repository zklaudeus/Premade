import type { DispatchEntry, ProductionEntry, Variable } from "@premade/types";

/**
 * Computes effective produced quantity per variable, accounting for work types.
 * When a component has multiple workTypeIds, a unit is only "produced" when ALL
 * work types are done — the effective count is min(qty per workTypeId).
 * For single/no work type components, the sum of entries is used as-is.
 */
export function computeEffectiveProdByVar(
  entries: Pick<ProductionEntry, "variableId" | "workTypeId" | "quantity">[],
  varWorkTypeIds: Map<string, string[]>,
): Map<string, number> {
  // Group by (variableId, workTypeId)
  const byVarAndWt = new Map<string, Map<string, number>>();
  for (const e of entries) {
    let wtMap = byVarAndWt.get(e.variableId);
    if (!wtMap) {
      wtMap = new Map();
      byVarAndWt.set(e.variableId, wtMap);
    }
    wtMap.set(e.workTypeId, (wtMap.get(e.workTypeId) ?? 0) + e.quantity);
  }

  const result = new Map<string, number>();
  for (const [varId, wtMap] of byVarAndWt) {
    const requiredWts = varWorkTypeIds.get(varId) ?? [];
    if (requiredWts.length <= 1) {
      // Single or no work type — sum all entries
      let total = 0;
      for (const qty of wtMap.values()) total += qty;
      result.set(varId, total);
    } else {
      // Multiple work types — only count completed units (min across all required)
      let min = Number.POSITIVE_INFINITY;
      for (const wtId of requiredWts) {
        min = Math.min(min, wtMap.get(wtId) ?? 0);
      }
      result.set(varId, min === Number.POSITIVE_INFINITY ? 0 : min);
    }
  }
  return result;
}

/**
 * Builds a varWorkTypeIds map from an array of Variables.
 */
export function buildVarWorkTypeIdsMap(variables: Variable[]): Map<string, string[]> {
  return new Map(variables.map((v) => [v.id, v.workTypeIds ?? []]));
}

/**
 * Calculates equivalent houses produced.
 * equivalentHouses = totalProduced / requiredPerUnit
 * Takes the minimum across all variables (bottleneck).
 */
export function calculateEquivalentHouses(
  productionEntries: ProductionEntry[],
  variables: Variable[],
  totalHouses: number
): { produced: number; total: number } {
  if (variables.length === 0 || totalHouses === 0) {
    return { produced: 0, total: totalHouses };
  }

  // Aggregate production by variableId (work-type-aware)
  const wtMap = buildVarWorkTypeIdsMap(variables);
  const producedByVariable = computeEffectiveProdByVar(productionEntries, wtMap);

  // For each variable, how many "units" (houses) could be built
  let minEquivalent = Number.POSITIVE_INFINITY;
  for (const variable of variables) {
    const totalRequired = variable.requiredPerUnit * totalHouses;
    if (totalRequired === 0) continue;
    const produced = producedByVariable.get(variable.id) ?? 0;
    const equivalent = produced / variable.requiredPerUnit;
    minEquivalent = Math.min(minEquivalent, equivalent);
  }

  if (minEquivalent === Number.POSITIVE_INFINITY) {
    return { produced: 0, total: totalHouses };
  }

  return {
    produced: Math.floor(minEquivalent * 100) / 100,
    total: totalHouses,
  };
}

/**
 * Calculates stock for each variable: produced - dispatched.
 * Uses productQtyMap to get each product's quantity for correct required calculation.
 */
export function calculateStock(
  productionEntries: ProductionEntry[],
  dispatchEntries: DispatchEntry[],
  variables: (Variable & { productId?: string })[],
  productQtyMap: Map<string, number>
): Array<{
  variableId: string;
  variableName: string;
  variableCode: string;
  unit: string;
  produced: number;
  dispatched: number;
  stock: number;
  required: number;
  percentage: number;
}> {
  // Work-type-aware production aggregation
  const wtMap = buildVarWorkTypeIdsMap(variables);
  const producedMap = computeEffectiveProdByVar(productionEntries, wtMap);
  const dispatchedMap: Record<string, number> = {};

  for (const entry of dispatchEntries) {
    dispatchedMap[entry.variableId] = (dispatchedMap[entry.variableId] ?? 0) + entry.quantity;
  }

  return variables.map((v) => {
    const produced = producedMap.get(v.id) ?? 0;
    const dispatched = dispatchedMap[v.id] ?? 0;
    const productQty = v.productId ? (productQtyMap.get(v.productId) ?? 0) : 0;
    const required = v.requiredPerUnit * productQty;
    const percentage = required > 0 ? Math.round((produced / required) * 100) : 0;
    return {
      variableId: v.id,
      variableName: v.name,
      variableCode: v.code ?? "",
      unit: v.unit,
      produced,
      dispatched,
      stock: produced - dispatched,
      required,
      percentage: Math.min(percentage, 100),
    };
  });
}

/**
 * Calculates global completion percentage.
 */
export function calculateCompletionPercentage(
  productionEntries: ProductionEntry[],
  variables: Variable[],
  totalHouses: number
): number {
  if (variables.length === 0 || totalHouses === 0) return 0;

  let totalProduced = 0;
  let totalRequired = 0;

  // Work-type-aware production aggregation
  const wtMap = buildVarWorkTypeIdsMap(variables);
  const producedMap = computeEffectiveProdByVar(productionEntries, wtMap);

  for (const v of variables) {
    totalRequired += v.requiredPerUnit * totalHouses;
    totalProduced += producedMap.get(v.id) ?? 0;
  }

  if (totalRequired === 0) return 0;
  return Math.min(Math.round((totalProduced / totalRequired) * 100), 100);
}

/**
 * Calculates total production value in CLP.
 */
export function calculateProductionValue(
  productionEntries: ProductionEntry[],
  variables: Variable[]
): number {
  const costMap: Record<string, number> = {};
  for (const v of variables) {
    costMap[v.id] = v.price ?? 0;
  }

  let total = 0;
  for (const entry of productionEntries) {
    const cost = costMap[entry.variableId] ?? 0;
    total += entry.quantity * cost;
  }

  return total;
}

/**
 * Aggregates production per week for charts.
 */
export function aggregateProductionByWeek(
  entries: ProductionEntry[]
): Array<{ week: string; quantity: number }> {
  const weekMap: Record<string, number> = {};

  for (const entry of entries) {
    // Use ISO week string: YYYY-Wxx
    try {
      const d = new Date(entry.date);
      const oneJan = new Date(d.getFullYear(), 0, 1);
      const weekNum = Math.ceil(
        ((d.getTime() - oneJan.getTime()) / 86400000 + oneJan.getDay() + 1) / 7
      );
      const key = `S${weekNum}`;
      weekMap[key] = (weekMap[key] ?? 0) + entry.quantity;
    } catch {
      // skip
    }
  }

  return Object.entries(weekMap)
    .map(([week, quantity]) => ({ week, quantity }))
    .sort((a, b) => {
      const numA = Number.parseInt(a.week.replace("S", ""), 10);
      const numB = Number.parseInt(b.week.replace("S", ""), 10);
      return numA - numB;
    });
}

/**
 * Calculates cumulative production over time for line chart.
 */
export function cumulativeProduction(
  entries: ProductionEntry[]
): Array<{ date: string; cumulative: number }> {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));

  const dailyMap: Record<string, number> = {};
  for (const e of sorted) {
    dailyMap[e.date] = (dailyMap[e.date] ?? 0) + e.quantity;
  }

  const days = Object.entries(dailyMap).sort(([a], [b]) => a.localeCompare(b));

  let cumulative = 0;
  return days.map(([date, qty]) => {
    cumulative += qty;
    return { date, cumulative };
  });
}
