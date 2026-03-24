import type { DispatchEntry, ProductionEntry, Variable } from "@premade/types";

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

  // Aggregate production by variableId
  const producedByVariable: Record<string, number> = {};
  for (const entry of productionEntries) {
    producedByVariable[entry.variableId] =
      (producedByVariable[entry.variableId] ?? 0) + entry.quantity;
  }

  // For each variable, how many "units" (houses) could be built
  let minEquivalent = Number.POSITIVE_INFINITY;
  for (const variable of variables) {
    const totalRequired = variable.requiredPerUnit * totalHouses;
    if (totalRequired === 0) continue;
    const produced = producedByVariable[variable.id] ?? 0;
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
  const producedMap: Record<string, number> = {};
  const dispatchedMap: Record<string, number> = {};

  for (const entry of productionEntries) {
    producedMap[entry.variableId] = (producedMap[entry.variableId] ?? 0) + entry.quantity;
  }

  for (const entry of dispatchEntries) {
    dispatchedMap[entry.variableId] = (dispatchedMap[entry.variableId] ?? 0) + entry.quantity;
  }

  return variables.map((v) => {
    const produced = producedMap[v.id] ?? 0;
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

  const producedMap: Record<string, number> = {};
  for (const entry of productionEntries) {
    producedMap[entry.variableId] = (producedMap[entry.variableId] ?? 0) + entry.quantity;
  }

  for (const v of variables) {
    totalRequired += v.requiredPerUnit * totalHouses;
    totalProduced += producedMap[v.id] ?? 0;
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
