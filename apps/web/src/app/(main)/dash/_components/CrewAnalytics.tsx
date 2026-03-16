"use client";

import { formatCLP, formatDateShort } from "@/lib/format";
import type { ProductionEntry } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { Separator } from "@premade/ui/components/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { IconChevronDown, IconChevronRight, IconDots } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { VariableWithContext } from "./AnalyticsDrawer";

// ─── Types ──────────────────────────────────────────────────

interface CrewAnalyticsProps {
  crews: Array<{ id: string; name: string }>;
  prodEntries: ProductionEntry[];
  allVariables: VariableWithContext[];
  projectMap: Map<string, string>;
  productMap: Map<string, string>;
  workTypeMap: Map<string, string>;
  /** workTypeId → ratePerM2 (CLP) */
  workTypeRateMap: Map<string, number>;
  varWorkTypeMap: Map<string, string[]>;
  onEditCrew?: (crew: { id: string; name: string }) => void;
  onDeleteCrew?: (crew: { id: string; name: string }) => void;
  onDuplicateCrew?: (crew: { id: string; name: string }) => void;
}

interface CrewStat {
  id: string;
  name: string;
  totalProduced: number;
  totalM2: number;
  totalPayment: number;
  daysWorked: number;
  avgDaily: number;
  topPanels: Array<{ name: string; quantity: number }>;
  topWorkTypes: Array<{ name: string; quantity: number; payment: number }>;
  topProducts: Array<{ name: string; quantity: number }>;
  topProjects: Array<{ name: string; quantity: number }>;
  byDate: Array<{ date: string; quantity: number; payment: number }>;
}

// ─── Component ──────────────────────────────────────────────

export function CrewAnalytics({
  crews,
  prodEntries,
  allVariables,
  projectMap,
  productMap,
  workTypeMap,
  workTypeRateMap,
  varWorkTypeMap,
  onEditCrew,
  onDeleteCrew,
  onDuplicateCrew,
}: CrewAnalyticsProps) {
  const [expandedCrew, setExpandedCrew] = useState<string | null>(null);

  const variableMap = useMemo(() => new Map(allVariables.map((v) => [v.id, v])), [allVariables]);

  const crewStats = useMemo(() => {
    const stats: CrewStat[] = [];

    // Helper: calc payment for a single entry
    function entryPayment(e: ProductionEntry): number {
      const v = variableMap.get(e.variableId);
      const m2 = v?.m2 ?? 0;
      if (m2 === 0) return 0;
      // Use entry's workTypeId first, else first from variable workTypeIds
      const wtId = e.workTypeId ?? varWorkTypeMap.get(e.variableId)?.[0];
      if (!wtId) return 0;
      const rate = workTypeRateMap.get(wtId) ?? 0;
      return e.quantity * m2 * rate;
    }

    for (const crew of crews) {
      const crewEntries = prodEntries.filter((e) => e.crewId === crew.id);
      const totalProduced = crewEntries.reduce((s, e) => s + e.quantity, 0);

      // Total m²
      let totalM2 = 0;
      for (const e of crewEntries) {
        const m2 = variableMap.get(e.variableId)?.m2 ?? 0;
        totalM2 += e.quantity * m2;
      }

      // Total payment
      let totalPayment = 0;
      for (const e of crewEntries) {
        totalPayment += entryPayment(e);
      }

      // By date (with payment)
      const byDateMap = new Map<string, { quantity: number; payment: number }>();
      for (const e of crewEntries) {
        const prev = byDateMap.get(e.date) ?? { quantity: 0, payment: 0 };
        prev.quantity += e.quantity;
        prev.payment += entryPayment(e);
        byDateMap.set(e.date, prev);
      }
      const byDate = Array.from(byDateMap.entries())
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([date, v]) => ({ date, quantity: v.quantity, payment: v.payment }));

      const daysWorked = byDate.length;
      const avgDaily = daysWorked > 0 ? Math.round(totalProduced / daysWorked) : 0;

      // Top panels (variables)
      const panelMap = new Map<string, number>();
      for (const e of crewEntries) {
        const varName = variableMap.get(e.variableId)?.name ?? e.variableId;
        panelMap.set(varName, (panelMap.get(varName) ?? 0) + e.quantity);
      }
      const topPanels = Array.from(panelMap.entries())
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
        .map(([name, quantity]) => ({ name, quantity }));

      // Top work types with payment
      const wtMap = new Map<string, { quantity: number; payment: number }>();
      for (const e of crewEntries) {
        const wtId = e.workTypeId ?? varWorkTypeMap.get(e.variableId)?.[0];
        if (!wtId) continue;
        const wtName = workTypeMap.get(wtId) ?? wtId;
        const prev = wtMap.get(wtName) ?? { quantity: 0, payment: 0 };
        prev.quantity += e.quantity;
        prev.payment += entryPayment(e);
        wtMap.set(wtName, prev);
      }
      const topWorkTypes = Array.from(wtMap.entries())
        .sort(([, a], [, b]) => b.quantity - a.quantity)
        .slice(0, 5)
        .map(([name, v]) => ({ name, quantity: v.quantity, payment: v.payment }));

      // Top products
      const prodMap = new Map<string, number>();
      for (const e of crewEntries) {
        const prodName = productMap.get(e.productId) ?? e.productId;
        prodMap.set(prodName, (prodMap.get(prodName) ?? 0) + e.quantity);
      }
      const topProducts = Array.from(prodMap.entries())
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
        .map(([name, quantity]) => ({ name, quantity }));

      // Top projects
      const projMap = new Map<string, number>();
      for (const e of crewEntries) {
        const projName = projectMap.get(e.projectId) ?? e.projectId;
        projMap.set(projName, (projMap.get(projName) ?? 0) + e.quantity);
      }
      const topProjects = Array.from(projMap.entries())
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
        .map(([name, quantity]) => ({ name, quantity }));

      stats.push({
        id: crew.id,
        name: crew.name,
        totalProduced,
        totalM2: Math.round(totalM2 * 10) / 10,
        totalPayment: Math.round(totalPayment),
        daysWorked,
        avgDaily,
        topPanels,
        topWorkTypes,
        topProducts,
        topProjects,
        byDate,
      });
    }

    return stats.sort((a, b) => b.totalProduced - a.totalProduced);
  }, [
    crews,
    prodEntries,
    variableMap,
    varWorkTypeMap,
    workTypeMap,
    workTypeRateMap,
    productMap,
    projectMap,
  ]);

  if (crews.length === 0) {
    return <p className="text-sm text-gray-400 py-4">No hay cuadrillas</p>;
  }

  return (
    <div className="space-y-2">
      {crewStats.map((crew) => {
        const isExpanded = expandedCrew === crew.id;
        return (
          <div key={crew.id} className="rounded-xl border border-gray-200 overflow-hidden">
            {/* Summary row */}
            <div className="flex items-center gap-3 p-3 hover:bg-gray-50 transition-colors">
              <button
                type="button"
                onClick={() => setExpandedCrew(isExpanded ? null : crew.id)}
                className="flex items-center gap-3 flex-1 cursor-pointer"
              >
                {isExpanded ? (
                  <IconChevronDown className="size-4 text-gray-400 shrink-0" />
                ) : (
                  <IconChevronRight className="size-4 text-gray-400 shrink-0" />
                )}
                <span className="text-sm font-medium flex-1 text-left">{crew.name}</span>

                <div className="flex items-center gap-4 text-xs">
                  <div className="text-right">
                    <span className="text-gray-500 font-medium">Total</span>
                    <span className="font-medium ml-1">{crew.totalProduced}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-gray-500 font-medium">m²</span>
                    <span className="font-medium ml-1">{crew.totalM2.toLocaleString("es-CL")}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-gray-500 font-medium">Prom.</span>
                    <span className="font-medium ml-1">{crew.avgDaily}/día</span>
                  </div>
                  <div className="text-right">
                    <span className="text-gray-500 font-medium">Días</span>
                    <span className="font-medium ml-1">{crew.daysWorked}</span>
                  </div>
                  {crew.totalPayment > 0 && (
                    <div className="text-right">
                      <span className="text-gray-500 font-medium">Pago</span>
                      <span className="font-medium ml-1 text-green-700">
                        {formatCLP(crew.totalPayment)}
                      </span>
                    </div>
                  )}
                </div>
              </button>

              {/* Edit/Delete dropdown */}
              {(onEditCrew || onDeleteCrew || onDuplicateCrew) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Acciones de cuadrilla"
                      className="size-7 shrink-0 cursor-pointer"
                    >
                      <IconDots className="size-4 text-gray-400" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {onEditCrew && (
                      <DropdownMenuItem
                        className="cursor-pointer"
                        onClick={() => onEditCrew({ id: crew.id, name: crew.name })}
                      >
                        Editar
                      </DropdownMenuItem>
                    )}
                    {onDuplicateCrew && (
                      <DropdownMenuItem
                        className="cursor-pointer"
                        onClick={() => onDuplicateCrew({ id: crew.id, name: crew.name })}
                      >
                        Duplicar
                      </DropdownMenuItem>
                    )}
                    {onDeleteCrew && (
                      <DropdownMenuItem
                        className="cursor-pointer text-red-600"
                        onClick={() => onDeleteCrew({ id: crew.id, name: crew.name })}
                      >
                        Eliminar
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>

            {/* Expanded detail */}
            {isExpanded && (
              <div className="border-t border-gray-200 px-4 py-3 space-y-4 bg-gray-50/50">
                {/* Payment summary */}
                {crew.totalPayment > 0 && (
                  <div className="rounded-lg bg-green-50 border border-green-200 p-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-green-700">Pago total estimado</p>
                      <p className="text-xl font-medium text-green-800 mt-0.5">
                        {formatCLP(crew.totalPayment)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-medium text-green-700">Total m²</p>
                      <p className="text-xl font-medium text-green-800 mt-0.5">
                        {crew.totalM2.toLocaleString("es-CL")} m²
                      </p>
                    </div>
                  </div>
                )}

                {/* Top components, work types, tipologías, projects */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <RankingColumn title="Componentes más producidos" items={crew.topPanels} />
                  <WorkTypeRankingColumn title="Tipos de trabajo" items={crew.topWorkTypes} />
                  <RankingColumn title="Tipologías" items={crew.topProducts} />
                  <RankingColumn title="Proyectos" items={crew.topProjects} />
                </div>

                <Separator className="bg-gray-200" />

                {/* Production over time chart */}
                {crew.byDate.length > 1 && (
                  <div>
                    <p className="text-xs font-medium text-gray-500 mb-2">Producción por fecha</p>
                    <ResponsiveContainer width="100%" height={180}>
                      <AreaChart data={[...crew.byDate].reverse()}>
                        <defs>
                          <linearGradient id={`crewGrad-${crew.id}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#333" stopOpacity={0.15} />
                            <stop offset="95%" stopColor="#333" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 10, fill: "#999" }}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={formatDateShort}
                        />
                        <YAxis
                          tick={{ fontSize: 10, fill: "#999" }}
                          tickLine={false}
                          axisLine={false}
                          width={30}
                        />
                        <Tooltip content={<CrewTooltip />} />
                        <Area
                          type="monotone"
                          dataKey="quantity"
                          stroke="#333"
                          strokeWidth={2}
                          fill={`url(#crewGrad-${crew.id})`}
                          name="Producción"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {/* Work type breakdown bar chart */}
                {crew.topWorkTypes.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-gray-500 mb-2">
                      Componentes por tipo de trabajo
                    </p>
                    <ResponsiveContainer width="100%" height={140}>
                      <BarChart data={crew.topWorkTypes} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" horizontal={false} />
                        <XAxis
                          type="number"
                          tick={{ fontSize: 10, fill: "#999" }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          tick={{ fontSize: 10, fill: "#666" }}
                          tickLine={false}
                          axisLine={false}
                          width={100}
                        />
                        <Tooltip content={<CrewTooltip />} />
                        <Bar dataKey="quantity" fill="#333" radius={[0, 4, 4, 0]} name="Cantidad" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <Separator className="bg-gray-200" />

                {/* Date history */}
                <div>
                  <p className="text-xs font-medium text-gray-500 mb-2">Historial por fecha</p>
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gris rounded-t-2xl">
                        <TableHead>Fecha</TableHead>
                        <TableHead className="text-right">Cantidad</TableHead>
                        {crew.totalPayment > 0 && (
                          <TableHead className="text-right">Pago</TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {crew.byDate.slice(0, 15).map((row) => (
                        <TableRow key={row.date} className="bg-white hover:bg-gray-100/50">
                          <TableCell className="font-medium">{row.date}</TableCell>
                          <TableCell className="font-medium text-right">{row.quantity}</TableCell>
                          {crew.totalPayment > 0 && (
                            <TableCell className="font-medium text-right text-green-700">
                              {row.payment > 0 ? formatCLP(row.payment) : "—"}
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {crew.byDate.length > 15 && (
                    <p className="text-xs text-gray-400 font-medium mt-1 text-center">
                      +{crew.byDate.length - 15} más
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Helpers ────────────────────────────────────────────────

function CrewTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; name: string; color: string }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-white border border-gray-100 rounded-lg shadow-lg px-3 py-2">
      {label && <p className="text-xs font-medium text-gray-700 mb-1">{label}</p>}
      {payload.map((entry) => (
        <div key={entry.name} className="flex items-center gap-2 text-xs font-medium">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-gray-500">{entry.name}</span>
          <span className="text-gray-900 ml-auto">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

function RankingColumn({
  title,
  items,
}: {
  title: string;
  items: Array<{ name: string; quantity: number }>;
}) {
  return (
    <div>
      <p className="text-xs font-medium text-gray-500 mb-1">{title}</p>
      {items.length === 0 ? (
        <p className="text-xs text-gray-400">—</p>
      ) : (
        <div className="space-y-0.5">
          {items.map((item, i) => (
            <div key={item.name} className="flex items-center gap-1 text-xs">
              <span className="text-gray-400 font-medium">{i + 1}.</span>
              <span className="font-medium text-gray-700 truncate">{item.name}</span>
              <span className="font-medium text-gray-400 ml-auto shrink-0">{item.quantity}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function WorkTypeRankingColumn({
  title,
  items,
}: {
  title: string;
  items: Array<{ name: string; quantity: number; payment: number }>;
}) {
  return (
    <div>
      <p className="text-xs font-medium text-gray-500 mb-1">{title}</p>
      {items.length === 0 ? (
        <p className="text-xs text-gray-400">—</p>
      ) : (
        <div className="space-y-0.5">
          {items.map((item, i) => (
            <div key={item.name} className="text-xs">
              <div className="flex items-center gap-1">
                <span className="text-gray-400 font-medium">{i + 1}.</span>
                <span className="font-medium text-gray-700 truncate">{item.name}</span>
                <span className="font-medium text-gray-400 ml-auto shrink-0">{item.quantity}</span>
              </div>
              {item.payment > 0 && (
                <span className="font-medium text-green-700 ml-4">{formatCLP(item.payment)}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
