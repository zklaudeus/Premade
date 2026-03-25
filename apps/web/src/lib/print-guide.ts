import type { DispatchEntry } from "@premade/types";
import { formatCLP, formatDateShort } from "./format";
import type { PrintDocumentOptions, PrintSection } from "./print-template";
import { openPrintWindow } from "./print-template";

interface ProductGroup {
  productName: string;
  rows: { variableName: string; quantity: number; price: number; subtotal: number }[];
  total: number;
}

interface ProjectSection {
  projectName: string;
  productGroups: ProductGroup[];
  total: number;
}

interface GuideData {
  guideNumber: string;
  date: string;
  totalQty: number;
  projectSections: ProjectSection[];
  grandTotal: number;
}

/** Build print-ready data for a single guide */
export function buildGuideData(
  guideNumber: string,
  entries: DispatchEntry[],
  variableMap: Record<string, { name: string; code?: string; price: number }>,
  productMap: Record<string, string>,
  projectMap?: Record<string, string>
): GuideData {
  const guideEntries = entries.filter((e) => e.guideNumber === guideNumber);
  const date = guideEntries[0]?.date ?? "";
  const totalQty = guideEntries.reduce((s, e) => s + e.quantity, 0);

  // Group by project → product → variable
  const byProject = new Map<string, Map<string, Map<string, { qty: number; price: number }>>>();
  for (const e of guideEntries) {
    if (!byProject.has(e.projectId)) byProject.set(e.projectId, new Map());
    const byProduct = byProject.get(e.projectId)!;
    if (!byProduct.has(e.productId)) byProduct.set(e.productId, new Map());
    const vars = byProduct.get(e.productId)!;
    const prev = vars.get(e.variableId) ?? { qty: 0, price: 0 };
    prev.qty += e.quantity;
    prev.price = variableMap[e.variableId]?.price ?? 0;
    vars.set(e.variableId, prev);
  }

  const projectSections: ProjectSection[] = [];
  for (const [projectId, byProduct] of byProject) {
    const productGroups: ProductGroup[] = [];
    let projTotal = 0;
    for (const [productId, vars] of byProduct) {
      const rows: ProductGroup["rows"] = [];
      let total = 0;
      for (const [variableId, { qty, price }] of vars) {
        const subtotal = qty * price;
        total += subtotal;
        const vName = variableMap[variableId]?.name ?? variableId;
        const vCode = variableMap[variableId]?.code;
        rows.push({
          variableName: vCode ? `${vName} ${vCode}` : vName,
          quantity: qty,
          price,
          subtotal,
        });
      }
      projTotal += total;
      productGroups.push({ productName: productMap[productId] ?? productId, rows, total });
    }
    projectSections.push({
      projectName: projectMap?.[projectId] ?? projectId,
      productGroups,
      total: projTotal,
    });
  }

  return {
    guideNumber,
    date,
    totalQty,
    projectSections,
    grandTotal: projectSections.reduce((s, ps) => s + ps.total, 0),
  };
}

/** Open a print window with one or more guides */
export function printGuides(guides: GuideData[]) {
  const pages: PrintDocumentOptions[] = guides.map((g) => {
    const sections: PrintSection[] = [];
    const multiProject = g.projectSections.length > 1;

    for (const projSection of g.projectSections) {
      for (const gr of projSection.productGroups) {
        const title = multiProject
          ? `${projSection.projectName} — ${gr.productName}`
          : gr.productName;
        sections.push({
          title,
          titleRight: formatCLP(gr.total),
          columns: [
            { header: "Componente" },
            { header: "Cant.", align: "right" as const },
            { header: "Precio Unit.", align: "right" as const },
            { header: "Subtotal", align: "right" as const },
          ],
          rows: gr.rows.map((r) => ({
            cells: [r.variableName, String(r.quantity), formatCLP(r.price), formatCLP(r.subtotal)],
          })),
        });
      }
    }

    return {
      documentType: "Guía de Despacho",
      documentNumber: `Nº ${g.guideNumber}`,
      date: g.date ? formatDateShort(g.date) : undefined,
      meta: [{ label: "Total ítems", value: String(g.totalQty) }],
      sections,
      totals: [{ label: "Total guía", value: formatCLP(g.grandTotal), bold: true }],
    };
  });

  openPrintWindow(pages);
}
