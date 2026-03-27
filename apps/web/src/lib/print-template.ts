/**
 * Shared print template — unified format for all printed documents.
 * Matches Premad invoice/guide visual style:
 * - Logo + company info top-left
 * - Document type box top-right
 * - Metadata row below header
 * - Clean table with bordered header
 * - Totals section bottom-right
 */

// ─── Types ──────────────────────────────────────────────────

export interface PrintColumn {
  header: string;
  /** "left" | "right" | "center". Defaults to "left", last column defaults to "right" */
  align?: "left" | "right" | "center";
}

export interface PrintRow {
  cells: string[];
  /** If true, renders as a subtotal/separator row */
  isSummary?: boolean;
}

export interface PrintSection {
  /** Optional section title (e.g. product name, project name) */
  title?: string;
  /** Shown next to title on the right */
  titleRight?: string;
  /** Optional description paragraph below the title */
  description?: string;
  /** If true, renders as a major divider heading (larger, with border) */
  isMajorHeading?: boolean;
  columns: PrintColumn[];
  rows: PrintRow[];
}

export interface PrintDocumentOptions {
  /** Document type label shown in the top-right box (e.g. "GUÍA DE DESPACHO", "INFORME DE PAGO") */
  documentType: string;
  /** Document number or identifier (e.g. "Nº 001", "Marzo 2026") */
  documentNumber?: string;
  /** Date string displayed in the top-right box */
  date?: string;
  /** Metadata key-value pairs shown below the header */
  meta?: { label: string; value: string }[];
  /** Table sections — each can have its own title and columns */
  sections: PrintSection[];
  /** Totals to display at the bottom-right */
  totals?: { label: string; value: string; bold?: boolean }[];
}

// ─── Shared CSS ─────────────────────────────────────────────

const LOGO_URL = "/premad_logo.png";

function getLogoBase64Url(): string {
  // In print window we use an absolute URL derived from current origin
  return `${window.location.origin}${LOGO_URL}`;
}

const SHARED_CSS = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, sans-serif;
    color: #111;
    padding: 32px;
    font-size: 12px;
    line-height: 1.4;
  }
  @media print {
    body { padding: 20px; }
    .page { page-break-after: always; }
    .page:last-child { page-break-after: auto; }
  }

  /* ── Header ──────────────────────────────────────────── */
  .doc-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 20px;
    padding-bottom: 16px;
    border-bottom: 2px solid #e0e0e0;
  }
  .company-info {
    display: flex;
    gap: 12px;
    align-items: flex-start;
  }
  .company-logo {
    width: 60px;
    height: auto;
    object-fit: contain;
  }
  .company-details {
    font-size: 11px;
    color: #555;
    line-height: 1.5;
  }
  .company-name {
    font-size: 15px;
    font-weight: 700;
    color: #111;
    margin-bottom: 2px;
  }
  .company-subtitle {
    font-size: 10px;
    font-weight: 600;
    color: #888;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 4px;
  }

  /* ── Document box (top-right) ────────────────────────── */
  .doc-box {
    border: 2px solid #c00;
    padding: 10px 16px;
    text-align: center;
    min-width: 180px;
  }
  .doc-type {
    font-size: 12px;
    font-weight: 700;
    color: #c00;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 4px;
  }
  .doc-number {
    font-size: 13px;
    font-weight: 600;
    color: #111;
  }
  .doc-date {
    font-size: 11px;
    color: #666;
    margin-top: 4px;
  }

  /* ── Metadata row ────────────────────────────────────── */
  .meta-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 24px;
    margin-bottom: 20px;
    padding: 10px 12px;
    background: #f8f8f8;
    border: 1px solid #e5e5e5;
    border-radius: 4px;
  }
  .meta-item {}
  .meta-label {
    font-size: 9px;
    font-weight: 700;
    color: #888;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 1px;
  }
  .meta-value {
    font-size: 12px;
    font-weight: 500;
    color: #222;
  }

  /* ── Section title ───────────────────────────────────── */
  .section-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin: 28px 0 8px;
  }
  .section-title {
    font-size: 11px;
    font-weight: 700;
    color: #555;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .section-right {
    font-size: 11px;
    font-weight: 600;
    color: #888;
  }

  /* ── Major heading (divider between global and per-project) */
  .major-heading {
    margin: 40px 0 6px;
    padding: 10px 0 8px;
    border-top: 2px solid #333;
  }
  .major-heading .section-title {
    font-size: 13px;
    font-weight: 700;
    color: #222;
    letter-spacing: 0.8px;
  }

  /* ── Sub-section header (tipología name inside project) */
  .sub-section-header {
    margin: 16px 0 4px;
    font-size: 11px;
    font-weight: 600;
    color: #444;
  }
  .sub-section-label {
    font-size: 9px;
    font-weight: 700;
    color: #999;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    margin: 10px 0 2px;
  }

  /* ── Table ───────────────────────────────────────────── */
  table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 12px;
  }
  thead tr {
    background: #f4f4f4;
  }
  th {
    font-size: 10px;
    font-weight: 700;
    color: #555;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    padding: 7px 8px;
    border-bottom: 2px solid #ddd;
    border-top: 1px solid #ddd;
  }
  td {
    padding: 6px 8px;
    font-size: 12px;
    color: #333;
    border-bottom: 1px solid #eee;
  }
  .align-left { text-align: left; }
  .align-right { text-align: right; }
  .align-center { text-align: center; }
  tr.summary-row td {
    font-size: 11px;
    font-weight: 600;
    color: #888;
    border-top: 1px solid #ddd;
    border-bottom: none;
    padding-top: 4px;
  }

  /* ── Totals ──────────────────────────────────────────── */
  .totals-section {
    display: flex;
    justify-content: flex-end;
    margin-top: 16px;
    padding-top: 12px;
    border-top: 2px solid #e0e0e0;
  }
  .totals-table {
    min-width: 200px;
  }
  .totals-row {
    display: flex;
    justify-content: space-between;
    padding: 3px 0;
    font-size: 12px;
    color: #555;
  }
  .totals-row.bold {
    font-size: 14px;
    font-weight: 700;
    color: #111;
    padding-top: 6px;
    margin-top: 4px;
    border-top: 1px solid #ddd;
  }
  .totals-label { margin-right: 24px; }
  .totals-value { font-weight: 600; text-align: right; }
`;

// ─── Render ─────────────────────────────────────────────────

function renderMeta(meta: { label: string; value: string }[]): string {
  if (!meta.length) return "";
  return `
    <div class="meta-row">
      ${meta
        .map(
          (m) => `
        <div class="meta-item">
          <div class="meta-label">${m.label}</div>
          <div class="meta-value">${m.value}</div>
        </div>
      `
        )
        .join("")}
    </div>`;
}

function resolveAlign(col: PrintColumn, idx: number, total: number): string {
  if (col.align) return col.align;
  return idx === total - 1 ? "right" : "left";
}

function renderSection(section: PrintSection): string {
  const colCount = section.columns.length;
  const headerClass = section.isMajorHeading ? "section-header major-heading" : "section-header";
  const titleHtml = section.title
    ? `<div class="${headerClass}">
        <div class="section-title">${section.title}</div>
        ${section.titleRight ? `<div class="section-right">${section.titleRight}</div>` : ""}
       </div>`
    : "";

  const descHtml = section.description
    ? `<p style="font-size:10px;color:#888;margin:2px 0 8px 0;line-height:1.5;">${section.description}</p>`
    : "";

  const headerCells = section.columns
    .map((col, i) => {
      const align = resolveAlign(col, i, colCount);
      return `<th class="align-${align}">${col.header}</th>`;
    })
    .join("");

  const bodyRows = section.rows
    .map((row) => {
      const cls = row.isSummary ? ' class="summary-row"' : "";
      const cells = row.cells
        .map((cell, i) => {
          const align = resolveAlign(section.columns[i]!, i, colCount);
          return `<td class="align-${align}">${cell}</td>`;
        })
        .join("");
      return `<tr${cls}>${cells}</tr>`;
    })
    .join("");

  return `
    ${titleHtml}
    ${descHtml}
    <table>
      <thead><tr>${headerCells}</tr></thead>
      <tbody>${bodyRows}</tbody>
    </table>`;
}

function renderTotals(totals: { label: string; value: string; bold?: boolean }[]): string {
  if (!totals.length) return "";
  return `
    <div class="totals-section">
      <div class="totals-table">
        ${totals
          .map(
            (t) => `
          <div class="totals-row${t.bold ? " bold" : ""}">
            <span class="totals-label">${t.label}</span>
            <span class="totals-value">${t.value}</span>
          </div>
        `
          )
          .join("")}
      </div>
    </div>`;
}

// ─── Public API ─────────────────────────────────────────────

/**
 * Opens a print window with a professionally formatted document.
 * Can render multiple pages (e.g. multiple guides).
 */
export function openPrintWindow(pages: PrintDocumentOptions[]) {
  const w = window.open("", "_blank", "width=800,height=700");
  if (!w) return;

  const logoUrl = getLogoBase64Url();

  const pagesHtml = pages
    .map(
      (page) => `
    <div class="page">
      <div class="doc-header">
        <div class="company-info">
          <img src="${logoUrl}" class="company-logo" alt="Premad" />
          <div class="company-details">
            <div class="company-name">CARPO Y LAGOS SPA</div>
            <div class="company-subtitle">Construcción Modular Premad</div>
            <div>Jaime Repullo 2233, Depto. OF 3</div>
            <div>Talcahuano - Talcahuano</div>
            <div>Fono: +56 41 3213138</div>
          </div>
        </div>
        <div class="doc-box">
          <div class="doc-type">${page.documentType}</div>
          ${page.documentNumber ? `<div class="doc-number">${page.documentNumber}</div>` : ""}
          ${page.date ? `<div class="doc-date">${page.date}</div>` : ""}
        </div>
      </div>
      ${page.meta ? renderMeta(page.meta) : ""}
      ${page.sections.map(renderSection).join("")}
      ${page.totals ? renderTotals(page.totals) : ""}
    </div>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>${pages[0]?.documentType ?? "Documento"}</title>
<style>${SHARED_CSS}</style>
</head>
<body>
${pagesHtml}
</body>
</html>`;

  w.document.write(html);
  w.document.close();

  // Wait for the logo to load before printing
  const img = w.document.querySelector("img");
  if (img && !img.complete) {
    img.onload = () => {
      w.focus();
      w.print();
    };
    img.onerror = () => {
      w.focus();
      w.print();
    };
  } else {
    w.focus();
    w.print();
  }
}
