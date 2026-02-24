"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import { IconCalendar } from "@tabler/icons-react";

// ─── Types ──────────────────────────────────────────────────

export type AnalyticsPeriod = "7d" | "30d" | "month" | "90d" | "all";

export interface DateRange {
  start: Date | null;
  end: Date;
}

// ─── Helpers ────────────────────────────────────────────────

export function getDateRange(period: AnalyticsPeriod): DateRange {
  const now = new Date();
  if (period === "all") return { start: null, end: now };

  if (period === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start, end: now };
  }

  const days = period === "7d" ? 7 : period === "30d" ? 30 : 90;
  const start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return { start, end: now };
}

export function formatDateRange(period: AnalyticsPeriod): string {
  if (period === "all") return "Todo el período";
  const { start, end } = getDateRange(period);
  const fmt = (d: Date) => d.toLocaleDateString("es-CL", { month: "short", day: "numeric" });
  return `${fmt(start!)} — ${fmt(end)}`;
}

export function filterByPeriod<T extends { date: string }>(
  entries: T[],
  period: AnalyticsPeriod
): T[] {
  if (period === "all") return entries;
  const { start } = getDateRange(period);
  if (!start) return entries;
  const startStr = start.toISOString().slice(0, 10);
  return entries.filter((e) => e.date >= startStr);
}

// ─── Component ──────────────────────────────────────────────

interface PeriodFilterProps {
  period: AnalyticsPeriod;
  onPeriodChange: (period: AnalyticsPeriod) => void;
}

export function PeriodFilter({ period, onPeriodChange }: PeriodFilterProps) {
  return (
    <div className="flex items-center gap-2">
      <Select value={period} onValueChange={(v) => onPeriodChange(v as AnalyticsPeriod)}>
        <SelectTrigger variant="gris" className="w-[10rem] h-9">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="7d">Últimos 7 días</SelectItem>
          <SelectItem value="30d">Últimos 30 días</SelectItem>
          <SelectItem value="month">Este mes</SelectItem>
          <SelectItem value="90d">Últimos 90 días</SelectItem>
          <SelectItem value="all">Todo</SelectItem>
        </SelectContent>
      </Select>

      <div className="hidden md:flex items-center gap-2 px-2.5 py-2 bg-gris rounded-lg text-xs font-semibold text-gris-oscurito">
        <IconCalendar className="h-4 w-4" />
        {formatDateRange(period)}
      </div>
    </div>
  );
}
