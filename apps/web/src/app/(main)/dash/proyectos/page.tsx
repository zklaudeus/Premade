"use client";

import { DataTable } from "@/components/DataTable";
import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import { PageSkeleton } from "@/components/PageSkeleton";
import { callFunction } from "@/lib/firebase/functions";
import { useProductStore } from "@/stores/product-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import type { Project } from "@premade/types";
import { Badge } from "@premade/ui/components/badge";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { IconDots, IconFolderPlus } from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ProyectoDrawer } from "./_components/ProyectoDrawer";

const STATUS_CONFIG = {
  active: { label: "Activo", variant: "default" as const },
  completed: { label: "Completado", variant: "secondary" as const },
  paused: { label: "Pausado", variant: "outline" as const },
};

export default function ProyectosPage() {
  const router = useRouter();
  const { projects, loading, fetchProjects, updateProject, deleteProject, createProject } =
    useProjectStore();
  const { createProduct } = useProductStore();
  const { createVariable } = useVariableStore();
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

  const handleEdit = useCallback((project: Project) => {
    setEditingProject(project);
    setDrawerOpen(true);
  }, []);
  const handleToggleStatus = useCallback(
    (project: Project) => {
      updateProject({ id: project.id, status: project.status === "active" ? "paused" : "active" });
    },
    [updateProject]
  );

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    await deleteProject(deleteTarget.id);
    setDeleteSubmitting(false);
    setDeleteTarget(null);
  }

  const handleDuplicateProject = useCallback(
    async (project: Project) => {
      toast.info("Duplicando proyecto...");
      try {
        const newProjectId = await createProject({
          name: `${project.name} (copia)`,
          code: `${project.code}-copia`,
          client: project.client,
          totalHouses: project.totalHouses,
          purchaseOrderQty: project.purchaseOrderQty,
          purchaseOrderPrice: project.purchaseOrderPrice,
          startDate: project.startDate,
          targetEndDate: project.targetEndDate,
        });
        if (!newProjectId) return;

        const productsResp = await callFunction<import("@premade/types").Product[]>(
          "getProductsByProjectFn",
          { projectId: project.id }
        );
        const origProducts = productsResp.data ?? [];

        // Duplicate all products + variables in parallel
        await Promise.all(
          origProducts.map(async (prod) => {
            const newProdId = await createProduct({
              projectId: newProjectId,
              name: prod.name,
              code: prod.code,
              quantity: prod.quantity,
              price: prod.price,
            });
            if (!newProdId) return;
            const varsResp = await callFunction<import("@premade/types").Variable[]>(
              "getVariablesByProductFn",
              { projectId: project.id, productId: prod.id }
            );
            await Promise.all(
              (varsResp.data ?? []).map((v) =>
                createVariable({
                  projectId: newProjectId,
                  productId: newProdId,
                  name: v.name,
                  code: v.code,
                  requiredPerUnit: v.requiredPerUnit,
                  m2: v.m2 ?? 0,
                  price: v.price ?? 0,
                  unit: v.unit,
                  workTypeIds: v.workTypeIds ?? [],
                })
              )
            );
          })
        );
        toast.success("Proyecto duplicado con todas sus tipologías y componentes");
        fetchProjects();
      } catch (err) {
        console.error("handleDuplicateProject error:", err);
        toast.error("Error al duplicar el proyecto. Intenta de nuevo.");
      }
    },
    [createProject, createProduct, createVariable, fetchProjects]
  );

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
          const s = STATUS_CONFIG[row.original.status] ?? STATUS_CONFIG.active;
          return <Badge variant={s.variant}>{s.label}</Badge>;
        },
      },
      { accessorKey: "totalHouses", header: "Casas" },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const project = row.original;
          return (
            <div className="text-right">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7 cursor-pointer transition-opacity"
                    aria-label="Acciones"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <IconDots className="size-4 text-gray-400" />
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
                      handleDuplicateProject(project);
                    }}
                  >
                    Duplicar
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
    [handleEdit, handleToggleStatus, handleDuplicateProject]
  );

  if (loading) return <PageSkeleton showTitle showAction />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Proyectos</h1>
        <Button onClick={handleCreate} className="cursor-pointer">
          + Crear proyecto
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={projects}
        showPeriodFilter={false}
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

      <DeleteConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Eliminar proyecto"
        description={`¿Eliminar ${deleteTarget?.name}? Se borrarán todas las tipologías, producción y despachos asociados. Esta acción no se puede deshacer.`}
        onConfirm={handleDeleteConfirm}
        isSubmitting={deleteSubmitting}
      />
    </div>
  );
}
