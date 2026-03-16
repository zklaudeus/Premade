"use client";

import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import { KpiCard } from "@/components/KpiCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { formatCLP } from "@/lib/format";
import { useProductStore } from "@/stores/product-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import type { Variable } from "@premade/types";
import { Badge } from "@premade/ui/components/badge";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { TooltipProvider } from "@premade/ui/components/tooltip";
import { IconArrowLeft, IconDots, IconPackage, IconVariable } from "@tabler/icons-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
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
    createVariable,
  } = useVariableStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingVariable, setEditingVariable] = useState<Variable | null>(null);
  const [deletingVariable, setDeletingVariable] = useState<Variable | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const project = projects.find((p) => p.id === projectId);
  const product = products.find((p) => p.id === productId);

  useEffect(() => {
    if (projects.length === 0) fetchProjects();
  }, [projects.length, fetchProjects]);
  useEffect(() => {
    if (projectId && products.length === 0) fetchProducts(projectId);
  }, [projectId, products.length, fetchProducts]);
  useEffect(() => {
    if (projectId && productId) fetchVariables(projectId, productId);
  }, [projectId, productId, fetchVariables]);

  function handleCreate() {
    setEditingVariable(null);
    setDrawerOpen(true);
  }
  function handleEdit(variable: Variable) {
    setEditingVariable(variable);
    setDrawerOpen(true);
  }

  async function handleDuplicateVariable(variable: Variable) {
    const isMat = variable.kind === "material";
    const success = await createVariable({
      projectId,
      productId,
      kind: variable.kind ?? "component",
      name: `${variable.name} (copia)`,
      code: `${variable.code}-copia`,
      requiredPerUnit: variable.requiredPerUnit,
      m2: isMat ? undefined : (variable.m2 ?? 0),
      price: variable.price ?? 0,
      unit: variable.unit,
      workTypeIds: isMat ? [] : (variable.workTypeIds ?? []),
    });
    if (success) {
      toast.success(isMat ? "Material duplicado" : "Componente duplicado");
      fetchVariables(projectId, productId);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingVariable) return;
    setIsDeleting(true);
    await deleteVariable({ projectId, productId, variableId: deletingVariable.id });
    setIsDeleting(false);
    setDeletingVariable(null);
  }

  if ((productLoading && !product) || (!project && projects.length === 0))
    return <PageSkeleton kpiCount={4} />;

  if (!product) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <h3 className="text-lg font-medium mb-1">Tipología no encontrada</h3>
        <p className="text-sm text-gray-500 mb-6">
          La tipología que buscas no existe o fue eliminada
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

  const components = variables.filter((v) => (v.kind ?? "component") === "component");
  const materials = variables.filter((v) => v.kind === "material");
  const valorTotal = variables.reduce(
    (acc, v) => acc + (v.m2 ?? 0) * v.requiredPerUnit * product.quantity * (product.costPerM2 ?? 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <Link
          href="/dash"
          className="font-medium hover:text-gray-900 transition-colors cursor-pointer"
        >
          Inicio
        </Link>
        <span>/</span>
        <Link
          href={`/dash/proyectos/${projectId}`}
          className="font-medium hover:text-gray-900 transition-colors cursor-pointer"
        >
          {project?.name ?? "..."}
        </Link>
        <span>/</span>
        <span className="font-medium text-gray-900">{product.name}</span>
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
        <h1 className="text-3xl font-bold tracking-tight">{product.name}</h1>
        <Badge variant={product.status === "active" ? "default" : "secondary"}>
          {product.status === "active" ? "Activo" : "Completado"}
        </Badge>
      </div>

      <TooltipProvider delayDuration={200}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1">
          <KpiCard label="Código" value={product.code} tooltip="Código de la tipología" />
          <KpiCard
            label="Cantidad"
            value={product.quantity}
            tooltip="Cantidad objetivo de unidades"
          />
          <KpiCard
            label="Componentes"
            value={`${components.length} comp. / ${materials.length} mat.`}
            tooltip="Componentes y materiales definidos"
          />
          <KpiCard
            label="Valor total"
            value={formatCLP(valorTotal)}
            tooltip="Valor estimado total (precio × cantidad)"
          />
        </div>
      </TooltipProvider>

      {/* Components section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-medium">Componentes</h2>
          <Button onClick={handleCreate} className="cursor-pointer">
            + Crear componente
          </Button>
        </div>

        {variablesLoading ? (
          <PageSkeleton showTitle={false} kpiCount={0} tableRows={3} />
        ) : components.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="rounded-full bg-gris p-4 mb-4">
              <IconVariable className="size-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium mb-1">Sin componentes</h3>
            <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">
              Agrega los componentes que requiere esta tipología
            </p>
            <Button onClick={handleCreate} className="cursor-pointer">
              Crear componente
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-gris rounded-t-2xl">
                <TableHead>Componente</TableHead>
                <TableHead>Código</TableHead>
                <TableHead>Req/unidad</TableHead>
                <TableHead>m²</TableHead>
                <TableHead>Total requerido</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {components.map((variable) => (
                <TableRow
                  key={variable.id}
                  className="bg-white hover:bg-gray-100/50 transition-colors group"
                >
                  <TableCell className="font-medium">{variable.name}</TableCell>
                  <TableCell className="font-medium text-gray-600">{variable.code}</TableCell>
                  <TableCell className="font-medium">{variable.requiredPerUnit}</TableCell>
                  <TableCell className="font-medium text-gray-600">
                    {variable.m2 ? `${variable.m2} m²` : "—"}
                  </TableCell>
                  <TableCell className="font-medium">
                    {(variable.requiredPerUnit * product.quantity).toLocaleString("es-CL")}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                          aria-label="Acciones"
                        >
                          <IconDots className="size-4 text-gray-400" />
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
                          className="cursor-pointer"
                          onClick={() => handleDuplicateVariable(variable)}
                        >
                          Duplicar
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

      {/* Materials section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-medium">Kit Materiales</h2>
        </div>

        {variablesLoading ? (
          <PageSkeleton showTitle={false} kpiCount={0} tableRows={2} />
        ) : materials.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="rounded-full bg-gris p-4 mb-4">
              <IconPackage className="size-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium mb-1">Sin materiales</h3>
            <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">
              Los materiales se agregan desde el drawer de tipología
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-gris rounded-t-2xl">
                <TableHead>Material</TableHead>
                <TableHead>Código</TableHead>
                <TableHead>Req/unidad</TableHead>
                <TableHead>Precio</TableHead>
                <TableHead>Total requerido</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {materials.map((variable) => (
                <TableRow
                  key={variable.id}
                  className="bg-white hover:bg-gray-100/50 transition-colors group"
                >
                  <TableCell className="font-medium">{variable.name}</TableCell>
                  <TableCell className="font-medium text-gray-600">{variable.code}</TableCell>
                  <TableCell className="font-medium">{variable.requiredPerUnit}</TableCell>
                  <TableCell className="font-medium text-gray-600">
                    {variable.price ? formatCLP(variable.price) : "—"}
                  </TableCell>
                  <TableCell className="font-medium">
                    {(variable.requiredPerUnit * product.quantity).toLocaleString("es-CL")}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                          aria-label="Acciones"
                        >
                          <IconDots className="size-4 text-gray-400" />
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
                          className="cursor-pointer"
                          onClick={() => handleDuplicateVariable(variable)}
                        >
                          Duplicar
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

      <DeleteConfirmDialog
        open={deletingVariable !== null}
        onOpenChange={(open) => !open && setDeletingVariable(null)}
        title={deletingVariable?.kind === "material" ? "Eliminar material" : "Eliminar componente"}
        description={`¿Eliminar "${deletingVariable?.name}"? Esta acción no se puede deshacer.`}
        onConfirm={handleConfirmDelete}
        isSubmitting={isDeleting}
      />
    </div>
  );
}
