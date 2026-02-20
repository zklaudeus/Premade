"use client";

import { useCrewStore } from "@/stores/crew-store";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { IconDots, IconUsers } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { CuadrillaDialog } from "./_components/CuadrillaDialog";
import { DeleteCuadrillaDialog } from "./_components/DeleteCuadrillaDialog";

const STATUS_CONFIG = {
  active: { label: "Activa", variant: "default" as const },
  inactive: { label: "Inactiva", variant: "outline" as const },
};

export default function CuadrillasPage() {
  const { crews, loading, fetchCrews, updateCrew } = useCrewStore();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCrew, setEditingCrew] = useState<Crew | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [crewToDelete, setCrewToDelete] = useState<Crew | null>(null);

  useEffect(() => {
    fetchCrews();
  }, [fetchCrews]);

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
        <h1 className="text-2xl font-semibold tracking-tight">Cuadrillas</h1>
        <Button onClick={handleCreate} className="cursor-pointer">
          + Crear cuadrilla
        </Button>
      </div>

      {crews.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="rounded-full bg-gris p-4 mb-4">
            <IconUsers className="size-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold mb-1">Sin cuadrillas</h3>
          <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">
            Crea tu primera cuadrilla para asignar producción
          </p>
          <Button onClick={handleCreate} className="cursor-pointer">
            Crear cuadrilla
          </Button>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-gris rounded-xl">
              <TableHead>Nombre</TableHead>
              <TableHead>Miembros</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {crews.map((crew) => {
              const status = STATUS_CONFIG[crew.status] ?? STATUS_CONFIG.active;
              return (
                <TableRow key={crew.id} className="bg-white hover:bg-gray-100/50 transition-colors">
                  <TableCell className="font-semibold">{crew.name}</TableCell>
                  <TableCell className="font-semibold text-gray-600">{crew.members}</TableCell>
                  <TableCell>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-8 cursor-pointer">
                          <IconDots className="size-4 text-gray-500" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          className="cursor-pointer"
                          onClick={() => handleEdit(crew)}
                        >
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="cursor-pointer"
                          onClick={() => handleToggleStatus(crew)}
                        >
                          {crew.status === "active" ? "Desactivar" : "Activar"}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="cursor-pointer text-red-600 focus:text-red-600"
                          onClick={() => handleDeleteClick(crew)}
                        >
                          Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <CuadrillaDialog open={dialogOpen} onOpenChange={setDialogOpen} crew={editingCrew} />

      <DeleteCuadrillaDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        crew={crewToDelete}
      />
    </div>
  );
}
