"use client";

import { formatCLP } from "@/lib/format";
import { useProductStore } from "@/stores/product-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import type { Variable } from "@premade/types";
import { Badge } from "@premade/ui/components/badge";
import { Button } from "@premade/ui/components/button";
import { Card, CardContent } from "@premade/ui/components/card";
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
import { IconArrowLeft, IconDots, IconVariable } from "@tabler/icons-react";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { VariableDrawer } from "./_components/VariableDrawer";

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.projectId as string;
  const productId = params.productId as string;

  const { projects, fetchProjects } = useProjectStore();
  const { products, loading: productLoading, fetchProducts } = useProductStore();
  const {
    variables,
    loading: variablesLoading,
    fetchVariables,
    deleteVariable,
  } = useVariableStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingVariable, setEditingVariable] = useState<Variable | null>(null);
  const [deletingVariable, setDeletingVariable] = useState<Variable | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const project = projects.find((p) => p.id === projectId);
  const product = products.find((p) => p.id === productId);

  useEffect(() => {
    if (projects.length === 0) {
      fetchProjects();
    }
  }, [projects.length, fetchProjects]);

  useEffect(() => {
    if (projectId && products.length === 0) {
      fetchProducts(projectId);
    }
  }, [projectId, products.length, fetchProducts]);

  useEffect(() => {
    if (projectId && productId) {
      fetchVariables(projectId, productId);
    }
  }, [projectId, productId, fetchVariables]);

  function handleCreate() {
    setEditingVariable(null);
    setDrawerOpen(true);
  }

  function handleEdit(variable: Variable) {
    setEditingVariable(variable);
    setDrawerOpen(true);
  }

  async function handleConfirmDelete() {
    if (!deletingVariable) return;
    setIsDeleting(true);
    await deleteVariable({
      projectId,
      productId,
      variableId: deletingVariable.id,
    });
    setIsDeleting(false);
    setDeletingVariable(null);
  }

  if ((productLoading && !product) || (!project && projects.length === 0)) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={`kpi-skeleton-${i}`}>
              <CardContent className="pt-4 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <h3 className="text-lg font-semibold mb-1">Producto no encontrado</h3>
        <p className="text-sm text-gray-500 mb-6">
          El producto que buscas no existe o fue eliminado
        </p>
        <Button
          onClick={() => router.push(`/dash/proyectos/${projectId}`)}
          className="cursor-pointer"
        >
          Volver al proyecto
        </Button>
      </div>
    );
  }

  const totalVariables = variables.length;
  const _totalRequerido = variables.reduce(
    (acc, v) => acc + v.requiredPerUnit * product.quantity,
    0
  );
  const valorTotal = variables.reduce(
    (acc, v) => acc + v.unitCost * v.requiredPerUnit * product.quantity,
    0
  );

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <Link
          href="/dash/proyectos"
          className="font-semibold hover:text-gray-900 transition-colors cursor-pointer"
        >
          Proyectos
        </Link>
        <span>/</span>
        <Link
          href={`/dash/proyectos/${projectId}`}
          className="font-semibold hover:text-gray-900 transition-colors cursor-pointer"
        >
          {project?.name ?? "..."}
        </Link>
        <span>/</span>
        <span className="font-semibold text-gray-900">{product.name}</span>
      </div>

      {/* Header */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="size-8 cursor-pointer"
          onClick={() => router.push(`/dash/proyectos/${projectId}`)}
          title="Volver al proyecto"
        >
          <IconArrowLeft className="size-4" />
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">{product.name}</h1>
        <Badge variant={product.status === "active" ? "default" : "secondary"}>
          {product.status === "active" ? "Activo" : "Completado"}
        </Badge>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Código</p>
            <span className="text-2xl font-semibold">{product.code}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Cantidad</p>
            <span className="text-2xl font-semibold">{product.quantity}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Variables</p>
            <div className="flex items-center gap-2 mt-1">
              <IconVariable className="size-5 text-gray-500" />
              <span className="text-2xl font-semibold">{totalVariables}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Valor total</p>
            <span className="text-2xl font-semibold">{formatCLP(valorTotal)}</span>
          </CardContent>
        </Card>
      </div>

      {/* Variables section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Variables (paneles)</h2>
          <Button onClick={handleCreate} className="cursor-pointer">
            + Crear variable
          </Button>
        </div>

        {variablesLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={`var-skeleton-${i}`} className="h-12 w-full" />
            ))}
          </div>
        ) : variables.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-full bg-gris p-4 mb-4">
              <IconVariable className="size-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold mb-1">Sin variables</h3>
            <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">
              Agrega los paneles o componentes que requiere este producto
            </p>
            <Button onClick={handleCreate} className="cursor-pointer">
              Crear variable
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-gris rounded-xl">
                <TableHead>Panel</TableHead>
                <TableHead>Código</TableHead>
                <TableHead>Req/unidad</TableHead>
                <TableHead>Costo unit.</TableHead>
                <TableHead>Unidad</TableHead>
                <TableHead>Total requerido</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {variables.map((variable) => (
                <TableRow
                  key={variable.id}
                  className="bg-white hover:bg-gray-100/50 transition-colors"
                >
                  <TableCell className="font-semibold">{variable.name}</TableCell>
                  <TableCell className="font-semibold text-gray-600">{variable.code}</TableCell>
                  <TableCell className="font-semibold">{variable.requiredPerUnit}</TableCell>
                  <TableCell className="font-semibold">{formatCLP(variable.unitCost)}</TableCell>
                  <TableCell className="font-semibold text-gray-600">{variable.unit}</TableCell>
                  <TableCell className="font-semibold">
                    {(variable.requiredPerUnit * product.quantity).toLocaleString("es-CL")}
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
                          onClick={() => handleEdit(variable)}
                        >
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="cursor-pointer text-red-600"
                          onClick={() => setDeletingVariable(variable)}
                        >
                          Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <VariableDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        variable={editingVariable}
        projectId={projectId}
        productId={productId}
      />

      {/* Delete confirmation dialog */}
      <Dialog
        open={deletingVariable !== null}
        onOpenChange={(open) => !open && setDeletingVariable(null)}
      >
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Eliminar variable</DialogTitle>
            <DialogDescription className="text-sm text-gray-500">
              ¿Estás seguro de eliminar &quot;{deletingVariable?.name}&quot;? Esta acción no se
              puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingVariable(null)}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="cursor-pointer"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Eliminando...
                </>
              ) : (
                "Eliminar"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
