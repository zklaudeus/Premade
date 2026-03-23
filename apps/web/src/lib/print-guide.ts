import type { DispatchEntry } from "@premade/types";
import { formatCLP, formatDateShort } from "./format";
import type { PrintDocumentOptions, PrintSection } from "./print-template";
import { openPrintWindow } from "./print-template";

interface ProductGroup {
  productName: string;
  rows: { variableName: string; quantity: number; price: number; subtotal: number }[];
  total: number;
}

interface GuideData {
  guideNumber: string;
  date: string;
  totalQty: number;
  groups: ProductGroup[];
  grandTotal: number;
}

/** Build print-ready data for a single guide */
export function buildGuideData(
  guideNumber: string,
  entries: DispatchEntry[],
  variableMap: Record<string, { name: string; code?: string; price: number }>,
  productMap: Record<string, string>
): GuideData {
  const guideEntries = entries.filter((e) => e.guideNumber === guideNumber);
  const date = guideEntries[0]?.date ?? "";
  const totalQty = guideEntries.reduce((s, e) => s + e.quantity, 0);

  const byProduct = new Map<string, Map<string, { qty: number; price: number }>>();
  for (const e of guideEntries) {
    if (!byProduct.has(e.productId)) byProduct.set(e.productId, new Map());
    const vars = byProduct.get(e.productId)!;
    const prev = vars.get(e.variableId) ?? { qty: 0, price: 0 };
    prev.qty += e.quantity;
    prev.price = variableMap[e.variableId]?.price ?? 0;
    vars.set(e.variableId, prev);
  }

  const groups: ProductGroup[] = [];
  for (const [productId, vars] of byProduct) {
    const rows: ProductGroup["rows"] = [];
    let total = 0;
    for (const [variableId, { qty, price }] of vars) {
      const subtotal = qty * price;
      total += subtotal;
      rows.push({
        variableName: variableMap[variableId]?.name ?? variableId,
        quantity: qty,
        price,
        subtotal,
      });
    }
    groups.push({ productName: productMap[productId] ?? productId, rows, total });
  }

  return {
    guideNumber,
    date,
    totalQty,
    groups,
    grandTotal: groups.reduce((s, g) => s + g.total, 0),
  };
}

/** Open a print window with one or more guides */
export function printGuides(guides: GuideData[]) {
  const pages: PrintDocumentOptions[] = guides.map((g) => {
    const sections: PrintSection[] = g.groups.map((gr) => ({
      title: gr.productName,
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
    }));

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
