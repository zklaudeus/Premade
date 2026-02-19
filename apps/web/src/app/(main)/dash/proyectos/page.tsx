"use client";

import { useEffect, useState } from "react";
import { useProjectStore } from "@/stores/project-store";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { Badge } from "@premade/ui/components/badge";
import { Button } from "@premade/ui/components/button";
import { Skeleton } from "@premade/ui/components/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { IconDots, IconFolderPlus } from "@tabler/icons-react";
import { ProyectoDrawer } from "./_components/ProyectoDrawer";
import type { Project } from "@premade/types";

const STATUS_CONFIG = {
  active: { label: "Activo", variant: "default" as const },
  completed: { label: "Completado", variant: "secondary" as const },
  paused: { label: "Pausado", variant: "outline" as const },
};

export default function ProyectosPage() {
  const { projects, loading, fetchProjects, updateProject } = useProjectStore();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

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

      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="rounded-full bg-gris p-4 mb-4">
            <IconFolderPlus className="size-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold mb-1">Sin proyectos</h3>
          <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">
            Crea tu primer proyecto para comenzar a registrar producción
          </p>
          <Button onClick={handleCreate} className="cursor-pointer">
            Crear proyecto
          </Button>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-gris rounded-xl">
              <TableHead>Nombre</TableHead>
              <TableHead>Código</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Casas</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {projects.map((project) => {
              const status = STATUS_CONFIG[project.status] ?? STATUS_CONFIG.active;
              return (
                <TableRow
                  key={project.id}
                  className="bg-white hover:bg-gray-100/50 cursor-pointer transition-colors"
                >
                  <TableCell className="font-semibold">{project.name}</TableCell>
                  <TableCell className="font-semibold text-gray-600">
                    {project.code}
                  </TableCell>
                  <TableCell className="font-semibold text-gray-600">
                    {project.client}
                  </TableCell>
                  <TableCell>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </TableCell>
                  <TableCell className="font-semibold">
                    {project.totalHouses}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 cursor-pointer"
                        >
                          <IconDots className="size-4 text-gray-500" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEdit(project)}>
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleToggleStatus(project)}>
                          {project.status === "active" ? "Pausar" : "Activar"}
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

      <ProyectoDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        project={editingProject}
      />
    </div>
  );
}
