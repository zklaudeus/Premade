"use client";

import type { TooltipProps } from "recharts";

/**
 * Shared custom Recharts Tooltip component.
 * Provides the standard Premade look: white bg, rounded-lg, shadow-lg.
 */
export function ChartTooltip({
  active,
  payload,
  label,
}: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-white border border-gray-100 rounded-lg shadow-lg px-3 py-2">
      <p className="text-xs font-medium text-gray-700 mb-1">{label}</p>
      {payload.map((entry) => (
        <div
          key={entry.dataKey as string}
          className="flex items-center gap-2 text-xs font-medium"
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: entry.color }}
          />
          <span className="text-gray-500">{entry.name}</span>
          <span className="text-gray-900 ml-auto">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}
