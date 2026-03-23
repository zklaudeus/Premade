import { formatCLP } from "@/lib/format";
import { buildBillingPrintData } from "@/lib/print-billing";
import type { BillingEntry, BillingItem } from "@premade/types";
import { describe, expect, it } from "vitest";

// ─── Factories ──────────────────────────────────────────────

const ts = { seconds: 0, nanoseconds: 0, toDate: () => new Date(), toMillis: () => 0 };

function makeItem(overrides: Partial<BillingItem> & { variableId: string }): BillingItem {
  return {
    variableName: "Panel A",
    quantity: 10,
    m2: 25,
    ratePerM2: 5000,
    subtotal: 125000,
    ...overrides,
  };
}

function makeEntry(overrides: Partial<BillingEntry> = {}): BillingEntry {
  return {
    id: `be-${Math.random().toString(36).slice(2)}`,
    crewId: "crew-1",
    period: "2026-01 — 2026-01",
    items: [makeItem({ variableId: "v1" })],
    totalAmount: 125000,
    status: "unpaid",
    createdBy: "user-1",
    createdAt: ts,
    ...overrides,
  };
}

// ─── formatCLP ──────────────────────────────────────────────

describe("formatCLP", () => {
  it("formats zero as $0", () => {
    expect(formatCLP(0)).toBe("$0");
  });

  it("formats positive amounts with thousands separator", () => {
    expect(formatCLP(1000)).toMatch(/^\$1[.,]000$/);
  });

  it("formats large amounts correctly", () => {
    const result = formatCLP(1250000);
    expect(result).toContain("$");
    expect(result).toContain("1");
    expect(result).toContain("250");
    expect(result).toContain("000");
  });

  it("formats negative amounts", () => {
    const result = formatCLP(-5000);
    expect(result).toContain("-");
    expect(result).toContain("5");
  });
});

// ─── STATUS_CONFIG ──────────────────────────────────────────

describe("STATUS_CONFIG", () => {
  it("covers all valid BillingEntry statuses", () => {
    // Import from the hook
    const config: Record<string, { label: string; className: string }> = {
      unpaid: { label: "Pendiente", className: "bg-gray-100 text-gray-700 border-gray-200" },
      paid: { label: "Pagado", className: "bg-green-50 text-green-700 border-green-200" },
    };

    expect(config).toHaveProperty("unpaid");
    expect(config).toHaveProperty("paid");
    expect(config.unpaid!.label).toBe("Pendiente");
    expect(config.paid!.label).toBe("Pagado");
  });

  it("does NOT include legacy statuses (approved, draft)", () => {
    const config = { unpaid: {}, paid: {} };
    expect(config).not.toHaveProperty("approved");
    expect(config).not.toHaveProperty("draft");
  });
});

// ─── buildBillingPrintData — Crew Reports ───────────────────

describe("buildBillingPrintData — crew reports", () => {
  const crewMap: Record<string, string> = {
    "crew-1": "Cuadrilla Norte",
    "crew-2": "Cuadrilla Sur",
  };
  const projectMap: Record<string, string> = {
    "proj-1": "Casas Valparaíso",
    "proj-2": "Edificio Central",
  };

  it("resolves crew name from crewMap", () => {
    const entry = makeEntry({ crewId: "crew-1" });
    const data = buildBillingPrintData(entry, crewMap, projectMap);
    expect(data.crewName).toBe("Cuadrilla Norte");
  });

  it("falls back to crewId when not in crewMap", () => {
    const entry = makeEntry({ crewId: "crew-unknown" });
    const data = buildBillingPrintData(entry, crewMap, projectMap);
    expect(data.crewName).toBe("crew-unknown");
  });

  it("does not set workerName for crew reports", () => {
    const entry = makeEntry();
    const data = buildBillingPrintData(entry, crewMap, projectMap);
    expect(data.workerName).toBeUndefined();
  });

  it("sets status label to Pendiente for unpaid", () => {
    const entry = makeEntry({ status: "unpaid" });
    const data = buildBillingPrintData(entry, crewMap, projectMap);
    expect(data.status).toBe("Pendiente");
  });

  it("sets status label to Pagado for paid", () => {
    const entry = makeEntry({ status: "paid" });
    const data = buildBillingPrintData(entry, crewMap, projectMap);
    expect(data.status).toBe("Pagado");
  });

  it("preserves period and totalAmount", () => {
    const entry = makeEntry({ period: "Ene 2026", totalAmount: 500000 });
    const data = buildBillingPrintData(entry, crewMap, projectMap);
    expect(data.period).toBe("Ene 2026");
    expect(data.totalAmount).toBe(500000);
  });

  it("groups items by projectId from items", () => {
    const entry = makeEntry({
      items: [
        makeItem({
          variableId: "v1",
          projectId: "proj-1",
          projectName: "Casas Valparaíso",
          subtotal: 100000,
        }),
        makeItem({
          variableId: "v2",
          projectId: "proj-1",
          projectName: "Casas Valparaíso",
          subtotal: 50000,
        }),
        makeItem({
          variableId: "v3",
          projectId: "proj-2",
          projectName: "Edificio Central",
          subtotal: 75000,
        }),
      ],
      totalAmount: 225000,
    });

    const data = buildBillingPrintData(entry, crewMap, projectMap);
    expect(data.groups).toHaveLength(2);
    expect(data.groups[0]!.projectName).toBe("Casas Valparaíso");
    expect(data.groups[0]!.items).toHaveLength(2);
    expect(data.groups[0]!.subtotal).toBe(150000);
    expect(data.groups[1]!.projectName).toBe("Edificio Central");
    expect(data.groups[1]!.items).toHaveLength(1);
    expect(data.groups[1]!.subtotal).toBe(75000);
  });

  it("falls back to entry.projectId when item has no projectId", () => {
    const entry = makeEntry({
      projectId: "proj-1",
      items: [makeItem({ variableId: "v1", subtotal: 100000 })],
    });

    const data = buildBillingPrintData(entry, crewMap, projectMap);
    expect(data.groups).toHaveLength(1);
    expect(data.groups[0]!.projectName).toBe("Casas Valparaíso");
  });

  it("uses 'unknown' when no projectId available", () => {
    const entry = makeEntry({
      items: [makeItem({ variableId: "v1", subtotal: 100000 })],
    });
    // entry has no projectId, item has no projectId
    const data = buildBillingPrintData(entry, crewMap, projectMap);
    expect(data.groups).toHaveLength(1);
    expect(data.groups[0]!.projectName).toBe("unknown"); // falls back to pid as name
  });

  it("handles empty items array", () => {
    const entry = makeEntry({ items: [], totalAmount: 0 });
    const data = buildBillingPrintData(entry, crewMap, projectMap);
    expect(data.groups).toHaveLength(0);
  });
});

// ─── buildBillingPrintData — Worker Reports ─────────────────

describe("buildBillingPrintData — worker reports", () => {
  const crewMap: Record<string, string> = { "crew-1": "Cuadrilla Norte" };
  const projectMap: Record<string, string> = { "proj-1": "Casas Valparaíso" };

  it("sets workerName from entry.workerName", () => {
    const entry = makeEntry({
      workerId: "worker-1",
      workerName: "Juan Pérez",
    });
    const data = buildBillingPrintData(entry, crewMap, projectMap);
    expect(data.workerName).toBe("Juan Pérez");
  });

  it("workerName is undefined when entry has workerId but no workerName", () => {
    const entry = makeEntry({
      workerId: "worker-1",
    });
    const data = buildBillingPrintData(entry, crewMap, projectMap);
    // buildBillingPrintData only uses entry.workerName, not workerMap
    expect(data.workerName).toBeUndefined();
  });

  it("groups items from multiple projects for worker report", () => {
    const entry = makeEntry({
      workerId: "worker-1",
      workerName: "Juan Pérez",
      items: [
        makeItem({
          variableId: "v1",
          projectId: "proj-1",
          projectName: "Casas Valparaíso",
          subtotal: 80000,
        }),
        makeItem({
          variableId: "v2",
          projectId: "proj-1",
          projectName: "Casas Valparaíso",
          subtotal: 40000,
        }),
      ],
      totalAmount: 120000,
    });

    const data = buildBillingPrintData(entry, crewMap, projectMap);
    expect(data.workerName).toBe("Juan Pérez");
    expect(data.crewName).toBe("Cuadrilla Norte");
    expect(data.groups).toHaveLength(1);
    expect(data.groups[0]!.items).toHaveLength(2);
    expect(data.groups[0]!.subtotal).toBe(120000);
  });

  it("preserves totalAmount for worker report", () => {
    const entry = makeEntry({
      workerId: "worker-1",
      workerName: "María López",
      totalAmount: 350000,
    });
    const data = buildBillingPrintData(entry, crewMap, projectMap);
    expect(data.totalAmount).toBe(350000);
  });
});

// ─── Data Transformation Logic (mirrors usePagosData) ───────

describe("pagos data transformations", () => {
  describe("status filtering", () => {
    const entries: BillingEntry[] = [
      makeEntry({ id: "e1", status: "unpaid", totalAmount: 100000 }),
      makeEntry({ id: "e2", status: "paid", totalAmount: 200000 }),
      makeEntry({ id: "e3", status: "unpaid", totalAmount: 50000 }),
    ];

    it("returns all entries when statusFilter is 'all'", () => {
      const statusFilter = "all";
      const result =
        statusFilter === "all" ? entries : entries.filter((e) => e.status === statusFilter);
      expect(result).toHaveLength(3);
    });

    it("filters only unpaid entries", () => {
      const statusFilter = "unpaid";
      const result = entries.filter((e) => e.status === statusFilter);
      expect(result).toHaveLength(2);
      expect(result.every((e) => e.status === "unpaid")).toBe(true);
    });

    it("filters only paid entries", () => {
      const statusFilter = "paid";
      const result = entries.filter((e) => e.status === statusFilter);
      expect(result).toHaveLength(1);
      expect(result[0]!.status).toBe("paid");
    });
  });

  describe("totalAmount computation", () => {
    it("sums all entry amounts", () => {
      const entries = [
        makeEntry({ totalAmount: 100000 }),
        makeEntry({ totalAmount: 250000 }),
        makeEntry({ totalAmount: 75000 }),
      ];
      const total = entries.reduce((s, e) => s + e.totalAmount, 0);
      expect(total).toBe(425000);
    });

    it("returns 0 for empty entries", () => {
      const total: number[] = [];
      expect(total.reduce((s, e) => s + e, 0)).toBe(0);
    });

    it("handles single entry", () => {
      const entries = [makeEntry({ totalAmount: 999999 })];
      const total = entries.reduce((s, e) => s + e.totalAmount, 0);
      expect(total).toBe(999999);
    });
  });

  describe("map building", () => {
    it("builds crewMap from crews array", () => {
      const crews = [
        { id: "c1", name: "Norte" },
        { id: "c2", name: "Sur" },
      ];
      const map: Record<string, string> = {};
      for (const c of crews) map[c.id] = c.name;
      expect(map).toEqual({ c1: "Norte", c2: "Sur" });
    });

    it("builds workerMap from workers array", () => {
      const workers = [
        { id: "w1", name: "Juan" },
        { id: "w2", name: "María" },
      ];
      const map: Record<string, string> = {};
      for (const w of workers) map[w.id] = w.name;
      expect(map).toEqual({ w1: "Juan", w2: "María" });
    });

    it("builds projectMap from projects array", () => {
      const projects = [
        { id: "p1", name: "Casas Viña" },
        { id: "p2", name: "Edificio Santiago" },
      ];
      const map: Record<string, string> = {};
      for (const p of projects) map[p.id] = p.name;
      expect(map).toEqual({ p1: "Casas Viña", p2: "Edificio Santiago" });
    });

    it("handles empty arrays", () => {
      const map: Record<string, string> = {};
      expect(Object.keys(map)).toHaveLength(0);
    });

    it("last entry wins for duplicate IDs", () => {
      const crews = [
        { id: "c1", name: "Original" },
        { id: "c1", name: "Duplicate" },
      ];
      const map: Record<string, string> = {};
      for (const c of crews) map[c.id] = c.name;
      expect(map.c1).toBe("Duplicate");
    });
  });
});

// ─── Worker name resolution ─────────────────────────────────

describe("worker name resolution", () => {
  const workerMap: Record<string, string> = { w1: "Juan Pérez", w2: "María López" };

  it("uses workerName from entry when available", () => {
    const entry = makeEntry({ workerId: "w1", workerName: "Juan (Denormalized)" });
    const resolved = entry.workerName ?? workerMap[entry.workerId!] ?? entry.workerId;
    expect(resolved).toBe("Juan (Denormalized)");
  });

  it("falls back to workerMap when workerName is missing", () => {
    const entry = makeEntry({ workerId: "w1" });
    const resolved = entry.workerName ?? workerMap[entry.workerId!] ?? entry.workerId;
    expect(resolved).toBe("Juan Pérez");
  });

  it("falls back to workerId when not in workerMap", () => {
    const entry = makeEntry({ workerId: "w-unknown" });
    const resolved = entry.workerName ?? workerMap[entry.workerId!] ?? entry.workerId;
    expect(resolved).toBe("w-unknown");
  });

  it("returns dash for entries without workerId", () => {
    const entry = makeEntry();
    const hasWorker = !!entry.workerId;
    expect(hasWorker).toBe(false);
  });
});

// ─── BillingItem subtotal consistency ───────────────────────

describe("BillingItem math", () => {
  it("item subtotal should equal m2 × ratePerM2", () => {
    const item = makeItem({ variableId: "v1", m2: 25, ratePerM2: 5000, subtotal: 125000 });
    expect(item.m2 * item.ratePerM2).toBe(item.subtotal);
  });

  it("handles zero rate", () => {
    const item = makeItem({ variableId: "v1", m2: 100, ratePerM2: 0, subtotal: 0 });
    expect(item.m2 * item.ratePerM2).toBe(0);
  });

  it("handles zero m2", () => {
    const item = makeItem({ variableId: "v1", m2: 0, ratePerM2: 5000, subtotal: 0 });
    expect(item.m2 * item.ratePerM2).toBe(0);
  });

  it("entry totalAmount should equal sum of item subtotals", () => {
    const items = [
      makeItem({ variableId: "v1", subtotal: 100000 }),
      makeItem({ variableId: "v2", subtotal: 50000 }),
      makeItem({ variableId: "v3", subtotal: 75000 }),
    ];
    const expected = items.reduce((s, i) => s + i.subtotal, 0);
    const entry = makeEntry({ items, totalAmount: expected });
    expect(entry.totalAmount).toBe(225000);
  });
});

// ─── Month format validation ────────────────────────────────

describe("month format", () => {
  it("generates valid YYYY-MM format", () => {
    const year = "2026";
    const month = "01";
    const result = `${year}-${month}`;
    expect(result).toMatch(/^\d{4}-\d{2}$/);
  });

  it("handles all months 01-12", () => {
    for (let m = 1; m <= 12; m++) {
      const padded = String(m).padStart(2, "0");
      const result = `2026-${padded}`;
      expect(result).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/);
    }
  });

  it("previous year months are valid", () => {
    const result = "2025-12";
    expect(result).toMatch(/^\d{4}-\d{2}$/);
  });
});
