"use client";

import { type AnalyticsPeriod, PeriodFilter, filterByPeriod } from "@/components/PeriodFilter";
import { PAGE_SIZE, TablePagination } from "@/components/TablePagination";
import { exportToCsv } from "@/lib/csv-export";
import { formatDateCL } from "@/lib/format";
import type { DispatchEntry } from "@premade/types";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@premade/ui/components/table";
import { IconDownload } from "@tabler/icons-react";
import { useCallback, useMemo, useState } from "react";
import { DispatchByProjectChart } from "./ActivityCharts";

interface Props {
  viewMode: "chart" | "table";
  effectiveDisp: DispatchEntry[];
  projectMap: Map<string, string>;
  productMap: Map<string, string>;
  variableMap: Map<string, string>;
  onRowClick: (dateStr: string) => void;
}

export function DespachosTab({
  viewMode, effectiveDisp, projectMap, productMap, variableMap, onRowClick,
}: Props) {
  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => filterByPeriod(effectiveDisp, period), [effectiveDisp, period]);
  const sorted = useMemo(() => [...filtered].sort((a, b) => b.date.localeCompare(a.date)), [filtered]);
  const paged = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const handleExport = useCallback(() => {
    exportToCsv(
      "despachos",
      ["Fecha", "Proyecto", "Tipología", "Componente", "Cantidad", "N° Guía", "Facturado", "Destino"],
      filtered.map((e) => [
        e.date, projectMap.get(e.projectId) ?? "", productMap.get(e.productId) ?? "",
        variableMap.get(e.variableId) ?? "", String(e.quantity),
        e.guideNumber ?? "", e.invoiced ? "Sí" : "No", e.destination ?? "",
      ]),
    );
  }, [filtered, projectMap, productMap, variableMap]);

  if (filtered.length === 0) {
    return (
      <div className="pt-4 space-y-6">
        <PeriodFilter period={period} onPeriodChange={(p) => { setPeriod(p); setPage(0); }} />
        <p className="text-sm text-gray-400">No hay registros. Click en un día del calendario para registrar.</p>
      </div>
    );
  }

  return (
    <div className="pt-4 space-y-6">
      <PeriodFilter period={period} onPeriodChange={(p) => { setPeriod(p); setPage(0); }} />

      {viewMode === "chart" && (
        <div>
          <p className="text-sm font-medium text-gray-500 mb-2">Despachos por proyecto</p>
          <DispatchByProjectChart dispEntries={filtered} projectMap={projectMap} />
        </div>
      )}

      {viewMode === "table" && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-gray-500">Tabla de despachos</p>
            <button type="button" onClick={handleExport}
              className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-700 transition-colors cursor-pointer">
              <IconDownload className="size-3.5" /> CSV
            </button>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="bg-gris rounded-xl">
                <TableHead>Fecha</TableHead>
                <TableHead>Proyecto</TableHead>
                <TableHead>Componente</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
                <TableHead>N° Guía</TableHead>
                <TableHead>Facturado</TableHead>
                <TableHead>Destino</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paged.map((entry) => (
                <TableRow key={entry.id} className="bg-white hover:bg-gray-100/50 cursor-pointer"
                  onClick={() => onRowClick(entry.date)}>
                  <TableCell className="font-medium">{formatDateCL(entry.date)}</TableCell>
                  <TableCell className="font-medium text-gray-600">{projectMap.get(entry.projectId) ?? "—"}</TableCell>
                  <TableCell className="font-medium text-gray-600">{variableMap.get(entry.variableId) ?? "—"}</TableCell>
                  <TableCell className="font-medium text-right">{entry.quantity}</TableCell>
                  <TableCell className="font-medium text-gray-600">{entry.guideNumber || "—"}</TableCell>
                  <TableCell>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${entry.invoiced ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                      {entry.invoiced ? "Sí" : "No"}
                    </span>
                  </TableCell>
                  <TableCell className="font-medium text-gray-600">{entry.destination || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination total={sorted.length} page={page} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
