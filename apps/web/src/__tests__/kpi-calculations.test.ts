import {
  aggregateProductionByWeek,
  calculateCompletionPercentage,
  calculateEquivalentHouses,
  calculateProductionValue,
  calculateStock,
  computeEffectiveProdByVar,
  cumulativeProduction,
} from "@/lib/kpi-calculations";
import type { DispatchEntry, ProductionEntry, Variable } from "@premade/types";
import { describe, expect, it } from "vitest";

const ts = { seconds: 0, nanoseconds: 0, toDate: () => new Date(), toMillis: () => 0 };

function makeVariable(overrides: Partial<Variable> & { id: string }): Variable {
  return {
    kind: "component",
    name: "Panel A",
    code: "PA",
    requiredPerUnit: 10,
    unit: "un",
    workTypeIds: [],
    createdAt: ts,
    ...overrides,
  };
}

function makeProd(
  overrides: Partial<ProductionEntry> & { variableId: string; quantity: number }
): ProductionEntry {
  return {
    id: `pe-${Math.random()}`,
    projectId: "proj-1",
    productId: "prod-1",
    crewId: "crew-1",
    workTypeId: "wt-1",
    date: "2026-01-15",
    notes: "",
    createdBy: "user-1",
    createdAt: ts,
    ...overrides,
  };
}

function makeDispatch(
  overrides: Partial<DispatchEntry> & { variableId: string; quantity: number }
): DispatchEntry {
  return {
    id: `de-${Math.random()}`,
    projectId: "proj-1",
    productId: "prod-1",
    date: "2026-01-15",
    dispatchMode: "panels",
    createdBy: "user-1",
    createdAt: ts,
    ...overrides,
  };
}

// ────────────────────────────────────────────────────────────
// calculateEquivalentHouses
// ────────────────────────────────────────────────────────────
describe("calculateEquivalentHouses", () => {
  it("returns 0 when no variables", () => {
    const result = calculateEquivalentHouses([], [], 10);
    expect(result).toEqual({ produced: 0, total: 10 });
  });

  it("returns 0 when totalHouses is 0", () => {
    const vars = [makeVariable({ id: "v1" })];
    const result = calculateEquivalentHouses([], vars, 0);
    expect(result).toEqual({ produced: 0, total: 0 });
  });

  it("returns 0 when no production entries", () => {
    const vars = [makeVariable({ id: "v1", requiredPerUnit: 10 })];
    const result = calculateEquivalentHouses([], vars, 5);
    expect(result).toEqual({ produced: 0, total: 5 });
  });

  it("calculates correctly for a single variable", () => {
    const vars = [makeVariable({ id: "v1", requiredPerUnit: 10 })];
    const entries = [
      makeProd({ variableId: "v1", quantity: 30 }),
      makeProd({ variableId: "v1", quantity: 20 }),
    ];
    // total produced = 50, requiredPerUnit = 10, equivalent = 50/10 = 5
    const result = calculateEquivalentHouses(entries, vars, 10);
    expect(result).toEqual({ produced: 5, total: 10 });
  });

  it("uses bottleneck (minimum) across multiple variables", () => {
    const vars = [
      makeVariable({ id: "v1", requiredPerUnit: 10 }),
      makeVariable({ id: "v2", requiredPerUnit: 5 }),
    ];
    const entries = [
      makeProd({ variableId: "v1", quantity: 40 }), // 40/10 = 4
      makeProd({ variableId: "v2", quantity: 10 }), // 10/5 = 2
    ];
    const result = calculateEquivalentHouses(entries, vars, 10);
    expect(result.produced).toBe(2); // bottleneck
  });

  it("handles fractional equivalent houses", () => {
    const vars = [makeVariable({ id: "v1", requiredPerUnit: 3 })];
    const entries = [makeProd({ variableId: "v1", quantity: 10 })];
    // 10/3 = 3.333... → floor to 2 decimals
    const result = calculateEquivalentHouses(entries, vars, 5);
    expect(result.produced).toBe(3.33);
  });
});

// ────────────────────────────────────────────────────────────
// calculateStock
// ────────────────────────────────────────────────────────────
describe("calculateStock", () => {
  it("returns empty array for no variables", () => {
    expect(calculateStock([], [], [], new Map())).toEqual([]);
  });

  it("calculates produced - dispatched correctly", () => {
    const vars = [
      makeVariable({
        id: "v1",
        name: "Panel X",
        unit: "m2",
        requiredPerUnit: 10,
        productId: "prod-1",
      }),
    ];
    const prod = [makeProd({ variableId: "v1", quantity: 50 })];
    const disp = [makeDispatch({ variableId: "v1", quantity: 20 })];
    const qtyMap = new Map([["prod-1", 5]]);

    const result = calculateStock(prod, disp, vars, qtyMap);
    expect(result).toHaveLength(1);
    expect(result[0]!.produced).toBe(50);
    expect(result[0]!.dispatched).toBe(20);
    expect(result[0]!.stock).toBe(30);
    expect(result[0]!.required).toBe(50); // 10 * 5
    expect(result[0]!.percentage).toBe(100); // 50/50 = 100%
  });

  it("caps percentage at 100", () => {
    const vars = [makeVariable({ id: "v1", requiredPerUnit: 5, productId: "prod-1" })];
    const prod = [makeProd({ variableId: "v1", quantity: 100 })]; // way over
    const qtyMap = new Map([["prod-1", 2]]);
    const result = calculateStock(prod, [], vars, qtyMap);
    expect(result[0]!.percentage).toBe(100); // capped
  });

  it("handles negative stock", () => {
    const vars = [makeVariable({ id: "v1", productId: "prod-1" })];
    const prod = [makeProd({ variableId: "v1", quantity: 10 })];
    const disp = [makeDispatch({ variableId: "v1", quantity: 25 })];
    const qtyMap = new Map([["prod-1", 5]]);

    const result = calculateStock(prod, disp, vars, qtyMap);
    expect(result[0]!.stock).toBe(-15);
  });
});

// ────────────────────────────────────────────────────────────
// calculateCompletionPercentage
// ────────────────────────────────────────────────────────────
describe("calculateCompletionPercentage", () => {
  it("returns 0 with no variables", () => {
    expect(calculateCompletionPercentage([], [], 10)).toBe(0);
  });

  it("returns 0 with no production", () => {
    const vars = [makeVariable({ id: "v1", requiredPerUnit: 10 })];
    expect(calculateCompletionPercentage([], vars, 5)).toBe(0);
  });

  it("returns correct percentage", () => {
    const vars = [makeVariable({ id: "v1", requiredPerUnit: 10 })]; // required = 10 * 5 = 50
    const entries = [makeProd({ variableId: "v1", quantity: 25 })];
    expect(calculateCompletionPercentage(entries, vars, 5)).toBe(50);
  });

  it("caps at 100%", () => {
    const vars = [makeVariable({ id: "v1", requiredPerUnit: 2 })]; // required = 2 * 1 = 2
    const entries = [makeProd({ variableId: "v1", quantity: 10 })];
    expect(calculateCompletionPercentage(entries, vars, 1)).toBe(100);
  });

  it("rounds to nearest integer", () => {
    const vars = [makeVariable({ id: "v1", requiredPerUnit: 3 })]; // required = 3 * 1 = 3
    const entries = [makeProd({ variableId: "v1", quantity: 1 })];
    expect(calculateCompletionPercentage(entries, vars, 1)).toBe(33); // 1/3 = 33.3% → 33
  });
});

// ────────────────────────────────────────────────────────────
// calculateProductionValue
// ────────────────────────────────────────────────────────────
describe("calculateProductionValue", () => {
  it("returns 0 with no entries", () => {
    const vars = [makeVariable({ id: "v1", price: 5000 })];
    expect(calculateProductionValue([], vars)).toBe(0);
  });

  it("calculates total value correctly", () => {
    const vars = [makeVariable({ id: "v1", price: 5000 }), makeVariable({ id: "v2", price: 3000 })];
    const entries = [
      makeProd({ variableId: "v1", quantity: 10 }), // 10 * 5000 = 50000
      makeProd({ variableId: "v2", quantity: 20 }), // 20 * 3000 = 60000
    ];
    expect(calculateProductionValue(entries, vars)).toBe(110000);
  });

  it("ignores entries for unknown variables (cost=0)", () => {
    const vars = [makeVariable({ id: "v1", price: 5000 })];
    const entries = [
      makeProd({ variableId: "v1", quantity: 10 }),
      makeProd({ variableId: "v-unknown", quantity: 100 }),
    ];
    expect(calculateProductionValue(entries, vars)).toBe(50000);
  });
});

// ────────────────────────────────────────────────────────────
// aggregateProductionByWeek
// ────────────────────────────────────────────────────────────
describe("aggregateProductionByWeek", () => {
  it("returns empty array for no entries", () => {
    expect(aggregateProductionByWeek([])).toEqual([]);
  });

  it("aggregates entries in the same week", () => {
    const entries = [
      makeProd({ variableId: "v1", quantity: 10, date: "2026-01-12" }),
      makeProd({ variableId: "v1", quantity: 20, date: "2026-01-13" }),
    ];
    const result = aggregateProductionByWeek(entries);
    expect(result).toHaveLength(1);
    expect(result[0]!.quantity).toBe(30);
  });

  it("separates entries from different weeks", () => {
    const entries = [
      makeProd({ variableId: "v1", quantity: 10, date: "2026-01-05" }),
      makeProd({ variableId: "v1", quantity: 20, date: "2026-01-19" }),
    ];
    const result = aggregateProductionByWeek(entries);
    expect(result.length).toBeGreaterThanOrEqual(2);
  });

  it("sorts weeks in order", () => {
    const entries = [
      makeProd({ variableId: "v1", quantity: 5, date: "2026-03-01" }),
      makeProd({ variableId: "v1", quantity: 10, date: "2026-01-05" }),
    ];
    const result = aggregateProductionByWeek(entries);
    const nums = result.map((r) => Number.parseInt(r.week.replace("S", ""), 10));
    for (let i = 1; i < nums.length; i++) {
      expect(nums[i]).toBeGreaterThanOrEqual(nums[i - 1]!);
    }
  });
});

// ────────────────────────────────────────────────────────────
// cumulativeProduction
// ────────────────────────────────────────────────────────────
describe("cumulativeProduction", () => {
  it("returns empty array for no entries", () => {
    expect(cumulativeProduction([])).toEqual([]);
  });

  it("accumulates correctly over days", () => {
    const entries = [
      makeProd({ variableId: "v1", quantity: 10, date: "2026-01-10" }),
      makeProd({ variableId: "v1", quantity: 20, date: "2026-01-11" }),
      makeProd({ variableId: "v1", quantity: 5, date: "2026-01-12" }),
    ];
    const result = cumulativeProduction(entries);
    expect(result).toEqual([
      { date: "2026-01-10", cumulative: 10 },
      { date: "2026-01-11", cumulative: 30 },
      { date: "2026-01-12", cumulative: 35 },
    ]);
  });

  it("merges same-day entries", () => {
    const entries = [
      makeProd({ variableId: "v1", quantity: 10, date: "2026-01-10" }),
      makeProd({ variableId: "v2", quantity: 15, date: "2026-01-10" }),
    ];
    const result = cumulativeProduction(entries);
    expect(result).toHaveLength(1);
    expect(result[0]!.cumulative).toBe(25);
  });

  it("returns dates in ascending order", () => {
    const entries = [
      makeProd({ variableId: "v1", quantity: 5, date: "2026-01-15" }),
      makeProd({ variableId: "v1", quantity: 10, date: "2026-01-10" }),
    ];
    const result = cumulativeProduction(entries);
    expect(result[0]!.date).toBe("2026-01-10");
    expect(result[1]!.date).toBe("2026-01-15");
  });
});

describe("computeEffectiveProdByVar", () => {
  it("sums normally for single work type", () => {
    const entries = [
      makeProd({ variableId: "v1", workTypeId: "wt-1", quantity: 7 }),
      makeProd({ variableId: "v1", workTypeId: "wt-1", quantity: 3 }),
    ];
    const wtMap = new Map([["v1", ["wt-1"]]]);
    const result = computeEffectiveProdByVar(entries, wtMap);
    expect(result.get("v1")).toBe(10);
  });

  it("sums normally when variable has no work types defined", () => {
    const entries = [
      makeProd({ variableId: "v1", workTypeId: "wt-1", quantity: 5 }),
      makeProd({ variableId: "v1", workTypeId: "wt-2", quantity: 3 }),
    ];
    const wtMap = new Map<string, string[]>([["v1", []]]);
    const result = computeEffectiveProdByVar(entries, wtMap);
    expect(result.get("v1")).toBe(8);
  });

  it("takes min across work types for multi-work-type component", () => {
    // Component requires aislación + revestimiento
    const entries = [
      makeProd({ variableId: "v1", workTypeId: "aislacion", quantity: 7 }),
      makeProd({ variableId: "v1", workTypeId: "revestimiento", quantity: 7 }),
    ];
    const wtMap = new Map([["v1", ["aislacion", "revestimiento"]]]);
    const result = computeEffectiveProdByVar(entries, wtMap);
    // min(7, 7) = 7, NOT 14
    expect(result.get("v1")).toBe(7);
  });

  it("uses bottleneck work type when counts differ", () => {
    const entries = [
      makeProd({ variableId: "v1", workTypeId: "wt-a", quantity: 10 }),
      makeProd({ variableId: "v1", workTypeId: "wt-b", quantity: 3 }),
    ];
    const wtMap = new Map([["v1", ["wt-a", "wt-b"]]]);
    const result = computeEffectiveProdByVar(entries, wtMap);
    expect(result.get("v1")).toBe(3);
  });

  it("returns 0 when a required work type has no entries", () => {
    const entries = [makeProd({ variableId: "v1", workTypeId: "wt-a", quantity: 10 })];
    // wt-b is required but has no entries → min(10, 0) = 0
    const wtMap = new Map([["v1", ["wt-a", "wt-b"]]]);
    const result = computeEffectiveProdByVar(entries, wtMap);
    expect(result.get("v1")).toBe(0);
  });

  it("handles multiple variables independently", () => {
    const entries = [
      makeProd({ variableId: "v1", workTypeId: "wt-a", quantity: 10 }),
      makeProd({ variableId: "v1", workTypeId: "wt-b", quantity: 5 }),
      makeProd({ variableId: "v2", workTypeId: "wt-c", quantity: 20 }),
    ];
    const wtMap = new Map([
      ["v1", ["wt-a", "wt-b"]],
      ["v2", ["wt-c"]],
    ]);
    const result = computeEffectiveProdByVar(entries, wtMap);
    expect(result.get("v1")).toBe(5); // min(10, 5)
    expect(result.get("v2")).toBe(20); // single work type → sum
  });

  it("integrates correctly with calculateEquivalentHouses", () => {
    // Component with requiredPerUnit=7 and 2 work types
    const vars = [makeVariable({ id: "v1", requiredPerUnit: 7, workTypeIds: ["wt-a", "wt-b"] })];
    const entries = [
      makeProd({ variableId: "v1", workTypeId: "wt-a", quantity: 7 }),
      makeProd({ variableId: "v1", workTypeId: "wt-b", quantity: 7 }),
    ];
    // Effective production = min(7,7) = 7. Houses = floor(7/7) = 1
    const result = calculateEquivalentHouses(entries, vars, 10);
    expect(result.produced).toBe(1);
  });

  it("old bug: without fix would have counted 14 instead of 7", () => {
    // This is the exact scenario reported by the user
    const vars = [
      makeVariable({
        id: "panel-a",
        requiredPerUnit: 7,
        workTypeIds: ["aislacion", "revestimiento"],
      }),
    ];
    const entries = [
      makeProd({ variableId: "panel-a", workTypeId: "aislacion", quantity: 7 }),
      makeProd({ variableId: "panel-a", workTypeId: "revestimiento", quantity: 7 }),
    ];
    // CORRECT: 7 panels produced (min(7,7) = 7), NOT 14
    // floor(7/7) = 1 tipología
    const result = calculateEquivalentHouses(entries, vars, 10);
    expect(result.produced).toBe(1);

    // Stock should also be correct
    const stock = calculateStock(
      [],
      [],
      [{ ...vars[0]!, productId: "prod-1" }],
      new Map([["prod-1", 10]])
    );
    // With 0 production entries, stock = 0
    expect(stock[0]!.produced).toBe(0);
  });
});
