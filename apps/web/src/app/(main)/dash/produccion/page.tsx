"use client";

import { useCrewStore } from "@/stores/crew-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import type { ProductionEntry } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import { Card, CardContent } from "@premade/ui/components/card";
import { Input } from "@premade/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import { Skeleton } from "@premade/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { IconHammer, IconSearch } from "@tabler/icons-react";
import {
  type ColumnDef,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { format, isAfter, parseISO, startOfWeek } from "date-fns";
import { es } from "date-fns/locale";
import { useEffect, useMemo, useState } from "react";
import { ProduccionDrawer } from "./_components/ProduccionDrawer";

const coreRowModel = getCoreRowModel<ProductionEntry>();
const filteredRowModel = getFilteredRowModel<ProductionEntry>();
const sortedRowModel = getSortedRowModel<ProductionEntry>();

export default function ProduccionPage() {
  const { entries, loading, fetchEntries } = useProductionStore();
  const { projects, fetchProjects } = useProjectStore();
  const { crews, fetchCrews } = useCrewStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState<SortingState>([{ id: "date", desc: true }]);

  useEffect(() => {
    fetchProjects();
    fetchCrews();
  }, [fetchProjects, fetchCrews]);

  useEffect(() => {
    const filters: Record<string, string> = {};
    if (projectFilter && projectFilter !== "all") {
      filters.projectId = projectFilter;
    }
    fetchEntries(filters);
  }, [projectFilter, fetchEntries]);

  const projectMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of projects) map[p.id] = p.name;
    return map;
  }, [projects]);

  const crewMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of crews) map[c.id] = c.name;
    return map;
  }, [crews]);

  const today = format(new Date(), "yyyy-MM-dd");
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });

  const kpis = useMemo(() => {
    let todayTotal = 0;
    let weekTotal = 0;
    let allTotal = 0;

    for (const entry of entries) {
      allTotal += entry.quantity;
      if (entry.date === today) {
        todayTotal += entry.quantity;
      }
      try {
        const entryDate = parseISO(entry.date);
        if (isAfter(entryDate, weekStart) || entry.date === format(weekStart, "yyyy-MM-dd")) {
          weekTotal += entry.quantity;
        }
      } catch {
        // skip invalid dates
      }
    }

    return { todayTotal, weekTotal, allTotal, totalEntries: entries.length };
  }, [entries, today, weekStart]);

  const columns = useMemo<ColumnDef<ProductionEntry>[]>(
    () => [
      {
        accessorKey: "date",
        header: "Fecha",
        cell: ({ row }) => {
          try {
            return format(parseISO(row.original.date), "dd/MM/yyyy", { locale: es });
          } catch {
            return row.original.date;
          }
        },
      },
      {
        accessorKey: "projectId",
        header: "Proyecto",
        cell: ({ row }) => projectMap[row.original.projectId] ?? row.original.projectId,
        filterFn: (row, _columnId, filterValue) => {
          if (!filterValue) return true;
          return row.original.projectId === filterValue;
        },
      },
      {
        accessorKey: "crewId",
        header: "Cuadrilla",
        cell: ({ row }) => crewMap[row.original.crewId] ?? row.original.crewId,
      },
      {
        accessorKey: "quantity",
        header: "Cantidad",
        cell: ({ row }) => row.original.quantity,
      },
      {
        accessorKey: "notes",
        header: "Notas",
        cell: ({ row }) => (
          <span className="text-gray-500 font-semibold">{row.original.notes || "—"}</span>
        ),
      },
    ],
    [projectMap, crewMap]
  );

  const table = useReactTable({
    data: entries,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: coreRowModel,
    getFilteredRowModel: filteredRowModel,
    getSortedRowModel: sortedRowModel,
  });

  function handleDrawerSuccess() {
    const filters: Record<string, string> = {};
    if (projectFilter && projectFilter !== "all") {
      filters.projectId = projectFilter;
    }
    fetchEntries(filters);
  }

  if (loading && entries.length === 0) {
    return (
      <div>
        <div className="flex items-center justify-between mb-6">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-9 w-36" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={`sk-${i}`}>
              <CardContent className="pt-4 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={`sr-${i}`} className="h-12 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Producción</h1>
        <Button onClick={() => setDrawerOpen(true)} className="cursor-pointer">
          + Registrar producción
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Hoy</p>
            <span className="text-2xl font-semibold">{kpis.todayTotal}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Esta semana</p>
            <span className="text-2xl font-semibold">{kpis.weekTotal}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Total acumulado</p>
            <span className="text-2xl font-semibold">{kpis.allTotal}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Registros</p>
            <span className="text-2xl font-semibold">{kpis.totalEntries}</span>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-4">
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger variant="gris" className="w-[14rem]">
            <SelectValue placeholder="Todos los proyectos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los proyectos</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative flex-1 max-w-[20rem]">
          <IconSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
          <Input
            variant="gris"
            placeholder="Buscar..."
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {/* Table */}
      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="rounded-full bg-gris p-4 mb-4">
            <IconHammer className="size-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold mb-1">Sin registros de producción</h3>
          <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">
            Registra la primera producción para comenzar a ver datos
          </p>
          <Button onClick={() => setDrawerOpen(true)} className="cursor-pointer">
            Registrar producción
          </Button>
        </div>
      ) : (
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
              <TableRow key={row.id} className="bg-white hover:bg-gray-100/50 transition-colors">
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className="py-3 font-semibold">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <ProduccionDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onSuccess={handleDrawerSuccess}
      />
    </div>
  );
}
