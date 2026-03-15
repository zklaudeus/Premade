"use client";

import { Card, CardContent } from "@premade/ui/components/card";
import {
  TooltipContent,
  TooltipTrigger,
  Tooltip as UiTooltip,
} from "@premade/ui/components/tooltip";

interface KpiCardProps {
  label: string;
  value: number | string;
  subtitle?: string;
  tooltip?: string;
  onClick?: () => void;
  /** Use border variant (no shadow) — for detail pages */
  variant?: "card" | "border";
}

export function KpiCard({
  label,
  value,
  subtitle,
  tooltip,
  onClick,
  variant = "card",
}: KpiCardProps) {
  if (variant === "border") {
    const inner = (
      <button
        type="button"
        onClick={onClick}
        className={`rounded-xl border border-gray-200 p-4 text-left transition-colors w-full ${onClick ? "hover:bg-gray-50 cursor-pointer" : ""}`}
      >
        <p className="text-sm text-gray-500 font-medium">{label}</p>
        <p className="text-2xl font-medium mt-1">{value}</p>
        {subtitle && <p className="text-xs text-gray-400 font-medium mt-0.5">{subtitle}</p>}
      </button>
    );

    if (!tooltip) return inner;
    return (
      <UiTooltip>
        <TooltipTrigger asChild>{inner}</TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-[16rem] text-xs">
          {tooltip}
        </TooltipContent>
      </UiTooltip>
    );
  }

  // Default: Card variant
  return (
    <Card className={onClick ? "cursor-pointer hover:bg-gray-50 transition-colors" : ""}>
      <CardContent className="pt-4" onClick={onClick}>
        <p className="text-sm text-gray-500 font-medium">{label}</p>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-2xl font-medium">{value}</span>
        </div>
        {subtitle && <p className="text-xs text-gray-400 font-medium mt-0.5">{subtitle}</p>}
      </CardContent>
    </Card>
  );
}
