"use client";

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
import type { VariableWithContext } from "./AnalyticsDrawer";

// ─── Types ──────────────────────────────────────────────────

interface CrewAnalyticsProps {
  crews: Array<{ id: string; name: string }>;
  prodEntries: ProductionEntry[];
  allVariables: VariableWithContext[];
  projectMap: Map<string, string>;
  productMap: Map<string, string>;
  workTypeMap: Map<string, string>;
  varWorkTypeMap: Map<string, string[]>;
  onEditCrew?: (crew: { id: string; name: string }) => void;
  onDeleteCrew?: (crew: { id: string; name: string }) => void;
}

interface CrewStat {
  id: string;
  name: string;
  totalProduced: number;
  daysWorked: number;
  avgDaily: number;
  topPanels: Array<{ name: string; quantity: number }>;
  topWorkTypes: Array<{ name: string; quantity: number }>;
  topProducts: Array<{ name: string; quantity: number }>;
  topProjects: Array<{ name: string; quantity: number }>;
  byDate: Array<{ date: string; quantity: number }>;
}

// ─── Component ──────────────────────────────────────────────

export function CrewAnalytics({
  crews,
  prodEntries,
  allVariables,
  projectMap,
  productMap,
  workTypeMap,
  varWorkTypeMap,
  onEditCrew,
  onDeleteCrew,
}: CrewAnalyticsProps) {
  const [expandedCrew, setExpandedCrew] = useState<string | null>(null);

  const variableMap = useMemo(
    () => new Map(allVariables.map((v) => [v.id, v])),
    [allVariables],
  );

  const crewStats = useMemo(() => {
    const stats: CrewStat[] = [];

    for (const crew of crews) {
      const crewEntries = prodEntries.filter((e) => e.crewId === crew.id);
      const totalProduced = crewEntries.reduce((s, e) => s + e.quantity, 0);

      // By date
      const byDateMap = new Map<string, number>();
      for (const e of crewEntries) {
        byDateMap.set(e.date, (byDateMap.get(e.date) ?? 0) + e.quantity);
      }
      const byDate = Array.from(byDateMap.entries())
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([date, quantity]) => ({ date, quantity }));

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

      // Top work types (derived from variable workTypeIds)
      const wtMap = new Map<string, number>();
      for (const e of crewEntries) {
        const workTypeIds = varWorkTypeMap.get(e.variableId) ?? [];
        for (const wtId of workTypeIds) {
          const wtName = workTypeMap.get(wtId) ?? wtId;
          wtMap.set(wtName, (wtMap.get(wtName) ?? 0) + e.quantity);
        }
      }
      const topWorkTypes = Array.from(wtMap.entries())
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
        .map(([name, quantity]) => ({ name, quantity }));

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
  }, [crews, prodEntries, variableMap, varWorkTypeMap, workTypeMap, productMap, projectMap]);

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
                <span className="text-sm font-semibold flex-1 text-left">{crew.name}</span>

                <div className="flex items-center gap-4 text-xs">
                  <div className="text-right">
                    <span className="text-gray-500 font-semibold">Total</span>
                    <span className="font-semibold ml-1">{crew.totalProduced}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-gray-500 font-semibold">Prom.</span>
                    <span className="font-semibold ml-1">{crew.avgDaily}/día</span>
                  </div>
                  <div className="text-right">
                    <span className="text-gray-500 font-semibold">Días</span>
                    <span className="font-semibold ml-1">{crew.daysWorked}</span>
                  </div>
                </div>
              </button>

              {/* Edit/Delete dropdown */}
              {(onEditCrew || onDeleteCrew) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-7 shrink-0 cursor-pointer">
                      <IconDots className="size-4 text-gray-400" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {onEditCrew && (
                      <DropdownMenuItem className="cursor-pointer" onClick={() => onEditCrew({ id: crew.id, name: crew.name })}>
                        Editar
                      </DropdownMenuItem>
                    )}
                    {onDeleteCrew && (
                      <DropdownMenuItem className="cursor-pointer text-red-600" onClick={() => onDeleteCrew({ id: crew.id, name: crew.name })}>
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
                {/* Top panels, work types, products, projects */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <RankingColumn title="Paneles más producidos" items={crew.topPanels} />
                  <RankingColumn title="Tipos de trabajo" items={crew.topWorkTypes} />
                  <RankingColumn title="Productos/Casas" items={crew.topProducts} />
                  <RankingColumn title="Proyectos" items={crew.topProjects} />
                </div>

                <Separator className="bg-gray-200" />

                {/* Date history */}
                <div>
                  <p className="text-xs font-semibold text-gray-500 mb-2">Historial por fecha</p>
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gris rounded-xl">
                        <TableHead>Fecha</TableHead>
                        <TableHead className="text-right">Cantidad</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {crew.byDate.slice(0, 15).map((row) => (
                        <TableRow key={row.date} className="bg-white hover:bg-gray-100/50">
                          <TableCell className="font-semibold">{row.date}</TableCell>
                          <TableCell className="font-semibold text-right">{row.quantity}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {crew.byDate.length > 15 && (
                    <p className="text-xs text-gray-400 font-semibold mt-1 text-center">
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

function RankingColumn({
  title,
  items,
}: {
  title: string;
  items: Array<{ name: string; quantity: number }>;
}) {
  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 mb-1">{title}</p>
      {items.length === 0 ? (
        <p className="text-xs text-gray-400">—</p>
      ) : (
        <div className="space-y-0.5">
          {items.map((item, i) => (
            <div key={item.name} className="flex items-center gap-1 text-xs">
              <span className="text-gray-400 font-semibold">{i + 1}.</span>
              <span className="font-semibold text-gray-700 truncate">{item.name}</span>
              <span className="font-semibold text-gray-400 ml-auto shrink-0">{item.quantity}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
