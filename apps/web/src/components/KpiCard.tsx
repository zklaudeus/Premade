"use client";

import {
  TooltipContent,
  TooltipTrigger,
  Tooltip as UiTooltip,
} from "@premade/ui/components/tooltip";
import type { ReactNode } from "react";

interface KpiCardProps {
  label: string;
  value: number | string;
  tooltip?: ReactNode;
  /** Period-over-period change as decimal (e.g. -0.23 = -23%) */
  change?: number | null;
  /** Show the change badge (controlled by parent comparison switch) */
  showChange?: boolean;
  onClick?: () => void;
}

export function KpiCard({
  label,
  value,
  tooltip,
  change,
  showChange = false,
  onClick,
}: KpiCardProps) {
  const hasChange = showChange && change != null && Number.isFinite(change);
  const changePositive = hasChange && (change as number) >= 0;
  const changePct = hasChange ? Math.abs(Math.round((change as number) * 100)) : 0;

  const inner = (
    <button
      type="button"
      onClick={onClick}
      className={`text-left w-full py-2 px-2 transition-colors rounded-lg ${onClick ? "hover:bg-gray-50 cursor-pointer" : ""}`}
    >
      <p className="text-sm text-gray-500 tracking-tighter leading-tight font-medium">{label}</p>

      <p className="text-sm font-medium">{value}</p>
      {hasChange && (
        <span
          className={`text-[10px] pt-0 mt-0 font-medium ${changePositive ? "text-green-600" : "text-red-500"}`}
        >
          {changePositive ? "+" : "-"}
          {changePct}%
        </span>
      )}
    </button>
  );

  if (!tooltip) return inner;

  return (
    <UiTooltip>
      <TooltipTrigger asChild>{inner}</TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-[16rem] text-[10px]">
        {tooltip}
      </TooltipContent>
    </UiTooltip>
  );
}
