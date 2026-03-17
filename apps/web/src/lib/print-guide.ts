import type { DispatchEntry } from "@premade/types";
import { formatCLP, formatDateShort } from "./format";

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
  variableMap: Record<string, { name: string; price: number }>,
  productMap: Record<string, string>,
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

  return { guideNumber, date, totalQty, groups, grandTotal: groups.reduce((s, g) => s + g.total, 0) };
}

/** Open a print window with one or more guides */
export function printGuides(guides: GuideData[]) {
  const w = window.open("", "_blank", "width=800,height=600");
  if (!w) return;

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Guías de despacho</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111; padding: 24px; font-size: 13px; }
  .guide { page-break-after: always; margin-bottom: 32px; }
  .guide:last-child { page-break-after: auto; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; padding-bottom: 12px; border-bottom: 2px solid #e5e5e5; }
  .header h1 { font-size: 18px; font-weight: 600; }
  .header .meta { text-align: right; font-size: 12px; color: #666; }
  .product-title { font-size: 11px; font-weight: 600; color: #888; text-transform: uppercase; letter-spacing: 0.5px; margin: 16px 0 8px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 11px; font-weight: 600; color: #666; padding: 6px 8px; border-bottom: 1px solid #ddd; }
  th:not(:first-child) { text-align: right; }
  td { padding: 5px 8px; font-size: 13px; border-bottom: 1px solid #f0f0f0; }
  td:not(:first-child) { text-align: right; }
  .subtotal-row td { border-top: 1px solid #ddd; font-size: 11px; color: #888; }
  .grand-total { display: flex; justify-content: space-between; margin-top: 16px; padding-top: 12px; border-top: 2px solid #e5e5e5; font-weight: 600; font-size: 15px; }
  @media print { body { padding: 0; } .guide { margin-bottom: 0; } }
</style>
</head>
<body>
${guides.map((g) => `
<div class="guide">
  <div class="header">
    <h1>Guía ${g.guideNumber}</h1>
    <div class="meta">
      <div>${g.date ? formatDateShort(g.date) : ""}</div>
      <div>${g.totalQty} items</div>
    </div>
  </div>
  ${g.groups.map((gr) => `
  <div class="product-title">${gr.productName}</div>
  <table>
    <thead><tr><th>Componente</th><th>Cant.</th><th>Precio</th><th>Subtotal</th></tr></thead>
    <tbody>
      ${gr.rows.map((r) => `<tr><td>${r.variableName}</td><td>${r.quantity}</td><td>${formatCLP(r.price)}</td><td>${formatCLP(r.subtotal)}</td></tr>`).join("")}
      <tr class="subtotal-row"><td colspan="3">Subtotal tipología</td><td>${formatCLP(gr.total)}</td></tr>
    </tbody>
  </table>
  `).join("")}
  <div class="grand-total"><span>Total guía</span><span>${formatCLP(g.grandTotal)}</span></div>
</div>
`).join("")}
</body>
</html>`;

  w.document.write(html);
  w.document.close();
  w.focus();
  w.print();
}
