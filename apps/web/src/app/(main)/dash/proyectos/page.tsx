"use client";

import { DataTable } from "@/components/DataTable";
import { useProjectStore } from "@/stores/project-store";
import type { Project } from "@premade/types";
import { Badge } from "@premade/ui/components/badge";
import { Button } from "@premade/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@premade/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { Skeleton } from "@premade/ui/components/skeleton";
import { IconDots, IconFolderPlus } from "@tabler/icons-react";
import { Loader2 } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ProyectoDrawer } from "./_components/ProyectoDrawer";

const STATUS_CONFIG = {
  active: { label: "Activo", variant: "default" as const },
  completed: { label: "Completado", variant: "secondary" as const },
  paused: { label: "Pausado", variant: "outline" as const },
};

export default function ProyectosPage() {
  const router = useRouter();
  const { projects, loading, fetchProjects, updateProject, deleteProject } = useProjectStore();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  function handleCreate() {
    setEditingProject(null);
    setDrawerOpen(true);
  }

  function handleEdit(project: Project) {
    setEditingProject(project);
    setDrawerOpen(true);
  }

  function handleToggleStatus(project: Project) {
    const newStatus = project.status === "active" ? "paused" : "active";
    updateProject({ id: project.id, status: newStatus });
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    await deleteProject(deleteTarget.id);
    setDeleteSubmitting(false);
    setDeleteTarget(null);
  }

  const columns = useMemo<ColumnDef<Project, unknown>[]>(
    () => [
      { accessorKey: "name", header: "Nombre" },
      {
        accessorKey: "code",
        header: "Código",
        cell: ({ row }) => <span className="text-gray-600">{row.original.code}</span>,
      },
      {
        accessorKey: "client",
        header: "Cliente",
        cell: ({ row }) => <span className="text-gray-600">{row.original.client}</span>,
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
        accessorKey: "totalHouses",
        header: "Casas",
      },
      {
        id: "actions",
        header: () => <span className="text-right block">Acciones</span>,
        cell: ({ row }) => {
          const project = row.original;
          return (
            <div className="text-right">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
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
                      handleEdit(project);
                    }}
                  >
                    Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleStatus(project);
                    }}
                  >
                    {project.status === "active" ? "Pausar" : "Activar"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer text-red-600 focus:text-red-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTarget(project);
                    }}
                  >
                    🗑 Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
        enableSorting: false,
      },
    ],
    []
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
        <h1 className="text-2xl font-semibold tracking-tight">Proyectos</h1>
        <Button onClick={handleCreate} className="cursor-pointer">
          + Crear proyecto
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={projects}
        showPeriodFilter={false}
        csvExport={{
          filename: "proyectos",
          headers: ["Nombre", "Código", "Cliente", "Estado", "Casas"],
          rowMapper: (row) => {
            const p = row as Project;
            return [
              p.name,
              p.code,
              p.client,
              STATUS_CONFIG[p.status]?.label ?? p.status,
              String(p.totalHouses),
            ];
          },
        }}
        onRowClick={(project) => router.push(`/dash/proyectos/${project.id}`)}
        emptyIcon={<IconFolderPlus className="size-8 text-gray-400" />}
        emptyTitle="Sin proyectos"
        emptyDescription="Crea tu primer proyecto para comenzar a registrar producción"
        emptyAction={
          <Button onClick={handleCreate} className="cursor-pointer">
            Crear proyecto
          </Button>
        }
      />

      <ProyectoDrawer open={drawerOpen} onOpenChange={setDrawerOpen} project={editingProject} />

      {/* Delete Confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-[24rem]">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Eliminar proyecto</DialogTitle>
            <DialogDescription className="text-sm text-gray-500">
              ¿Eliminar <span className="font-semibold text-gray-900">{deleteTarget?.name}</span>? Se borrarán todas las tipologías, producción y despachos asociados. Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} className="cursor-pointer">
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDeleteConfirm} disabled={deleteSubmitting} className="cursor-pointer">
              {deleteSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
