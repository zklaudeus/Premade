import type { AnalyticsPeriod } from "@/components/PeriodFilter";
import { PERIOD_LABELS, getDateRange } from "@/components/PeriodFilter";
import { formatCLP } from "./format";
import type { PrintDocumentOptions, PrintSection } from "./print-template";
import { openPrintWindow } from "./print-template";

// ─── Types ──────────────────────────────────────────────────

export interface KpiPrintData {
  period: AnalyticsPeriod;
  /** Active filter labels (e.g. ["Proyecto: Casa Laja", "Cuadrilla: Equipo 1"]) */
  activeFilters?: string[];
  /** Name of the project being filtered, or "Todos los proyectos" */
  projectLabel: string;
  /** Core KPI values */
  avanceGlobal: number;
  stock: number;
  dispatchRatio: number;
  dispatchRatioGlobal: number;
  velocity: number;
  saldoPorProducirGlobal: number;
  etaDays: number | null;
  totalInvoicedValue: number;
  totalUninvoicedValue: number;
  stockValue: number;
  /** Period totals */
  totalProd: number;
  totalDisp: number;
  totalProdValue: number;
  totalDispValue: number;
  /** Rankings */
  projectRanking: Array<{
    label: string;
    avance: number;
    produced: number;
    dispatched: number;
    invoiced: number;
    totalDispValue: number;
  }>;
  typologyRanking: Array<{
    name: string;
    pct: number;
    stock: number;
    stockValue: number;
    fabricated: number;
    objective: number;
  }>;
  crewRanking: Array<{ label: string; qty: number; m2: number }>;
  financialRanking: Array<{ label: string; invoiced: number; uninvoiced: number }>;
  workTypeRanking: Array<{ label: string; qty: number; m2: number }>;
  workerRanking: Array<{ label: string; m2: number }>;
  perProjectStats: Array<{
    projectName: string;
    totalProducido: number;
    totalDespachado: number;
    stock: number;
    produccionValorizada: number;
    saldoDespachado: number;
    saldoPorProducir: number;
    facturado: number;
    saldoPorFacturar: number;
    saldoEnStock: number;
    ratioDespachoGlobal: number;
    tipFabricadas: number;
    tipObjetivo: number;
    typologies: Array<{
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
    }>;
  }>;
}

// ─── Helpers ────────────────────────────────────────────────

function periodLabel(p: AnalyticsPeriod): string {
  return PERIOD_LABELS[p] ?? p;
}

function fmtNum(n: number): string {
  return n.toLocaleString("es-CL");
}

function fmtDate(d: Date): string {
  return d.toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" });
}

/** Returns a human-readable date range string for the period, e.g. "Desde 22/feb/2026 hasta 24/mar/2026" */
function dateRangeLabel(period: AnalyticsPeriod): string {
  const { start, end } = getDateRange(period);
  if (!start) return "Todo el historial (sin filtro de fecha)";
  return `Desde ${fmtDate(start)} hasta ${fmtDate(end)}`;
}

// ─── Print ──────────────────────────────────────────────────

export function printKpiReport(data: KpiPrintData) {
  const today = new Date();
  const dateStr = today.toLocaleDateString("es-CL", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const etaDisplay =
    data.etaDays === null ? "—" : data.etaDays === 0 ? "Listo" : `${data.etaDays} días`;

  const meta = [
    { label: "Proyecto", value: data.projectLabel },
    { label: "Período", value: periodLabel(data.period) },
    { label: "Rango", value: dateRangeLabel(data.period) },
    ...(data.activeFilters && data.activeFilters.length > 0
      ? [{ label: "Filtros", value: data.activeFilters.join(" · ") }]
      : []),
    { label: "Generado", value: dateStr },
  ];

  // Compute tipología-level totals from typologyRanking
  const totalTipFabricadas = data.typologyRanking.reduce((s, t) => s + t.fabricated, 0);
  const totalTipObjetivo = data.typologyRanking.reduce((s, t) => s + t.objective, 0);

  // ── 1. Resumen ejecutivo ──────────────────────────────────────────
  const kpiSection: PrintSection = {
    title: "Resumen ejecutivo",
    description:
      "Vista consolidada del rendimiento operativo: avance de producción, inventario, velocidad de fabricación y proyección de término.",
    columns: [{ header: "Indicador" }, { header: "Valor", align: "right" }],
    rows: [
      { cells: ["Avance global", `${data.avanceGlobal}%`] },
      { cells: ["Producción tipologías", `${fmtNum(totalTipFabricadas)} / ${fmtNum(totalTipObjetivo)}`] },
      { cells: ["Producción componentes", fmtNum(data.totalProd)] },
      { cells: ["Velocidad", `${data.velocity} comp/día`] },
      { cells: ["ETA proyecto", etaDisplay] },
    ],
  };

  // ── 2. Financiero general ─────────────────────────────────
  const financialSummary: PrintSection = {
    title: "Resumen financiero",
    description:
      "Montos facturados, pendientes de facturación y valorización del inventario en bodega.",
    columns: [{ header: "Concepto" }, { header: "Monto", align: "right" }],
    rows: [
      { cells: ["Facturado", formatCLP(data.totalInvoicedValue)] },
      { cells: ["Sin facturar", formatCLP(data.totalUninvoicedValue)] },
      { cells: ["Valor producido", formatCLP(data.totalProdValue)] },
      { cells: ["Valor despachado", formatCLP(data.totalDispValue)] },
      { cells: ["Valor en stock", formatCLP(data.stockValue)] },
      { cells: ["Saldo por producir", formatCLP(data.saldoPorProducirGlobal)] },
      {
        cells: ["Total despachado", formatCLP(data.totalInvoicedValue + data.totalUninvoicedValue)],
        isSummary: true,
      },
    ],
  };

  // ── 3. Proyectos — avance + producido + despachado + facturado
  const topProjects = data.projectRanking.slice(0, 10);
  const projectSection: PrintSection | null =
    topProjects.length > 0
      ? {
          title: "Avance por proyecto",
          description:
            "Cada proyecto ordenado por completitud. Se muestra el avance porcentual, cantidades producidas y despachadas, y el estado de facturación.",
          columns: [
            { header: "Proyecto" },
            { header: "Avance", align: "right" },
            { header: "Producido", align: "right" },
            { header: "Despachado", align: "right" },
            { header: "Facturado", align: "right" },
            { header: "Sin facturar", align: "right" },
          ],
          rows: topProjects.map((p) => {
            const sinFacturar = p.totalDispValue - p.invoiced;
            return {
              cells: [
                p.label,
                `${p.avance}%`,
                fmtNum(p.produced),
                fmtNum(p.dispatched),
                formatCLP(p.invoiced),
                formatCLP(Math.max(sinFacturar, 0)),
              ],
            };
          }),
        }
      : null;

  // ── 4. Tipologías — avance + stock + valor
  const topTypologies = data.typologyRanking.slice(0, 10);
  const typologySection: PrintSection | null =
    topTypologies.length > 0
      ? {
          title: "Tipologías",
          description:
            "Avance de cada tipología (tipo de vivienda o estructura). Stock indica unidades completas en bodega; valor stock es su precio estimado.",
          columns: [
            { header: "Tipología" },
            { header: "Fabricadas", align: "right" },
            { header: "Avance", align: "right" },
            { header: "Stock", align: "right" },
            { header: "Valor stock", align: "right" },
          ],
          rows: topTypologies.map((t) => ({
            cells: [
              t.name,
              `${fmtNum(t.fabricated)} / ${fmtNum(t.objective)}`,
              `${t.pct}%`,
              fmtNum(t.stock),
              formatCLP(t.stockValue),
            ],
          })),
        }
      : null;

  // ── 5. Tipos de trabajo — m² producidos
  const topWorkTypes = data.workTypeRanking.slice(0, 10);
  const workTypeSection: PrintSection | null =
    topWorkTypes.length > 0
      ? {
          title: "Producción por tipo de trabajo",
          description:
            "Distribución de la producción por tipo de trabajo asignado. Útil para identificar qué trabajos concentran más actividad.",
          columns: [
            { header: "Tipo de trabajo" },
            { header: "Componentes", align: "right" },
            { header: "m²", align: "right" },
          ],
          rows: topWorkTypes.map((w) => ({
            cells: [w.label, fmtNum(w.qty), `${fmtNum(w.m2)} m²`],
          })),
        }
      : null;

  // ── 6. Cuadrillas
  const topCrews = data.crewRanking.slice(0, 10);
  const crewSection: PrintSection | null =
    topCrews.length > 0
      ? {
          title: "Rendimiento por cuadrilla",
          description:
            "Componentes fabricados y metros cuadrados producidos por cada cuadrilla en el período.",
          columns: [
            { header: "Cuadrilla" },
            { header: "Componentes", align: "right" },
            { header: "m²", align: "right" },
          ],
          rows: topCrews.map((c) => ({
            cells: [c.label, fmtNum(c.qty), `${fmtNum(c.m2)} m²`],
          })),
        }
      : null;

  // ── 7. Trabajadores — m² producidos
  const topWorkers = data.workerRanking.slice(0, 10);
  const workerSection: PrintSection | null =
    topWorkers.length > 0
      ? {
          title: "Rendimiento por trabajador",
          description:
            "Producción individual atribuida a cada trabajador según su cuadrilla activa. Los m² se distribuyen en partes iguales entre los miembros activos de la cuadrilla en cada fecha.",
          columns: [{ header: "Trabajador" }, { header: "m² producidos", align: "right" }],
          rows: topWorkers.map((w) => ({
            cells: [w.label, `${fmtNum(w.m2)} m²`],
          })),
        }
      : null;

  // ── 8. Financiero por proyecto
  const topFinancial = data.financialRanking.slice(0, 10);
  const financialByProject: PrintSection | null =
    topFinancial.length > 0
      ? {
          title: "Detalle financiero por proyecto",
          description:
            "Desglose de facturación por proyecto: montos facturados, pendientes y total despachado.",
          columns: [
            { header: "Proyecto" },
            { header: "Facturado", align: "right" },
            { header: "Sin facturar", align: "right" },
            { header: "Total", align: "right" },
          ],
          rows: topFinancial.map((f) => ({
            cells: [
              f.label,
              formatCLP(f.invoiced),
              formatCLP(f.uninvoiced),
              formatCLP(f.invoiced + f.uninvoiced),
            ],
          })),
        }
      : null;

  // ── 9. Detalle completo por proyecto ──────────────────────
  const projectDetailHeader: PrintSection = {
    title: "Detalle por proyecto",
    isMajorHeading: true,
    description:
      "Estado completo de cada proyecto activo: tipologías fabricadas, componentes, materiales, producción, despacho, stock, valorización y facturación.",
    columns: [],
    rows: [],
  };

  const activeProjects = data.perProjectStats
    .filter((p) => p.totalProducido > 0 || p.totalDespachado > 0 || p.tipObjetivo > 0);

  const projectDetailSections: PrintSection[] = [];
  for (const p of activeProjects) {
    const avance = p.tipObjetivo > 0 ? Math.round((p.tipFabricadas / p.tipObjetivo) * 100) : 0;

    // Stats table for this project
    projectDetailSections.push({
      title: p.projectName,
      description: "Indicadores operativos y financieros en el período seleccionado.",
      columns: [{ header: "Indicador" }, { header: "Valor", align: "right" as const }],
      rows: [
        { cells: ["Tip. fabricadas", `${fmtNum(p.tipFabricadas)} / ${fmtNum(p.tipObjetivo)}`] },
        { cells: ["Avance", `${avance}%`] },
        { cells: ["Fabricados (período)", fmtNum(p.totalProducido)] },
        { cells: ["Despachados (período)", fmtNum(p.totalDespachado)] },
        { cells: ["Stock", fmtNum(p.stock)] },
        { cells: ["Producción valorizada", formatCLP(p.produccionValorizada)] },
        { cells: ["Saldo despachado", formatCLP(p.saldoDespachado)] },
        { cells: ["Saldo por producir", formatCLP(p.saldoPorProducir)] },
        { cells: ["Facturado", formatCLP(p.facturado)] },
        { cells: ["Saldo por facturar", formatCLP(p.saldoPorFacturar)] },
        { cells: ["Saldo en stock", formatCLP(p.saldoEnStock)] },
        { cells: ["Ratio despacho global", `${p.ratioDespachoGlobal}%`] },
      ],
    });

    // Typology breakdown tables for this project
    for (const typ of p.typologies) {
      const components = typ.variables.filter((v) => v.kind !== "material");
      const materials = typ.variables.filter((v) => v.kind === "material");
      const varCols = [
        { header: "Nombre" },
        { header: "Código" },
        { header: "Requerimiento unitario", align: "right" as const },
        { header: "Requerimiento total", align: "right" as const },
        { header: "Fabricación", align: "right" as const },
        { header: "Despacho", align: "right" as const },
        { header: "Stock", align: "right" as const },
        { header: "Saldo por producir", align: "right" as const },
        { header: "Avance fabricación", align: "right" as const },
        { header: "Precio total", align: "right" as const },
      ];

      const mapVarRow = (v: typeof typ.variables[number]) => {
        // Cap dispatched at fabricated so stock is never negative
        const cappedDisp = Math.min(v.dispatched, v.fabricated);
        const stock = v.fabricated - cappedDisp;
        const saldoPorProducir = Math.max(0, v.totalRequired - v.fabricated);
        return {
          cells: [
            v.name,
            v.code,
            fmtNum(v.requiredPerUnit),
            fmtNum(v.totalRequired),
            fmtNum(v.fabricated),
            fmtNum(v.dispatched),
            fmtNum(stock),
            fmtNum(saldoPorProducir),
            `${v.pct}%`,
            formatCLP(v.priceTotal),
          ],
        };
      };

      const rows = [
        ...(components.length > 0
          ? [{ cells: ["COMPONENTES", "", "", "", "", "", "", "", "", ""], isSummary: true as const }, ...components.map(mapVarRow)]
          : []),
        ...(materials.length > 0
          ? [{ cells: ["MATERIALES", "", "", "", "", "", "", "", "", ""], isSummary: true as const }, ...materials.map(mapVarRow)]
          : []),
      ];

      if (rows.length > 0) {
        projectDetailSections.push({
          title: `${typ.name} (${typ.code})`,
          titleRight: `${fmtNum(typ.fabricated)} / ${fmtNum(typ.quantity)} — ${formatCLP(typ.priceTotal)}`,
          columns: varCols,
          rows,
        });
      }
    }
  }

  // ── Totals ────────────────────────────────────────────────
  const totalInv = data.financialRanking.reduce((s, f) => s + f.invoiced, 0);
  const totalUninv = data.financialRanking.reduce((s, f) => s + f.uninvoiced, 0);

  const totals =
    totalInv + totalUninv > 0
      ? [
          { label: "Total facturado", value: formatCLP(totalInv) },
          { label: "Sin facturar", value: formatCLP(totalUninv) },
          { label: "Valor en stock", value: formatCLP(data.stockValue) },
          {
            label: "Total despachado",
            value: formatCLP(totalInv + totalUninv),
            bold: true,
          },
        ]
      : undefined;

  // ── Build document ────────────────────────────────────────
  const sections: PrintSection[] = [
    kpiSection,
    financialSummary,
    projectSection,
    typologySection,
    workTypeSection,
    crewSection,
    workerSection,
    financialByProject,
    ...(projectDetailSections.length > 0 ? [projectDetailHeader, ...projectDetailSections] : []),
  ].filter((s): s is PrintSection => s !== null);

  const page: PrintDocumentOptions = {
    documentType: "Informe KPI",
    documentNumber: periodLabel(data.period),
    date: dateStr,
    meta,
    sections,
    totals,
  };

  openPrintWindow([page]);
}
