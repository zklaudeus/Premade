"use client";

import type { ProductionEntry } from "@premade/types";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useMemo } from "react";
import type { VariableWithContext } from "../_hooks/useDashboardData";

interface DailyProductionSummaryProps {
  prodEntries: ProductionEntry[];
  allVariables: VariableWithContext[];
  crewMap: Map<string, string>;
  workTypeMap: Map<string, string>;
}

interface RankingRow {
  label: string;
  value: number;
}

function MiniRanking({ title, rows, unit }: { title: string; rows: RankingRow[]; unit: string }) {
  const maxVal = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-gray-500">{title}</p>
      {rows.length === 0 ? (
        <p className="text-xs font-medium text-gray-400">—</p>
      ) : (
        <div className="space-y-0.5">
          {rows.map((row) => {
            const pct = Math.max((row.value / maxVal) * 100, 2);
            return (
              <div
                key={row.label}
                className="relative flex items-center justify-between px-2.5 py-[7px] rounded-lg"
              >
                <div
                  className="absolute inset-y-0 left-0 rounded-lg bg-gray-100/80"
                  style={{ width: `${pct}%` }}
                />
                <span className="relative text-[13px] font-medium text-gray-700 truncate mr-3">
                  {row.label}
                </span>
                <span className="relative text-[13px] font-medium text-gray-900 tabular-nums whitespace-nowrap">
                  {Math.round(row.value).toLocaleString("es-CL")}
                  {unit ? ` ${unit}` : ""}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function DailyProductionSummary({
  prodEntries,
  allVariables,
  crewMap,
  workTypeMap,
}: DailyProductionSummaryProps) {
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const todayLabel = format(new Date(), "d 'de' MMMM", { locale: es });

  const varM2Map = useMemo(
    () => new Map(allVariables.map((v) => [v.id, v.m2 ?? 0])),
    [allVariables]
  );

  const todayEntries = useMemo(
    () => prodEntries.filter((e) => e.date === todayStr),
    [prodEntries, todayStr]
  );

  const { byCrew, byWorkType, totalComponents, projectCount } = useMemo(() => {
    const crewAcc = new Map<string, number>();
    const wtAcc = new Map<string, number>();
    const projectIds = new Set<string>();
    let m2 = 0;
    let components = 0;

    for (const e of todayEntries) {
      const em2 = e.quantity * (varM2Map.get(e.variableId) ?? 0);
      m2 += em2;
      components += e.quantity;
      projectIds.add(e.projectId);

      // By crew
      const crewName = crewMap.get(e.crewId) ?? "Sin cuadrilla";
      crewAcc.set(crewName, (crewAcc.get(crewName) ?? 0) + em2);

      // By work type
      const wtName = e.workTypeId ? (workTypeMap.get(e.workTypeId) ?? "Otro") : "Sin tipo";
      wtAcc.set(wtName, (wtAcc.get(wtName) ?? 0) + em2);
    }

    const toSorted = (map: Map<string, number>): RankingRow[] =>
      Array.from(map.entries())
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value);

    return {
      byCrew: toSorted(crewAcc),
      byWorkType: toSorted(wtAcc),
      totalM2: Math.round(m2 * 10) / 10,
      totalComponents: components,
      projectCount: projectIds.size,
    };
  }, [todayEntries, varM2Map, crewMap, workTypeMap]);

  if (todayEntries.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200/50 shadow-sm px-5 py-4">
        <p className="text-sm font-medium text-gray-500">Producción de hoy — {todayLabel}</p>
        <p className="text-sm font-medium text-gray-400 mt-1">Sin producción registrada hoy</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200/50 shadow-sm px-5 py-4 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">Producción de hoy — {todayLabel}</p>
        <p className="text-xs font-medium text-gray-400">
          {totalComponents} componentes en {projectCount}{" "}
          {projectCount === 1 ? "proyecto" : "proyectos"}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <MiniRanking title="Por cuadrilla" rows={byCrew} unit="m²" />
        <MiniRanking title="Por tipo de trabajo" rows={byWorkType} unit="m²" />
      </div>
    </div>
  );
}
