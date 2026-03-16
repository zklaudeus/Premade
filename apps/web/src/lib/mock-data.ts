/**
 * MOCK DATA — Solo para pruebas locales (NO subir a GitHub)
 * 4 proyectos ficticios, 3 casas c/u, 10+ componentes por casa
 * Variables: fabricación, revestimiento, aislación
 * 1 mes de producción y despacho
 * Seeded random para resultados consistentes
 */

import type { VariableWithContext } from "@/app/(main)/dash/_components/AnalyticsDrawer";
import type {
  BillingEntry,
  BillingItem,
  Crew,
  DispatchEntry,
  Product,
  ProductionEntry,
  WorkType,
} from "@premade/types";

// ─── Helpers ─────────────────────────────────────────────────

const ts = {
  seconds: Math.floor(Date.now() / 1000),
  nanoseconds: 0,
  toDate: () => new Date(),
  toMillis: () => Date.now(),
};

/** Format a Date as YYYY-MM-DD */
function fmtDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Return a date N days ago from today */
function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

let _entryId = 1;
function entryId() {
  return `mock-entry-${_entryId++}`;
}

// Seeded pseudo-random for consistent data
function createSeededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const rand = createSeededRandom(42);

// ─── Work Types ──────────────────────────────────────────────

export const mockWorkTypes: WorkType[] = [
  { id: "wt-fab", name: "Fabricación", ratePerM2: 3500, status: "active", createdAt: ts },
  { id: "wt-rev", name: "Revestimiento", ratePerM2: 2800, status: "active", createdAt: ts },
  { id: "wt-ais", name: "Aislación", ratePerM2: 2200, status: "active", createdAt: ts },
];

// ─── Crews ───────────────────────────────────────────────────

export const mockCrews: Crew[] = [
  { id: "crew-alpha", name: "Cuadrilla Alpha", status: "active", createdAt: ts },
  { id: "crew-bravo", name: "Cuadrilla Bravo", status: "active", createdAt: ts },
  { id: "crew-charlie", name: "Cuadrilla Charlie", status: "active", createdAt: ts },
  { id: "crew-delta", name: "Cuadrilla Delta", status: "active", createdAt: ts },
];

// ─── Projects ────────────────────────────────────────────────

export const mockProjects = [
  {
    id: "proj-1",
    name: "Casas Valparaíso",
    code: "CVP-01",
    client: "Constructora Pacífico",
    status: "active" as const,
    totalHouses: 25,
    startDate: fmtDate(daysAgo(60)),
    targetEndDate: fmtDate(daysAgo(-120)),
    createdAt: ts,
    updatedAt: ts,
  },
  {
    id: "proj-2",
    name: "Viviendas Santiago Centro",
    code: "VSC-02",
    client: "Inmobiliaria Central",
    status: "active" as const,
    totalHouses: 40,
    startDate: fmtDate(daysAgo(55)),
    targetEndDate: fmtDate(daysAgo(-150)),
    createdAt: ts,
    updatedAt: ts,
  },
  {
    id: "proj-3",
    name: "Condominio Rancagua",
    code: "CRG-03",
    client: "Constructora Sur",
    status: "active" as const,
    totalHouses: 15,
    startDate: fmtDate(daysAgo(50)),
    targetEndDate: fmtDate(daysAgo(-90)),
    createdAt: ts,
    updatedAt: ts,
  },
  {
    id: "proj-4",
    name: "Torres Concepción",
    code: "TCN-04",
    client: "Edificaciones del Bío Bío",
    status: "paused" as const,
    totalHouses: 30,
    startDate: fmtDate(daysAgo(30)),
    targetEndDate: fmtDate(daysAgo(-180)),
    createdAt: ts,
    updatedAt: ts,
  },
];

// ─── Products (casas) — 3 per project ─────────────────────────

function makeProducts(projectId: string, houses: string[]): Product[] {
  return houses.map((name, i) => ({
    id: `${projectId}-prod-${i + 1}`,
    name,
    code: `${projectId.toUpperCase()}-C${i + 1}`,
    quantity: 10 + i * 5, // 10, 15, 20
    price: 150000 + i * 50000, // $150k, $200k, $250k CLP per unit
    costPerM2: 25000 + i * 5000, // $25k, $30k, $35k CLP/m²
    status: "active" as const,
    createdAt: ts,
  }));
}

export const mockProductsByProject = new Map<string, Product[]>([
  ["proj-1", makeProducts("proj-1", ["Casa Tipo A 60m²", "Casa Tipo B 80m²", "Casa Tipo C 100m²"])],
  ["proj-2", makeProducts("proj-2", ["Depto 1D", "Depto 2D", "Depto 3D+"])],
  [
    "proj-3",
    makeProducts("proj-3", ["Casa Pareada 55m²", "Casa Individual 70m²", "Casa Premium 95m²"]),
  ],
  ["proj-4", makeProducts("proj-4", ["Torre A - Piso Tipo", "Torre B - Piso Tipo", "Penthouse"])],
]);

// ─── Variables (componentes + materiales) — 10+ per product ──────────────────

const componentNames = [
  "Muro frontal",
  "Muro posterior",
  "Muro lateral izq",
  "Muro lateral der",
  "Tabique interior 1",
  "Tabique interior 2",
  "Cielo planta 1",
  "Cielo planta 2",
  "Piso estructural",
  "Componente baño",
  "Componente cocina",
  "Componente escalera",
];

const materialNames = [
  "Tornillos estructurales",
  "Placas de acero",
  "Sellante PU",
  "Conectores metálicos",
];

function makeVariables(
  projectId: string,
  productId: string,
  productIndex: number
): VariableWithContext[] {
  const count = 10 + productIndex * 2; // 10, 12, 14 components
  const components: VariableWithContext[] = componentNames.slice(0, count).map((name, i) => {
    // Assign work types in rotation
    const workTypeId = i % 3 === 0 ? "wt-fab" : i % 3 === 1 ? "wt-rev" : "wt-ais";
    const requiredPerUnit = 2 + Math.floor(rand() * 4); // 2-5 per unit
    const m2 = 1.5 + Math.round(rand() * 5 * 10) / 10; // 1.5 - 6.5 m²
    const varPrice = 12000 + Math.floor(rand() * 18000); // per-variable price

    return {
      id: `${productId}-var-${i + 1}`,
      kind: "component" as const,
      name,
      code: `PNL-${(i + 1).toString().padStart(2, "0")}`,
      requiredPerUnit,
      m2,
      price: varPrice,
      unit: "mt²",
      workTypeIds: [workTypeId],
      createdAt: ts,
      projectId,
      productId,
    };
  });

  // Add 2-3 materials per product
  const matCount = 2 + (productIndex % 2);
  const materials: VariableWithContext[] = materialNames.slice(0, matCount).map((name, i) => {
    const requiredPerUnit = 4 + Math.floor(rand() * 8);
    const matPrice = 800 + Math.floor(rand() * 3200);
    return {
      id: `${productId}-mat-${i + 1}`,
      kind: "material" as const,
      name,
      code: `MAT-${(i + 1).toString().padStart(2, "0")}`,
      requiredPerUnit,
      price: matPrice,
      unit: "mt²",
      workTypeIds: [],
      createdAt: ts,
      projectId,
      productId,
    };
  });

  return [...components, ...materials];
}

export const mockAllVariables: VariableWithContext[] = [];

for (const [projectId, products] of mockProductsByProject) {
  for (let pi = 0; pi < products.length; pi++) {
    const product = products[pi]!;
    const vars = makeVariables(projectId, product.id, pi);
    mockAllVariables.push(...vars);
  }
}

// ─── Production Entries — Feb 2026, ~1 month ─────────────────

function generateProductionEntries(): ProductionEntry[] {
  const entries: ProductionEntry[] = [];
  const crews = ["crew-alpha", "crew-bravo", "crew-charlie", "crew-delta"];

  for (let day = 1; day <= 20; day++) {
    const d = daysAgo(25 - day); // last 25 days, starting from 24 days ago
    const dateStr = fmtDate(d);
    // Skip weekends roughly
    const dayOfWeek = d.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue;

    // Each day: produce some panels for random projects
    const projectIds = ["proj-1", "proj-2", "proj-3", "proj-4"];
    for (const projectId of projectIds) {
      // Skip some project-days randomly for variety
      if (rand() < 0.3) continue;

      const products = mockProductsByProject.get(projectId) ?? [];
      // Produce for ALL products (not just one random), so each casa gets production
      for (const product of products) {
        // 60% chance per product-day
        if (rand() < 0.4) continue;

        const productVars = mockAllVariables.filter(
          (v) => v.projectId === projectId && v.productId === product.id && v.kind === "component"
        );

        // Produce 3-5 variables per day per product
        const numVars = 3 + Math.floor(rand() * 3);
        const selectedVars = productVars
          .slice()
          .sort(() => rand() - 0.5)
          .slice(0, numVars);

        for (const v of selectedVars) {
          const crewId = crews[Math.floor(rand() * crews.length)]!;
          const quantity = 3 + Math.floor(rand() * 12); // 3-14
          entries.push({
            id: entryId(),
            projectId,
            productId: product.id,
            variableId: v.id,
            crewId,
            workTypeId: v.workTypeIds[0] ?? "wt-fab",
            date: dateStr,
            quantity,
            createdBy: "mock-user",
            createdAt: ts,
          });
        }
      }
    }
  }
  return entries;
}

export const mockProdEntries: ProductionEntry[] = generateProductionEntries();

// ─── Dispatch Entries — Feb 2026, ~1 month ───────────────────

function generateDispatchEntries(): DispatchEntry[] {
  const entries: DispatchEntry[] = [];

  // Dispatch happens a few days after production, less frequently
  for (let day = 5; day <= 20; day++) {
    const d = daysAgo(20 - day); // last 16 days, shifted a bit
    const dateStr = fmtDate(d);
    const dayOfWeek = d.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue;

    // Only 3 projects dispatch
    const projectIds = ["proj-1", "proj-2", "proj-3"];
    for (const projectId of projectIds) {
      if (rand() < 0.5) continue;

      const products = mockProductsByProject.get(projectId) ?? [];
      const product = products[Math.floor(rand() * products.length)]!;
      const productVars = mockAllVariables.filter(
        (v) => v.projectId === projectId && v.productId === product.id
      );

      // Dispatch 1-3 variables per day
      const numVars = 1 + Math.floor(rand() * 3);
      const selectedVars = productVars.slice(0, numVars);

      for (const v of selectedVars) {
        const quantity = 2 + Math.floor(rand() * 8); // 2-9
        const isComplete = rand() < 0.4;
        const isInvoiced = rand() < 0.6;
        entries.push({
          id: entryId(),
          projectId,
          productId: product.id,
          variableId: v.id,
          date: dateStr,
          quantity,
          dispatchMode: isComplete ? "complete" : "panels",
          housesDispatched: isComplete ? 1 : undefined,
          destination: ["Obra Valpo", "Bodega Santiago", "Sitio Rancagua", "Puerto"][
            Math.floor(rand() * 4)
          ],
          guideNumber: `G-${1000 + entries.length}`,
          invoiced: isInvoiced,
          createdBy: "mock-user",
          createdAt: ts,
        });
      }
    }
  }
  return entries;
}

export const mockDispEntries: DispatchEntry[] = generateDispatchEntries();

// ─── Billing Entries — Informes de facturación ───────────────

let _billingId = 1;
function billingId() {
  return `mock-billing-${_billingId++}`;
}

function generateBillingEntries(): BillingEntry[] {
  const entries: BillingEntry[] = [];
  const statuses: Array<"draft" | "approved" | "paid"> = ["draft", "approved", "paid"];
  const workTypeRates: Record<string, number> = {
    "wt-fab": 3500,
    "wt-rev": 2800,
    "wt-ais": 2200,
  };

  // Generate 2 billing periods per active project + crew combination
  const activeProjects = ["proj-1", "proj-2", "proj-3"];
  const crewIds = ["crew-alpha", "crew-bravo", "crew-charlie", "crew-delta"];

  for (const projectId of activeProjects) {
    // Each project has 2 crews billing
    const projectCrews = crewIds.slice(0, 2 + Math.floor(rand() * 2));

    for (const crewId of projectCrews) {
      // Period 1: first half of month
      const startDate1 = fmtDate(daysAgo(25));
      const endDate1 = fmtDate(daysAgo(15));
      // Period 2: second half of month
      const startDate2 = fmtDate(daysAgo(14));
      const endDate2 = fmtDate(daysAgo(3));

      const periods = [
        { start: startDate1, end: endDate1, statusIdx: 0 },
        { start: startDate2, end: endDate2, statusIdx: 1 },
      ];

      for (const period of periods) {
        const periodStr = `${period.start} — ${period.end}`;
        const projectVars = mockAllVariables.filter((v) => v.projectId === projectId);

        // Pick 3-6 variables for this billing entry
        const numItems = 3 + Math.floor(rand() * 4);
        const selectedVars = projectVars
          .slice()
          .sort(() => rand() - 0.5)
          .slice(0, numItems);

        const items: BillingItem[] = selectedVars.map((v) => {
          const quantity = 5 + Math.floor(rand() * 15);
          const m2 = v.m2 ?? 2.5;
          const workTypeId = v.workTypeIds[0] ?? "wt-fab";
          const ratePerM2 = workTypeRates[workTypeId] ?? 3000;
          const subtotal = Math.round(quantity * m2 * ratePerM2);
          return {
            variableId: v.id,
            variableName: v.name,
            quantity,
            m2,
            ratePerM2,
            subtotal,
          };
        });

        const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);
        const status = statuses[Math.floor(rand() * statuses.length)] ?? "draft";

        entries.push({
          id: billingId(),
          projectId,
          crewId,
          period: periodStr,
          items,
          totalAmount,
          status,
          createdBy: "mock-user",
          createdAt: ts,
        });
      }
    }
  }

  return entries;
}

export const mockBillingEntries: BillingEntry[] = generateBillingEntries();

// ─── Aggregated exports for mock switch ──────────────────────

export const MOCK_DATA = {
  projects: mockProjects,
  crews: mockCrews,
  workTypes: mockWorkTypes,
  productsByProject: mockProductsByProject,
  allVariables: mockAllVariables,
  prodEntries: mockProdEntries,
  dispEntries: mockDispEntries,
  billingEntries: mockBillingEntries,
};
