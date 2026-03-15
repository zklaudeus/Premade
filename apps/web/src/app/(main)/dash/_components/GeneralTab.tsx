"use client";

import { ChartTooltip } from "@/components/ChartTooltip";
import { type AnalyticsPeriod, PeriodFilter, filterByPeriod } from "@/components/PeriodFilter";
import { PAGE_SIZE, TablePagination } from "@/components/TablePagination";
import { exportToCsv } from "@/lib/csv-export";
import { formatDateCL } from "@/lib/format";
import type { DispatchEntry, ProductionEntry } from "@premade/types";
import { Separator } from "@premade/ui/components/separator";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@premade/ui/components/table";
import { IconDownload } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CasasFabricadasRow } from "../_hooks/useDashboardData";
import { ProductionDispatchChart } from "./ActivityCharts";

interface Props {
  viewMode: "chart" | "table";
  effectiveProd: ProductionEntry[];
  effectiveDisp: DispatchEntry[];
  projectMap: Map<string, string>;
  productMap: Map<string, string>;
  variableMap: Map<string, string>;
  crewMap: Map<string, string>;
  casasFabricadas: CasasFabricadasRow[];
  casasByProject: { name: string; fabricadas: number; objetivo: number }[];
  totalCasasFab: number;
  totalCasasObj: number;
  onRowClick: (dateStr: string) => void;
}

export function GeneralTab({
  viewMode, effectiveProd, effectiveDisp,
  projectMap, productMap, variableMap, crewMap,
  casasFabricadas, casasByProject, totalCasasFab, totalCasasObj,
  onRowClick,
}: Props) {
  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");
  const [page, setPage] = useState(0);

  const filteredProd = useMemo(() => filterByPeriod(effectiveProd, period), [effectiveProd, period]);
  const filteredDisp = useMemo(() => filterByPeriod(effectiveDisp, period), [effectiveDisp, period]);

  const allRows = useMemo(
    () =>
      [
        ...filteredProd.map((e) => ({ ...e, _kind: "prod" as const })),
        ...filteredDisp.map((e) => ({ ...e, _kind: "disp" as const })),
      ].sort((a, b) => b.date.localeCompare(a.date)),
    [filteredProd, filteredDisp],
  );

  const pagedRows = allRows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const isEmpty = filteredProd.length === 0 && filteredDisp.length === 0;

  function handleExportCsv() {
    const all = [
      ...filteredProd.map((e) => ({
        date: e.date, tipo: "Producción",
        proyecto: projectMap.get(e.projectId) ?? "",
        tipologia: productMap.get(e.productId) ?? "",
        componente: variableMap.get(e.variableId) ?? "",
        cuadrilla: crewMap.get(e.crewId) ?? "",
        cantidad: String(e.quantity),
      })),
      ...filteredDisp.map((e) => ({
        date: e.date, tipo: "Despacho",
        proyecto: projectMap.get(e.projectId) ?? "",
        tipologia: productMap.get(e.productId) ?? "",
        componente: variableMap.get(e.variableId) ?? "",
        cuadrilla: "",
        cantidad: String(e.quantity),
      })),
    ].sort((a, b) => b.date.localeCompare(a.date));

    exportToCsv(
      "general",
      ["Fecha", "Tipo", "Proyecto", "Tipología", "Componente", "Cuadrilla", "Cantidad"],
      all.map((r) => [r.date, r.tipo, r.proyecto, r.tipologia, r.componente, r.cuadrilla, r.cantidad]),
    );
  }

  return (
    <div className="pt-4 space-y-6">
      <PeriodFilter period={period} onPeriodChange={(p) => { setPeriod(p); setPage(0); }} />

      {isEmpty ? (
        <p className="text-sm text-gray-400">No hay registros aún.</p>
      ) : (
        <>
          {viewMode === "chart" && (
            <div>
              <p className="text-sm font-medium text-gray-500 mb-2">Producción vs Despacho</p>
              <ProductionDispatchChart prodEntries={filteredProd} dispEntries={filteredDisp} />
            </div>
          )}

          {viewMode === "table" && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-gray-500">Registros</p>
                <button type="button" onClick={handleExportCsv}
                  className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-700 transition-colors cursor-pointer">
                  <IconDownload className="size-3.5" /> CSV
                </button>
              </div>
              <Table>
                <TableHeader>
                  <TableRow className="bg-gris rounded-xl">
                    <TableHead>Fecha</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Proyecto</TableHead>
                    <TableHead>Componente</TableHead>
                    <TableHead className="text-right">Cantidad</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedRows.map((entry) => (
                    <TableRow key={entry.id} className="bg-white hover:bg-gray-100/50 cursor-pointer"
                      onClick={() => onRowClick(entry.date)}>
                      <TableCell className="font-medium">{formatDateCL(entry.date)}</TableCell>
                      <TableCell className="font-medium text-gray-600">
                        {entry._kind === "prod" ? (
                          <span className="inline-flex items-center gap-1">
                            <img src="/produccion.png" alt="" className="size-3.5" /> Producción
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <img src="/despacho.png" alt="" className="size-3.5" /> Despacho
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="font-medium text-gray-600">{projectMap.get(entry.projectId) ?? "—"}</TableCell>
                      <TableCell className="font-medium text-gray-600">{variableMap.get(entry.variableId) ?? "—"}</TableCell>
                      <TableCell className="font-medium text-right">{entry.quantity}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <TablePagination total={allRows.length} page={page} onPageChange={setPage} />
            </div>
          )}

          {casasFabricadas.length > 0 && (
            <>
              <Separator className="bg-gray-200" />
              <div>
                <div className="flex items-center justify-center mb-2">
                  <p className="text-lg font-medium text-black">
                    Tipologías fabricadas -
                    <span className="ml-2 text-gray-900">{totalCasasFab} / {totalCasasObj}</span>
                  </p>
                </div>
                {casasByProject.length > 0 && (
                  <div className="mb-4 mx-auto max-w-2xl">
                    <ResponsiveContainer width="100%" height={Math.max(120, casasByProject.length * 44)}>
                      <BarChart data={casasByProject} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 10, fill: "#999" }} tickLine={false} axisLine={false} />
                        <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#666" }} tickLine={false} axisLine={false} width={140} />
                        <Tooltip content={<ChartTooltip />} />
                        <Bar dataKey="fabricadas" fill="#333" radius={[0, 4, 4, 0]} name="Fabricadas" />
                        <Bar dataKey="objetivo" fill="#e5e7eb" radius={[0, 4, 4, 0]} name="Objetivo" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gris rounded-xl">
                      <TableHead>Proyecto</TableHead>
                      <TableHead>Tipología</TableHead>
                      <TableHead className="text-right">Fabricadas</TableHead>
                      <TableHead className="text-right">Objetivo</TableHead>
                      <TableHead className="text-right">%</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {casasFabricadas.map((row) => (
                      <TableRow key={`${row.projectId}-${row.productId}`} className="bg-white hover:bg-gray-100/50">
                        <TableCell className="font-medium text-gray-600">{row.projectName}</TableCell>
                        <TableCell className="font-medium">{row.productName}</TableCell>
                        <TableCell className="font-medium text-right">{row.casasFabricadas}</TableCell>
                        <TableCell className="font-medium text-right text-gray-500">{row.objective}</TableCell>
                        <TableCell className="font-medium text-right">
                          <span className={row.porcentaje >= 100 ? "text-green-700" : row.porcentaje >= 50 ? "text-amber-600" : "text-gray-600"}>
                            {row.porcentaje}%
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
