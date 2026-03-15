"use client";

import { type AnalyticsPeriod, PeriodFilter, filterByPeriod } from "@/components/PeriodFilter";
import { PAGE_SIZE, TablePagination } from "@/components/TablePagination";
import { exportToCsv } from "@/lib/csv-export";
import { formatDateCL } from "@/lib/format";
import type { ProductionEntry } from "@premade/types";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@premade/ui/components/table";
import { IconDownload } from "@tabler/icons-react";
import { useCallback, useMemo, useState } from "react";
import { CrewProductionChart } from "./ActivityCharts";

interface Props {
  viewMode: "chart" | "table";
  effectiveProd: ProductionEntry[];
  projectMap: Map<string, string>;
  productMap: Map<string, string>;
  variableMap: Map<string, string>;
  crewMap: Map<string, string>;
  onRowClick: (dateStr: string) => void;
}

export function ProduccionTab({
  viewMode, effectiveProd, projectMap, productMap, variableMap, crewMap, onRowClick,
}: Props) {
  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => filterByPeriod(effectiveProd, period), [effectiveProd, period]);
  const sorted = useMemo(() => [...filtered].sort((a, b) => b.date.localeCompare(a.date)), [filtered]);
  const paged = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const handleExport = useCallback(() => {
    exportToCsv(
      "produccion",
      ["Fecha", "Proyecto", "Tipología", "Componente", "Cuadrilla", "Cantidad"],
      filtered.map((e) => [
        e.date, projectMap.get(e.projectId) ?? "", productMap.get(e.productId) ?? "",
        variableMap.get(e.variableId) ?? "", crewMap.get(e.crewId) ?? "", String(e.quantity),
      ]),
    );
  }, [filtered, projectMap, productMap, variableMap, crewMap]);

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
          <p className="text-sm font-medium text-gray-500 mb-2">Producción por cuadrilla</p>
          <CrewProductionChart prodEntries={filtered} crewMap={crewMap} />
        </div>
      )}

      {viewMode === "table" && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-gray-500">Tabla de producción</p>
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
                <TableHead>Tipología</TableHead>
                <TableHead>Componente</TableHead>
                <TableHead>Cuadrilla</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paged.map((entry) => (
                <TableRow key={entry.id} className="bg-white hover:bg-gray-100/50 cursor-pointer"
                  onClick={() => onRowClick(entry.date)}>
                  <TableCell className="font-medium">{formatDateCL(entry.date)}</TableCell>
                  <TableCell className="font-medium text-gray-600">{projectMap.get(entry.projectId) ?? "—"}</TableCell>
                  <TableCell className="font-medium text-gray-600">{productMap.get(entry.productId) ?? "—"}</TableCell>
                  <TableCell className="font-medium text-gray-600">{variableMap.get(entry.variableId) ?? "—"}</TableCell>
                  <TableCell className="font-medium text-gray-600">{crewMap.get(entry.crewId) ?? "—"}</TableCell>
                  <TableCell className="font-medium text-right">{entry.quantity}</TableCell>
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
