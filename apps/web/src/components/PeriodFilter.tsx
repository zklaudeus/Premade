"use client";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";

// ─── Types ──────────────────────────────────────────────────

export type AnalyticsPeriod =
  | "today"
  | "yesterday"
  | "this-week"
  | "this-month"
  | "this-year"
  | "7d"
  | "30d"
  | "6m"
  | "12m"
  | "all";

export interface DateRange {
  start: Date | null;
  end: Date;
}

// ─── Labels ─────────────────────────────────────────────────

export const PERIOD_LABELS: Record<AnalyticsPeriod, string> = {
  today: "Hoy",
  yesterday: "Ayer",
  "this-week": "Esta semana",
  "this-month": "Este mes",
  "this-year": "Este año",
  "7d": "7 días",
  "30d": "30 días",
  "6m": "6 meses",
  "12m": "12 meses",
  all: "Todo",
};

// ─── Helpers ────────────────────────────────────────────────

export function getDateRange(period: AnalyticsPeriod): DateRange {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (period) {
    case "all":
      return { start: null, end: now };
    case "today":
      return { start: today, end: now };
    case "yesterday": {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      return { start: y, end: today };
    }
    case "this-week": {
      const day = today.getDay();
      const diff = day === 0 ? 6 : day - 1; // Monday start
      const start = new Date(today);
      start.setDate(start.getDate() - diff);
      return { start, end: now };
    }
    case "this-month":
      return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: now };
    case "this-year":
      return { start: new Date(now.getFullYear(), 0, 1), end: now };
    default: {
      const daysMap: Record<string, number> = { "7d": 7, "30d": 30, "6m": 180, "12m": 365 };
      const days = daysMap[period] ?? 30;
      const start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
      return { start, end: now };
    }
  }
}

export function filterByPeriod<T extends { date: string }>(
  entries: T[],
  period: AnalyticsPeriod
): T[] {
  if (period === "all") return entries;
  const { start, end } = getDateRange(period);
  if (!start) return entries;
  const startStr = start.toISOString().slice(0, 10);
  const endStr = end.toISOString().slice(0, 10);
  return entries.filter((e) => e.date >= startStr && e.date <= endStr);
}

// ─── Component ──────────────────────────────────────────────

interface PeriodFilterProps {
  period: AnalyticsPeriod;
  onPeriodChange: (period: AnalyticsPeriod) => void;
}

export function PeriodFilter({ period, onPeriodChange }: PeriodFilterProps) {
  return (
    <Select value={period} onValueChange={(v) => onPeriodChange(v as AnalyticsPeriod)}>
      <SelectTrigger className="w-auto gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 h-9 text-sm font-medium shadow-none hover:bg-gris transition-colors cursor-pointer">
        <SelectValue>{PERIOD_LABELS[period]}</SelectValue>
      </SelectTrigger>
      <SelectContent className="min-w-[12rem]">
        <SelectGroup>
          <SelectLabel className="text-xs font-medium text-gray-400 px-3 py-1.5">
            Período
          </SelectLabel>
          <SelectItem value="today">Hoy</SelectItem>
          <SelectItem value="yesterday">Ayer</SelectItem>
          <SelectItem value="this-week">Esta semana</SelectItem>
          <SelectItem value="this-month">Este mes</SelectItem>
          <SelectItem value="this-year">Este año</SelectItem>
        </SelectGroup>
        <SelectSeparator />
        <SelectGroup>
          <SelectItem value="7d">7 días</SelectItem>
          <SelectItem value="30d">30 días</SelectItem>
          <SelectItem value="6m">6 meses</SelectItem>
          <SelectItem value="12m">12 meses</SelectItem>
          <SelectItem value="all">Todo</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
