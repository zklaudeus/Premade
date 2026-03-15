"use client";

import type { AnalyticsPeriod } from "@/components/PeriodFilter";
import { PeriodFilter, filterByPeriod } from "@/components/PeriodFilter";
import { exportToCsv } from "@/lib/csv-export";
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
import { IconChevronLeft, IconChevronRight, IconDownload, IconSearch } from "@tabler/icons-react";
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
import { useCallback, useMemo, useState } from "react";

// ─── Pre-create row models outside component (avoid infinite re-renders) ──
const coreRM = getCoreRowModel();
const filteredRM = getFilteredRowModel();
const sortedRM = getSortedRowModel();
const paginationRM = getPaginationRowModel();

// ─── Types ──────────────────────────────────────────────────

export interface CsvConfig {
  filename: string;
  headers: string[];
  /** Map each row to an array of string values matching headers order */
  rowMapper: (row: unknown) => string[];
}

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
  /** CSV export config. If provided, shows export button */
  csvExport?: CsvConfig;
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
  /** Extra toolbar elements (rendered before search) */
  toolbar?: React.ReactNode;
  /** Custom global filter function for searching resolved values */
  globalFilterFn?: FilterFn<T>;
}

// ─── Component ──────────────────────────────────────────────

export function DataTable<T>({
  columns,
  data,
  showPeriodFilter = false,
  showSearch = true,
  searchPlaceholder = "Buscar...",
  csvExport,
  pageSize = 25,
  onRowClick,
  emptyIcon,
  emptyTitle = "Sin datos",
  emptyDescription = "",
  emptyAction,
  defaultSorting = [],
  toolbar,
  globalFilterFn,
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

  // CSV export handler
  const handleExport = useCallback(() => {
    if (!csvExport) return;
    const allRows = table.getFilteredRowModel().rows.map((r) => r.original);
    exportToCsv(
      csvExport.filename,
      csvExport.headers,
      allRows.map((row) => csvExport.rowMapper(row))
    );
  }, [csvExport, table]);

  const { pageIndex } = table.getState().pagination;
  const pageCount = table.getPageCount();
  const totalFiltered = table.getFilteredRowModel().rows.length;

  return (
    <div className="space-y-3">
      {/* ── Toolbar ── */}
      <div className="flex flex-wrap items-center gap-3">
        {showPeriodFilter && <PeriodFilter period={period} onPeriodChange={setPeriod} />}
        {toolbar}
        {showSearch && (
          <div className="relative flex-1 max-w-[20rem]">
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
        {csvExport && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            className="ml-auto cursor-pointer"
          >
            <IconDownload className="size-4 mr-1.5" />
            CSV
          </Button>
        )}
      </div>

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
                <TableRow key={hg.id} className="bg-gris rounded-xl">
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
              {table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  className={`group bg-white hover:bg-gray-100/50 transition-colors ${onRowClick ? "cursor-pointer" : ""}`}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="py-3 font-medium">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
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
