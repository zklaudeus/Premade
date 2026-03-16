"use client";

import { formatDateShort } from "@/lib/format";
import type { DispatchEntry, ProductionEntry } from "@premade/types";
import { Loader2 } from "lucide-react";
import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// ─── Custom Tooltip ─────────────────────────────────────────

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; dataKey: string; color: string }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  const LABEL_MAP: Record<string, string> = {
    produccion: "Producción",
    despacho: "Despacho",
  };

  return (
    <div className="bg-white border border-gray-100 rounded-lg shadow-lg px-3 py-2">
      <p className="text-xs font-medium text-gris-oscurito mb-1">{label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center gap-2 text-xs font-medium">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-gris-suave">{LABEL_MAP[entry.dataKey] ?? entry.dataKey}</span>
          <span className="text-gris-oscurito ml-auto">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Production + Dispatch Chart ────────────────────────────

type ProdDispPoint = {
  date: string;
  produccion: number;
  despacho: number;
};

export function ProductionDispatchChart({
  prodEntries,
  dispEntries,
  loading,
}: {
  prodEntries: ProductionEntry[];
  dispEntries: DispatchEntry[];
  loading?: boolean;
}) {
  const data = useMemo(() => {
    const map = new Map<string, ProdDispPoint>();
    for (const e of prodEntries) {
      const existing = map.get(e.date) ?? { date: e.date, produccion: 0, despacho: 0 };
      existing.produccion += e.quantity;
      map.set(e.date, existing);
    }
    for (const e of dispEntries) {
      const existing = map.get(e.date) ?? { date: e.date, produccion: 0, despacho: 0 };
      existing.despacho += e.quantity;
      map.set(e.date, existing);
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [prodEntries, dispEntries]);

  if (loading) {
    return (
      <div className="h-[280px] flex items-center justify-center bg-gris rounded-lg">
        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="h-[280px] flex items-center justify-center bg-gris rounded-lg">
        <p className="text-gris-suave font-medium text-xs">Sin datos disponibles</p>
      </div>
    );
  }

  const maxProd = Math.max(...data.map((d) => d.produccion), 1);
  const maxDisp = Math.max(...data.map((d) => d.despacho), 1);
  const maxY = Math.max(maxProd, maxDisp);
  const firstDate = data[0]?.date || "";
  const lastDate = data[data.length - 1]?.date || "";
  const xTicks = firstDate === lastDate ? [firstDate] : [firstDate, lastDate];

  return (
    <div>
      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="prodGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="dispGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#666666" }}
              ticks={xTicks}
              interval="preserveStartEnd"
              tickFormatter={formatDateShort}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#666666" }}
              width={30}
              domain={[0, Math.ceil(maxY * 1.1)]}
              tickCount={2}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="despacho"
              stroke="#38bdf8"
              strokeWidth={2}
              fill="url(#dispGradient)"
              dot={false}
              activeDot={{ r: 4, fill: "#38bdf8" }}
            />
            <Area
              type="monotone"
              dataKey="produccion"
              stroke="#a855f7"
              strokeWidth={2}
              fill="url(#prodGradient)"
              dot={false}
              activeDot={{ r: 4, fill: "#a855f7" }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {/* Legend */}
      <div className="flex flex-wrap gap-3 px-1 mt-2">
        <div className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-purple-500" />
          <span className="text-xs font-medium text-gray-600">Producción</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-sky-400" />
          <span className="text-xs font-medium text-gray-600">Despacho</span>
        </div>
      </div>
    </div>
  );
}

// ─── Production by Crew Chart ───────────────────────────────

type CrewPoint = {
  date: string;
  [crewName: string]: string | number;
};

const CREW_COLORS = ["#a855f7", "#38bdf8", "#f97316", "#10b981", "#ef4444", "#6366f1"];

export function CrewProductionChart({
  prodEntries,
  crewMap,
  loading,
}: {
  prodEntries: ProductionEntry[];
  crewMap: Map<string, string>;
  loading?: boolean;
}) {
  const { data, crewNames } = useMemo(() => {
    const dateMap = new Map<string, Map<string, number>>();
    const crewSet = new Set<string>();
    for (const e of prodEntries) {
      const name = crewMap.get(e.crewId) ?? "Sin cuadrilla";
      crewSet.add(name);
      const dayMap = dateMap.get(e.date) ?? new Map<string, number>();
      dayMap.set(name, (dayMap.get(name) ?? 0) + e.quantity);
      dateMap.set(e.date, dayMap);
    }
    const names = Array.from(crewSet);
    const points: CrewPoint[] = Array.from(dateMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, dayMap]) => {
        const point: CrewPoint = { date };
        for (const name of names) {
          point[name] = dayMap.get(name) ?? 0;
        }
        return point;
      });
    return { data: points, crewNames: names };
  }, [prodEntries, crewMap]);

  if (loading) {
    return (
      <div className="h-[280px] flex items-center justify-center bg-gris rounded-lg">
        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="h-[280px] flex items-center justify-center bg-gris rounded-lg">
        <p className="text-gris-suave font-medium text-xs">Sin datos disponibles</p>
      </div>
    );
  }

  const allValues = data.flatMap((d) => crewNames.map((n) => (d[n] as number) || 0));
  const maxY = Math.max(...allValues, 1);
  const firstDate = data[0]?.date || "";
  const lastDate = data[data.length - 1]?.date || "";
  const xTicks = firstDate === lastDate ? [firstDate] : [firstDate, lastDate];

  return (
    <div className="space-y-3">
      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              {crewNames.map((name, i) => (
                <linearGradient key={name} id={`crew-${i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={CREW_COLORS[i % CREW_COLORS.length]}
                    stopOpacity={0.3}
                  />
                  <stop
                    offset="95%"
                    stopColor={CREW_COLORS[i % CREW_COLORS.length]}
                    stopOpacity={0}
                  />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#666666" }}
              ticks={xTicks}
              interval="preserveStartEnd"
              tickFormatter={formatDateShort}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#666666" }}
              width={30}
              domain={[0, Math.ceil(maxY * 1.1)]}
              tickCount={2}
            />
            <Tooltip content={<CrewTooltip crewNames={crewNames} />} />
            {crewNames.map((name, i) => (
              <Area
                key={name}
                type="monotone"
                dataKey={name}
                stroke={CREW_COLORS[i % CREW_COLORS.length]}
                strokeWidth={2}
                fill={`url(#crew-${i})`}
                dot={false}
                activeDot={{ r: 4, fill: CREW_COLORS[i % CREW_COLORS.length] }}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {/* Legend */}
      <div className="flex flex-wrap gap-3 px-1">
        {crewNames.map((name, i) => (
          <div key={name} className="flex items-center gap-1.5">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: CREW_COLORS[i % CREW_COLORS.length] }}
            />
            <span className="text-xs font-medium text-gray-600">{name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function CrewTooltip({
  active,
  payload,
  label,
  crewNames: _crewNames,
}: {
  active?: boolean;
  payload?: Array<{ value: number; dataKey: string; color: string }>;
  label?: string;
  crewNames: string[];
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="bg-white border border-gray-100 rounded-lg shadow-lg px-3 py-2">
      <p className="text-xs font-medium text-gris-oscurito mb-1">{label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center gap-2 text-xs font-medium">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-gris-suave">{entry.dataKey}</span>
          <span className="text-gris-oscurito ml-auto">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Dispatch by Project Chart ──────────────────────────────

export function DispatchByProjectChart({
  dispEntries,
  projectMap,
  loading,
}: {
  dispEntries: DispatchEntry[];
  projectMap: Map<string, string>;
  loading?: boolean;
}) {
  const { data, projectNames } = useMemo(() => {
    const dateMap = new Map<string, Map<string, number>>();
    const projSet = new Set<string>();
    for (const e of dispEntries) {
      const name = projectMap.get(e.projectId) ?? "Sin proyecto";
      projSet.add(name);
      const dayMap = dateMap.get(e.date) ?? new Map<string, number>();
      dayMap.set(name, (dayMap.get(name) ?? 0) + e.quantity);
      dateMap.set(e.date, dayMap);
    }
    const names = Array.from(projSet);
    const points = Array.from(dateMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, dayMap]) => {
        const point: Record<string, string | number> = { date };
        for (const name of names) {
          point[name] = dayMap.get(name) ?? 0;
        }
        return point;
      });
    return { data: points, projectNames: names };
  }, [dispEntries, projectMap]);

  const PROJECT_COLORS = ["#38bdf8", "#f97316", "#a855f7", "#10b981", "#ef4444", "#6366f1"];

  if (loading) {
    return (
      <div className="h-[280px] flex items-center justify-center bg-gris rounded-lg">
        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="h-[280px] flex items-center justify-center bg-gris rounded-lg">
        <p className="text-gris-suave font-medium text-xs">Sin datos disponibles</p>
      </div>
    );
  }

  const allValues = data.flatMap((d) => projectNames.map((n) => (d[n] as number) || 0));
  const maxY = Math.max(...allValues, 1);
  const firstDate = data[0]?.date || "";
  const lastDate = data[data.length - 1]?.date || "";
  const xTicks = firstDate === lastDate ? [firstDate] : [firstDate, lastDate];

  return (
    <div className="space-y-3">
      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              {projectNames.map((name, i) => (
                <linearGradient key={name} id={`proj-${i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={PROJECT_COLORS[i % PROJECT_COLORS.length]}
                    stopOpacity={0.3}
                  />
                  <stop
                    offset="95%"
                    stopColor={PROJECT_COLORS[i % PROJECT_COLORS.length]}
                    stopOpacity={0}
                  />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#666666" }}
              ticks={xTicks}
              interval="preserveStartEnd"
              tickFormatter={formatDateShort}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: "#666666" }}
              width={30}
              domain={[0, Math.ceil(maxY * 1.1)]}
              tickCount={2}
            />
            <Tooltip content={<ProjectTooltip projectNames={projectNames} />} />
            {projectNames.map((name, i) => (
              <Area
                key={name}
                type="monotone"
                dataKey={name}
                stroke={PROJECT_COLORS[i % PROJECT_COLORS.length]}
                strokeWidth={2}
                fill={`url(#proj-${i})`}
                dot={false}
                activeDot={{ r: 4, fill: PROJECT_COLORS[i % PROJECT_COLORS.length] }}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {/* Legend */}
      <div className="flex flex-wrap gap-3 px-1">
        {projectNames.map((name, i) => (
          <div key={name} className="flex items-center gap-1.5">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: PROJECT_COLORS[i % PROJECT_COLORS.length] }}
            />
            <span className="text-xs font-medium text-gray-600">{name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProjectTooltip({
  active,
  payload,
  label,
  projectNames: _projectNames,
}: {
  active?: boolean;
  payload?: Array<{ value: number; dataKey: string; color: string }>;
  label?: string;
  projectNames: string[];
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="bg-white border border-gray-100 rounded-lg shadow-lg px-3 py-2">
      <p className="text-xs font-medium text-gris-oscurito mb-1">{label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center gap-2 text-xs font-medium">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-gris-suave">{entry.dataKey}</span>
          <span className="text-gris-oscurito ml-auto">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}
