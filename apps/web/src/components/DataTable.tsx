"use client";

import type { FilterDef } from "@/components/FilterDropdown";
import { FilterDropdown, FilterTags } from "@/components/FilterDropdown";
import type { AnalyticsPeriod } from "@/components/PeriodFilter";
import { PeriodFilter, filterByPeriod } from "@/components/PeriodFilter";
import { Button } from "@premade/ui/components/button";
import { Input } from "@premade/ui/components/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { IconChevronLeft, IconChevronRight, IconSearch } from "@tabler/icons-react";
import {
  type ColumnDef,
  type FilterFn,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import type { PaginationState } from "@tanstack/react-table";
import React, { useMemo, useState } from "react";

// ─── Pre-create row models outside component (avoid infinite re-renders) ──
const coreRM = getCoreRowModel();
const filteredRM = getFilteredRowModel();
const sortedRM = getSortedRowModel();
const paginationRM = getPaginationRowModel();

// ─── Types ──────────────────────────────────────────────────

export interface DataTableProps<T> {
  /** Column definitions (tanstack) */
  columns: ColumnDef<T, unknown>[];
  /** Raw data array */
  data: T[];
  /** Show PeriodFilter? Only for data with `date` field */
  showPeriodFilter?: boolean;
  /** Show search input */
  showSearch?: boolean;
  /** Search placeholder */
  searchPlaceholder?: string;
  /** Rows per page (default 25) */
  pageSize?: number;
  /** Called when a row is clicked */
  onRowClick?: (row: T) => void;
  /** Empty state content */
  emptyIcon?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  /** Default sorting */
  defaultSorting?: SortingState;
  /** Filter definitions — renders FilterDropdown + FilterTags automatically */
  filters?: FilterDef[];
  /** Custom global filter function for searching resolved values */
  globalFilterFn?: FilterFn<T>;
  /** Render expandable content below a row */
  renderSubRow?: (row: T) => React.ReactNode;
}

// ─── Component ──────────────────────────────────────────────

export function DataTable<T>({
  columns,
  data,
  showPeriodFilter = false,
  showSearch = true,
  searchPlaceholder = "Buscar...",
  pageSize = 25,
  onRowClick,
  emptyIcon,
  emptyTitle = "Sin datos",
  emptyDescription = "",
  emptyAction,
  defaultSorting = [],
  filters,
  globalFilterFn,
  renderSubRow,
}: DataTableProps<T>) {
  const [period, setPeriod] = useState<AnalyticsPeriod>("all");
  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState<SortingState>(defaultSorting);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize,
  });

  // Filter data by period if enabled
  const filteredData = useMemo(() => {
    if (!showPeriodFilter || period === "all") return data;
    return filterByPeriod(data as (T & { date: string })[], period);
  }, [data, period, showPeriodFilter]);

  const table = useReactTable({
    data: filteredData,
    columns: columns as ColumnDef<T, unknown>[],
    state: { sorting, globalFilter, pagination },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onPaginationChange: setPagination,
    globalFilterFn: globalFilterFn as FilterFn<T> | undefined,
    getCoreRowModel: coreRM as ReturnType<typeof getCoreRowModel<T>>,
    getFilteredRowModel: filteredRM as ReturnType<typeof getFilteredRowModel<T>>,
    getSortedRowModel: sortedRM as ReturnType<typeof getSortedRowModel<T>>,
    getPaginationRowModel: paginationRM as ReturnType<typeof getPaginationRowModel<T>>,
  });

  const { pageIndex } = table.getState().pagination;
  const pageCount = table.getPageCount();
  const totalFiltered = table.getFilteredRowModel().rows.length;

  return (
    <div className="space-y-3">
      {/* ── Toolbar ── */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {showPeriodFilter && <PeriodFilter period={period} onPeriodChange={setPeriod} />}
          {showSearch && (
            <div className="relative max-w-[20rem]">
              <IconSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
              <Input
                variant="gris"
                placeholder={searchPlaceholder}
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                className="pl-8"
              />
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {filters && filters.length > 0 && <FilterDropdown filters={filters} />}
        </div>
      </div>

      {/* ── Filter tags ── */}
      {filters && filters.length > 0 && <FilterTags filters={filters} />}

      {/* ── Table ── */}
      {filteredData.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          {emptyIcon && <div className="rounded-full bg-gris p-4 mb-4">{emptyIcon}</div>}
          <h3 className="text-lg font-medium mb-1">{emptyTitle}</h3>
          {emptyDescription && (
            <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">{emptyDescription}</p>
          )}
          {emptyAction}
        </div>
      ) : (
        <>
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="bg-gris rounded-t-2xl">
                  {hg.headers.map((h) => (
                    <TableHead
                      key={h.id}
                      onClick={h.column.getToggleSortingHandler()}
                      className={h.column.getCanSort() ? "cursor-pointer select-none" : ""}
                    >
                      {flexRender(h.column.columnDef.header, h.getContext())}
                      {h.column.getIsSorted() === "asc"
                        ? " ↑"
                        : h.column.getIsSorted() === "desc"
                          ? " ↓"
                          : ""}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => {
                const subRowContent = renderSubRow ? renderSubRow(row.original) : null;
                return (
                  <React.Fragment key={row.id}>
                    <TableRow
                      className={`group bg-white hover:bg-gray-100/50 transition-colors ${onRowClick ? "cursor-pointer" : ""}`}
                      onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} className="py-3 font-medium">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                    {subRowContent && (
                      <TableRow className="bg-transparent hover:bg-transparent">
                        <TableCell colSpan={row.getVisibleCells().length} className="p-0">
                          {subRowContent}
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                );
              })}
            </TableBody>
          </Table>

          {/* ── Pagination ── */}
          <div className="flex items-center justify-between pt-1">
            <p className="text-xs font-medium text-gray-500">
              {totalFiltered} registro{totalFiltered !== 1 ? "s" : ""}
            </p>
            {pageCount > 1 && (
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 cursor-pointer"
                  aria-label="Página anterior"
                  disabled={!table.getCanPreviousPage()}
                  onClick={() => table.previousPage()}
                >
                  <IconChevronLeft className="size-4" />
                </Button>
                <span className="text-xs font-medium text-gray-600 px-2">
                  {pageIndex + 1} / {pageCount}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 cursor-pointer"
                  aria-label="Página siguiente"
                  disabled={!table.getCanNextPage()}
                  onClick={() => table.nextPage()}
                >
                  <IconChevronRight className="size-4" />
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
