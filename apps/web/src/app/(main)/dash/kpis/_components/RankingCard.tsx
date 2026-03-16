"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface RankingItem {
  label: string;
  value: number;
  displayValue: string;
  tooltip?: string;
  barMax?: number;
}

interface Tab {
  key: string;
  label: string;
}

interface RankingCardProps {
  title: string;
  tabs?: Tab[];
  items: RankingItem[];
  activeTab?: string;
  onTabChange?: (key: string) => void;
  /** Override auto max — use 100 for percentage bars */
  maxValue?: number;
  emptyMessage?: string;
}

export function RankingCard({
  title,
  tabs,
  items,
  activeTab,
  onTabChange,
  maxValue: maxOverride,
  emptyMessage = "Sin datos",
}: RankingCardProps) {
  const [animate, setAnimate] = useState(false);
  const [canScroll, setCanScroll] = useState(false);
  const [tooltipState, setTooltipState] = useState<{
    text: string;
    x: number;
    y: number;
  } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Derive a key from items to re-trigger animation when data changes
  const itemsKey = items.map((i) => `${i.label}:${i.value}`).join(",");

  // Animate bars on mount and re-trigger on data change
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional re-trigger when items change
  useEffect(() => {
    setAnimate(false);
    const timer = setTimeout(() => setAnimate(true), 30);
    return () => clearTimeout(timer);
  }, [itemsKey]);

  // Detect overflow to show bottom blur
  // biome-ignore lint/correctness/useExhaustiveDependencies: check overflow when items change
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    setCanScroll(el.scrollHeight > el.clientHeight);
  }, [itemsKey]);

  const handleMouseEnter = useCallback((e: React.MouseEvent, text: string | undefined) => {
    if (!text) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltipState({ text, x: rect.left + 10, y: rect.bottom + 4 });
  }, []);

  const handleMouseLeave = useCallback(() => setTooltipState(null), []);

  const maxValue = maxOverride ?? Math.max(...items.map((i) => i.value), 1);

  return (
    <div className="bg-white rounded-2xl border border-gray-200/50 shadow-sm flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-4 pb-2">
        <h3 className="text-[15px] font-medium">{title}</h3>
        {tabs && tabs.length > 0 && (
          <div className="flex items-center">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => onTabChange?.(tab.key)}
                className={`text-[11px] font-medium px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  activeTab === tab.key ? "text-gray-900" : "text-gray-400 hover:text-gray-600"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Ranking list — scrollable, no scrollbar */}
      <div className="relative flex-1">
        <div ref={listRef} className="px-2.5 pb-3 max-h-[340px] overflow-y-auto eliminar-scrollbar">
          {items.length === 0 ? (
            <div className="flex items-center justify-center py-10">
              <span className="text-sm font-medium text-gray-400">{emptyMessage}</span>
            </div>
          ) : (
            <div className="space-y-0.5">
              {items.map((item, i) => {
                const itemMax = item.barMax ?? maxValue;
                const pct = itemMax > 0 ? Math.max((item.value / itemMax) * 100, 1.5) : 0;
                return (
                  <div
                    key={`${item.label}-${i}`}
                    className="relative flex items-center justify-between px-2.5 py-[9px] rounded-lg"
                    onMouseEnter={(e) => handleMouseEnter(e, item.tooltip)}
                    onMouseLeave={handleMouseLeave}
                  >
                    {/* Animated background bar */}
                    <div
                      className="absolute inset-y-0 left-0 rounded-lg bg-gray-100/80"
                      style={{
                        width: animate ? `${pct}%` : "0%",
                        transition: `width 700ms cubic-bezier(0.25, 1, 0.5, 1) ${i * 50}ms`,
                      }}
                    />
                    <span className="relative text-[13px] font-medium text-gray-700 truncate mr-3">
                      {item.label}
                    </span>
                    <span className="relative text-[13px] font-medium text-gray-900 tabular-nums whitespace-nowrap">
                      {item.displayValue}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {/* Bottom fade when scrollable */}
        {canScroll && (
          <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-white to-transparent rounded-b-2xl" />
        )}
      </div>

      {/* Portal tooltip — rendered outside overflow container */}
      {tooltipState &&
        createPortal(
          <div
            className="fixed bg-gray-900 text-white text-[11px] font-medium px-2 py-1 rounded-md z-50 pointer-events-none whitespace-nowrap shadow-lg"
            style={{ left: tooltipState.x, top: tooltipState.y }}
          >
            {tooltipState.text}
          </div>,
          document.body
        )}
    </div>
  );
}
