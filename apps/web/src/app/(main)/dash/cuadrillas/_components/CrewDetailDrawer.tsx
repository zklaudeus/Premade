"use client";

import { formatCLP, formatDateShort } from "@/lib/format";
import type { Crew, ProductionEntry, Worker } from "@premade/types";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@premade/ui/components/drawer";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { useMemo } from "react";

interface CrewDetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crew: Crew | null;
  workers: Worker[];
  prodEntries: ProductionEntry[];
  variableMap: Map<string, { m2?: number; name?: string }>;
  workTypeMap: Map<string, string>;
  workTypeRateMap: Map<string, number>;
  varWorkTypeMap: Map<string, string[]>;
}

interface DayRow {
  date: string;
  quantity: number;
  m2: number;
  payment: number;
}

interface WtRow {
  name: string;
  m2: number;
  payment: number;
}

export function CrewDetailDrawer({
  open,
  onOpenChange,
  crew,
  workers,
  prodEntries,
  variableMap,
  workTypeMap,
  workTypeRateMap,
  varWorkTypeMap,
}: CrewDetailDrawerProps) {
  const crewEntries = useMemo(
    () => (crew ? prodEntries.filter((e) => e.crewId === crew.id) : []),
    [prodEntries, crew]
  );

  const activeMembers = useMemo(() => {
    if (!crew?.members) return [];
    const workerMap = new Map<string, Worker>();
    for (const w of workers) workerMap.set(w.id, w);
    return crew.members
      .filter((m) => !m.endDate)
      .map((m) => workerMap.get(m.workerId)?.name ?? "Desconocido");
  }, [crew, workers]);

  const { byDate, byWorkType, totalQty, totalM2, totalPayment } = useMemo(() => {
    const dateMap = new Map<string, DayRow>();
    const wtMap = new Map<string, WtRow>();
    let qty = 0;
    let m2Total = 0;
    let payTotal = 0;

    function entryM2(e: ProductionEntry): number {
      return e.quantity * (variableMap.get(e.variableId)?.m2 ?? 0);
    }

    function entryPayment(e: ProductionEntry): number {
      const m2 = variableMap.get(e.variableId)?.m2 ?? 0;
      if (m2 === 0) return 0;
      const wtId = e.workTypeId ?? varWorkTypeMap.get(e.variableId)?.[0];
      if (!wtId) return 0;
      const rate = workTypeRateMap.get(wtId) ?? 0;
      return e.quantity * m2 * rate;
    }

    for (const e of crewEntries) {
      const em2 = entryM2(e);
      const ep = entryPayment(e);
      qty += e.quantity;
      m2Total += em2;
      payTotal += ep;

      // By date
      const prev = dateMap.get(e.date) ?? { date: e.date, quantity: 0, m2: 0, payment: 0 };
      prev.quantity += e.quantity;
      prev.m2 += em2;
      prev.payment += ep;
      dateMap.set(e.date, prev);

      // By work type
      const wtId = e.workTypeId ?? varWorkTypeMap.get(e.variableId)?.[0];
      if (wtId) {
        const wtName = workTypeMap.get(wtId) ?? wtId;
        const wprev = wtMap.get(wtName) ?? { name: wtName, m2: 0, payment: 0 };
        wprev.m2 += em2;
        wprev.payment += ep;
        wtMap.set(wtName, wprev);
      }
    }

    return {
      byDate: Array.from(dateMap.values()).sort((a, b) => b.date.localeCompare(a.date)),
      byWorkType: Array.from(wtMap.values()).sort((a, b) => b.m2 - a.m2),
      totalQty: qty,
      totalM2: Math.round(m2Total * 10) / 10,
      totalPayment: Math.round(payTotal),
    };
  }, [crewEntries, variableMap, varWorkTypeMap, workTypeMap, workTypeRateMap]);

  return (
    <Drawer direction="right" open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-full w-full max-w-[28rem] ml-auto">
        <DrawerHeader>
          <DrawerTitle className="text-lg font-medium">{crew?.name ?? ""}</DrawerTitle>
          <DrawerDescription className="text-sm text-gray-500">
            Detalle de producción
          </DrawerDescription>
        </DrawerHeader>

        <div className="px-4 space-y-6 overflow-y-auto hide-scrollbar flex-1">
          {/* Members */}
          {activeMembers.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1.5">Integrantes</p>
              <div className="flex flex-wrap gap-1.5">
                {activeMembers.map((name) => (
                  <span
                    key={name}
                    className="inline-flex items-center rounded-full bg-gris px-2.5 py-1 text-xs font-medium text-gray-700"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Summary KPIs */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-xs font-medium text-gray-500">Componentes</p>
              <p className="text-xl font-medium mt-0.5">{totalQty.toLocaleString("es-CL")}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500">m² producidos</p>
              <p className="text-xl font-medium mt-0.5">{totalM2.toLocaleString("es-CL")}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500">Pago estimado</p>
              <p className="text-xl font-medium mt-0.5">{formatCLP(totalPayment)}</p>
            </div>
          </div>

          {/* By work type */}
          {byWorkType.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">Por tipo de trabajo</p>
              <Table>
                <TableHeader>
                  <TableRow className="bg-gris rounded-xl">
                    <TableHead>Tipo</TableHead>
                    <TableHead className="text-right">m²</TableHead>
                    <TableHead className="text-right">Pago est.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {byWorkType.map((row) => (
                    <TableRow key={row.name} className="bg-white hover:bg-gray-100/50">
                      <TableCell className="font-medium">{row.name}</TableCell>
                      <TableCell className="font-medium text-right">
                        {Math.round(row.m2).toLocaleString("es-CL")}
                      </TableCell>
                      <TableCell className="font-medium text-right text-gray-600">
                        {formatCLP(row.payment)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Production by day */}
          {byDate.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">Producción por día</p>
              <Table>
                <TableHeader>
                  <TableRow className="bg-gris rounded-xl">
                    <TableHead>Fecha</TableHead>
                    <TableHead className="text-right">m²</TableHead>
                    <TableHead className="text-right">Pago</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {byDate.slice(0, 15).map((row) => (
                    <TableRow key={row.date} className="bg-white hover:bg-gray-100/50">
                      <TableCell className="font-medium">{formatDateShort(row.date)}</TableCell>
                      <TableCell className="font-medium text-right">
                        {Math.round(row.m2).toLocaleString("es-CL")}
                      </TableCell>
                      <TableCell className="font-medium text-right text-gray-600">
                        {row.payment > 0 ? formatCLP(row.payment) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {byDate.length > 15 && (
                <p className="text-xs text-gray-400 font-medium mt-1 text-center">
                  +{byDate.length - 15} más
                </p>
              )}
            </div>
          )}

          {crewEntries.length === 0 && (
            <div className="flex items-center justify-center py-10">
              <p className="text-sm font-medium text-gray-400">Sin producción registrada</p>
            </div>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
