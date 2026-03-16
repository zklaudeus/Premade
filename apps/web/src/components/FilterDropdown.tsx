"use client";

import {
  IconAdjustmentsHorizontal,
  IconArrowLeft,
  IconChevronRight,
  IconX,
} from "@tabler/icons-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useMeasure from "react-use-measure";

// ─── Types ──────────────────────────────────────────────────

export interface FilterOption {
  id: string;
  label: string;
  /** Nested sub-options — creates drill-down navigation */
  children?: { filterKey: string; options: FilterOption[] };
}

export interface FilterDef {
  key: string;
  /** Current selected value ("all" = none) */
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  allLabel: string;
  options: FilterOption[];
  /** If true, this filter is hidden from root menu (still used for tags) */
  hidden?: boolean;
}

interface MenuNode {
  id: string;
  label: string;
  filterKey?: string;
  children?: MenuNode[];
  /** If true, selecting this item ALSO navigates to children */
  drillable?: boolean;
}

// ─── Transition ─────────────────────────────────────────────

const TRANSITION = { type: "tween" as const, duration: 0.18, ease: "easeInOut" as const };

function buildMenuNode(opt: FilterOption, filterKey: string): MenuNode {
  const node: MenuNode = { id: opt.id, label: opt.label, filterKey };
  if (opt.children && opt.children.options.length > 0) {
    node.drillable = true;
    node.children = opt.children.options.map((child) =>
      buildMenuNode(child, opt.children!.filterKey)
    );
  }
  return node;
}

// ─── Component ──────────────────────────────────────────────

export function FilterDropdown({ filters }: { filters: FilterDef[] }) {
  const [open, setOpen] = useState(false);
  const [navStack, setNavStack] = useState<MenuNode[][]>([]);
  const [titleStack, setTitleStack] = useState<string[]>([]);
  const [direction, setDirection] = useState(1);
  const [contentRef, contentBounds] = useMeasure();
  const containerRef = useRef<HTMLDivElement>(null);

  // Build root menu from filters (skip hidden)
  const rootMenu = useMemo<MenuNode[]>(
    () =>
      filters
        .filter((f) => !f.hidden)
        .map((f) => ({
          id: f.key,
          label: f.placeholder,
          filterKey: f.key,
          children: f.options.map((opt) => buildMenuNode(opt, f.key)),
        })),
    [filters]
  );

  // Derive active filters for tags
  const activeFilters = useMemo(() => filters.filter((f) => f.value !== "all"), [filters]);

  // Reset nav when opening
  const handleOpen = useCallback(() => {
    setNavStack([rootMenu]);
    setTitleStack([]);
    setDirection(1);
    setOpen(true);
  }, [rootMenu]);

  const handleToggle = useCallback(() => {
    if (open) {
      setOpen(false);
    } else {
      handleOpen();
    }
  }, [open, handleOpen]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open]);

  // Navigation
  const currentItems = navStack[navStack.length - 1] ?? rootMenu;
  const currentTitle = titleStack[titleStack.length - 1];
  const depth = navStack.length;

  const handleItemClick = useCallback(
    (item: MenuNode) => {
      if (item.children && item.children.length > 0) {
        // Drillable items set their filter AND navigate deeper
        if (item.drillable && item.filterKey) {
          const filterDef = filters.find((f) => f.key === item.filterKey);
          if (filterDef) filterDef.onChange(item.id);
        }
        setDirection(1);
        setNavStack((prev) => [...prev, item.children as MenuNode[]]);
        setTitleStack((prev) => [...prev, item.label]);
      } else if (item.filterKey) {
        // Leaf item = select filter value and close
        const filterDef = filters.find((f) => f.key === item.filterKey);
        if (filterDef) filterDef.onChange(item.id);
        setOpen(false);
      }
    },
    [filters]
  );

  const handleBack = useCallback(() => {
    if (navStack.length > 1) {
      setDirection(-1);
      setNavStack((prev) => prev.slice(0, -1));
      setTitleStack((prev) => prev.slice(0, -1));
    }
  }, [navStack.length]);

  const tagCount = activeFilters.length;

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger — circular icon button */}
      <button
        type="button"
        onClick={handleToggle}
        className="flex items-center justify-center size-9 rounded-full border border-gray-200 bg-white hover:bg-gris transition-colors cursor-pointer relative"
      >
        <IconAdjustmentsHorizontal className="size-4 text-gray-600" />
        {tagCount > 0 && (
          <span className="absolute -top-1 -right-1 flex items-center justify-center size-4 rounded-full bg-gray-900 text-white text-[9px] font-medium">
            {tagCount}
          </span>
        )}
      </button>

      {/* Dropdown — positioned from right */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full right-0 mt-1.5 z-50 rounded-xl border border-gray-200 bg-white shadow-lg overflow-hidden"
          >
            <MotionConfig transition={TRANSITION}>
              <motion.div
                animate={{
                  width: contentBounds.width || "auto",
                  height: contentBounds.height || "auto",
                }}
                className="relative overflow-hidden"
              >
                <div ref={contentRef}>
                  <AnimatePresence initial={false} custom={direction} mode="popLayout">
                    <motion.div
                      key={depth}
                      custom={direction}
                      variants={{
                        enter: (d: number) => ({ x: d > 0 ? "100%" : "-100%", opacity: 0.5 }),
                        center: { x: 0, opacity: 1 },
                        exit: (d: number) => ({ x: d > 0 ? "-100%" : "100%", opacity: 0.5 }),
                      }}
                      initial="enter"
                      animate="center"
                      exit="exit"
                    >
                      <div className="min-w-[14rem] max-h-[18rem] overflow-y-auto py-1.5">
                        {/* Back row */}
                        {depth > 1 && (
                          <button
                            type="button"
                            onClick={handleBack}
                            className="flex items-center gap-2 w-full px-3.5 py-2 text-xs font-medium text-gray-500 hover:bg-gris transition-colors cursor-pointer sticky top-0 bg-white z-10"
                          >
                            <IconArrowLeft className="size-3.5" />
                            {currentTitle}
                          </button>
                        )}

                        {/* Menu items */}
                        {currentItems.map((item) => {
                          const hasChildren = item.children && item.children.length > 0;
                          // Highlight if this category has an active filter
                          const isActive =
                            (depth === 1 &&
                              filters.some((f) => f.key === item.filterKey && f.value !== "all")) ||
                            (depth > 1 &&
                              !!item.filterKey &&
                              filters.some((f) => f.key === item.filterKey && f.value === item.id));
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleItemClick(item)}
                              className={`flex items-center justify-between w-full px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                                isActive ? "text-gray-900 bg-gris" : "text-gray-700 hover:bg-gris"
                              }`}
                            >
                              <span>{item.label}</span>
                              {hasChildren && (
                                <IconChevronRight className="size-3.5 text-gray-400" />
                              )}
                            </button>
                          );
                        })}

                        {/* Empty state */}
                        {currentItems.length === 0 && (
                          <div className="px-3.5 py-3 text-xs font-medium text-gray-400">
                            Sin opciones disponibles
                          </div>
                        )}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </motion.div>
            </MotionConfig>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Filter Tags (render below toolbar) ─────────────────────

export function FilterTags({ filters }: { filters: FilterDef[] }) {
  const activeFilters = filters.filter((f) => f.value !== "all");
  if (activeFilters.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {activeFilters.map((f) => {
        const selectedOption = f.options.find((o) => o.id === f.value);
        return (
          <span
            key={f.key}
            className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700"
          >
            {f.placeholder}: {selectedOption?.label ?? f.value}
            <button
              type="button"
              onClick={() => f.onChange("all")}
              className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              <IconX className="size-3" />
            </button>
          </span>
        );
      })}
    </div>
  );
}
