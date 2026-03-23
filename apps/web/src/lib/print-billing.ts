import type { BillingEntry, BillingItem } from "@premade/types";
import { formatCLP } from "./format";
import type { PrintDocumentOptions, PrintSection } from "./print-template";
import { openPrintWindow } from "./print-template";

interface ProjectGroup {
  projectName: string;
  items: BillingItem[];
  subtotal: number;
}

interface BillingPrintData {
  crewName: string;
  workerName?: string;
  period: string;
  status: string;
  groups: ProjectGroup[];
  totalAmount: number;
}

/** Build print-ready data for a billing entry */
export function buildBillingPrintData(
  entry: BillingEntry,
  crewMap: Record<string, string>,
  projectMap: Record<string, string>
): BillingPrintData {
  const grouped = new Map<string, ProjectGroup>();

  for (const item of entry.items) {
    const pid = item.projectId ?? entry.projectId ?? "unknown";
    const pname = item.projectName ?? projectMap[pid] ?? pid;
    if (!grouped.has(pid)) {
      grouped.set(pid, { projectName: pname, items: [], subtotal: 0 });
    }
    const g = grouped.get(pid)!;
    g.items.push(item);
    g.subtotal += item.subtotal;
  }

  return {
    crewName: crewMap[entry.crewId] ?? entry.crewId,
    workerName: entry.workerName,
    period: entry.period,
    status: entry.status === "paid" ? "Pagado" : "Pendiente",
    groups: Array.from(grouped.values()),
    totalAmount: entry.totalAmount,
  };
}

/** Open a print window with a billing report */
export function printBillingReport(data: BillingPrintData) {
  const meta: { label: string; value: string }[] = [];

  if (data.workerName) {
    meta.push({ label: "Trabajador", value: data.workerName });
  }
  meta.push({ label: "Cuadrilla", value: data.crewName });
  meta.push({ label: "Estado", value: data.status });

  const sections: PrintSection[] = data.groups.map((g) => ({
    title: g.projectName,
    titleRight: data.groups.length > 1 ? formatCLP(g.subtotal) : undefined,
    columns: [
      { header: "Variable" },
      { header: "Cant.", align: "right" as const },
      { header: "m²", align: "right" as const },
      { header: "Tarifa/m²", align: "right" as const },
      { header: "Subtotal", align: "right" as const },
    ],
    rows: g.items.map((item) => ({
      cells: [
        item.variableCode ? `${item.variableName} ${item.variableCode}` : item.variableName,
        String(item.quantity),
        item.m2 != null ? String(item.m2) : "—",
        item.ratePerM2 ? formatCLP(item.ratePerM2) : "—",
        formatCLP(item.subtotal),
      ],
    })),
  }));

  const docType = data.workerName ? "Informe de Pago — Trabajador" : "Informe de Pago";

  const page: PrintDocumentOptions = {
    documentType: docType,
    documentNumber: data.workerName ?? data.crewName,
    date: data.period,
    meta,
    sections,
    totals: [{ label: "Total", value: formatCLP(data.totalAmount), bold: true }],
  };

  openPrintWindow([page]);
}
