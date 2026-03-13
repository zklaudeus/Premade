"use client";

import { DataTable } from "@/components/DataTable";
import { useCrewStore } from "@/stores/crew-store";
import { useProductionStore } from "@/stores/production-store";
import type { Crew } from "@premade/types";
import { Badge } from "@premade/ui/components/badge";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { Skeleton } from "@premade/ui/components/skeleton";
import { IconDots, IconUsers } from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { useMockData } from "@/stores/mock-store";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CuadrillaDialog } from "./_components/CuadrillaDialog";
import { DeleteCuadrillaDialog } from "./_components/DeleteCuadrillaDialog";

const STATUS_CONFIG = {
  active: { label: "Activa", variant: "default" as const },
  inactive: { label: "Inactiva", variant: "outline" as const },
};

export default function CuadrillasPage() {
  const { crews, loading, fetchCrews, updateCrew } = useCrewStore();
  const { entries: prodEntries, fetchEntries: fetchProdEntries } = useProductionStore();
  const { hasMock, mockData } = useMockData();
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCrew, setEditingCrew] = useState<Crew | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [crewToDelete, setCrewToDelete] = useState<Crew | null>(null);

  useEffect(() => {
    fetchCrews();
    fetchProdEntries({});
  }, [fetchCrews, fetchProdEntries]);

  // Effective data (merge mock when switch is on)
  const effectiveCrews = useMemo(
    () => (hasMock && mockData ? [...crews, ...mockData.crews] : crews),
    [crews, hasMock, mockData],
  );

  const effectiveProdEntries = useMemo(
    () => (hasMock && mockData ? [...prodEntries, ...mockData.prodEntries] : prodEntries),
    [prodEntries, hasMock, mockData],
  );

  // Production totals per crew
  const crewProdTotals = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of effectiveProdEntries) {
      map[e.crewId] = (map[e.crewId] ?? 0) + e.quantity;
    }
    return map;
  }, [effectiveProdEntries]);

  function handleCreate() {
    setEditingCrew(null);
    setDialogOpen(true);
  }

  function handleEdit(crew: Crew) {
    setEditingCrew(crew);
    setDialogOpen(true);
  }

  function handleToggleStatus(crew: Crew) {
    const newStatus = crew.status === "active" ? "inactive" : "active";
    updateCrew({ id: crew.id, status: newStatus });
  }

  function handleDeleteClick(crew: Crew) {
    setCrewToDelete(crew);
    setDeleteDialogOpen(true);
  }

  const columns = useMemo<ColumnDef<Crew, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Nombre",
      },
      {
        id: "totalProduced",
        header: "Total producción",
        cell: ({ row }) => {
          const total = crewProdTotals[row.original.id] ?? 0;
          return <span className={total > 0 ? "" : "text-gray-400"}>{total}</span>;
        },
      },
      {
        accessorKey: "status",
        header: "Estado",
        cell: ({ row }) => {
          const status = STATUS_CONFIG[row.original.status] ?? STATUS_CONFIG.active;
          return <Badge variant={status.variant}>{status.label}</Badge>;
        },
      },
      {
        id: "actions",
        header: () => <span className="text-right block">Acciones</span>,
        cell: ({ row }) => {
          const crew = row.original;
          return (
            <div className="text-right">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Acciones de cuadrilla"
                    className="size-8 cursor-pointer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <IconDots className="size-4 text-gray-500" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEdit(crew);
                    }}
                  >
                    Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      router.push(`/dash/produccion?crew=${crew.id}`);
                    }}
                  >
                    Ver producción
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleStatus(crew);
                    }}
                  >
                    {crew.status === "active" ? "Desactivar" : "Activar"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer text-red-600 focus:text-red-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteClick(crew);
                    }}
                  >
                    Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
        enableSorting: false,
      },
    ],
    [crewProdTotals, router]
  );

  if (loading) {
    return (
      <div>
        <div className="flex items-center justify-between mb-6">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-9 w-36" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={`sk-${i}`} className="h-12 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-medium tracking-tight">Cuadrillas</h1>
        <Button onClick={handleCreate} className="cursor-pointer">
          + Crear cuadrilla
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={effectiveCrews}
        showPeriodFilter={false}
        showSearch={false}
        csvExport={{
          filename: "cuadrillas",
          headers: ["Nombre", "Estado"],
          rowMapper: (row) => {
            const c = row as Crew;
            return [c.name, c.status === "active" ? "Activa" : "Inactiva"];
          },
        }}
        emptyIcon={<IconUsers className="size-8 text-gray-400" />}
        emptyTitle="Sin cuadrillas"
        emptyDescription="Crea tu primera cuadrilla para asignar producción"
        emptyAction={
          <Button onClick={handleCreate} className="cursor-pointer">
            Crear cuadrilla
          </Button>
        }
      />

      <CuadrillaDialog open={dialogOpen} onOpenChange={setDialogOpen} crew={editingCrew} />

      <DeleteCuadrillaDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        crew={crewToDelete}
      />
    </div>
  );
}
