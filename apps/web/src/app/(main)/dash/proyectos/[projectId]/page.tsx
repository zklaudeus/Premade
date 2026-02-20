"use client";

import { useDispatchStore } from "@/stores/dispatch-store";
import { useProductStore } from "@/stores/product-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import type { Product } from "@premade/types";
import { Badge } from "@premade/ui/components/badge";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { Separator } from "@premade/ui/components/separator";
import { Skeleton } from "@premade/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { IconArrowLeft, IconBox, IconDots } from "@tabler/icons-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ProductoDrawer } from "./_components/ProductoDrawer";

const STATUS_CONFIG = {
  active: { label: "Activo", variant: "default" as const },
  completed: { label: "Completado", variant: "secondary" as const },
  paused: { label: "Pausado", variant: "outline" as const },
};

const PRODUCT_STATUS = {
  active: { label: "Activo", variant: "default" as const },
  completed: { label: "Completado", variant: "secondary" as const },
};

function KpiCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-gray-200 p-4">
      <p className="text-sm text-gray-500 font-semibold">{label}</p>
      <p className="text-2xl font-semibold mt-1">{value}</p>
    </div>
  );
}

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.projectId as string;

  const { projects, loading: projectLoading, fetchProjects } = useProjectStore();
  const { products, loading: productsLoading, fetchProducts, updateProduct } = useProductStore();
  const { entries: prodEntries, fetchEntries: fetchProdEntries } = useProductionStore();
  const { entries: dispEntries, fetchEntries: fetchDispEntries } = useDispatchStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const project = projects.find((p) => p.id === projectId);

  useEffect(() => {
    if (projects.length === 0) {
      fetchProjects();
    }
  }, [projects.length, fetchProjects]);

  useEffect(() => {
    if (projectId) {
      fetchProducts(projectId);
      fetchProdEntries({ projectId });
      fetchDispEntries({ projectId });
    }
  }, [projectId, fetchProducts, fetchProdEntries, fetchDispEntries]);

  // Project-level KPIs
  const projectKpis = useMemo(() => {
    const totalProd = prodEntries.reduce((sum, e) => sum + e.quantity, 0);
    const totalDisp = dispEntries.reduce((sum, e) => sum + e.quantity, 0);
    return {
      totalProducido: totalProd,
      totalDespachado: totalDisp,
      stock: totalProd - totalDisp,
    };
  }, [prodEntries, dispEntries]);

  function handleCreate() {
    setEditingProduct(null);
    setDrawerOpen(true);
  }

  function handleEdit(product: Product) {
    setEditingProduct(product);
    setDrawerOpen(true);
  }

  async function handleToggleStatus(product: Product) {
    await updateProduct({
      projectId,
      productId: product.id,
      status: product.status === "active" ? "completed" : "active",
    });
  }

  if (projectLoading && !project) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={`kpi-skeleton-${i}`} className="rounded-xl border border-gray-200 p-4 space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
            </div>
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <h3 className="text-lg font-semibold mb-1">Proyecto no encontrado</h3>
        <p className="text-sm text-gray-500 mb-6">
          El proyecto que buscas no existe o fue eliminado
        </p>
        <Button onClick={() => router.push("/dash")} className="cursor-pointer">
          Volver al inicio
        </Button>
      </div>
    );
  }

  const statusCfg = STATUS_CONFIG[project.status];

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <Link
          href="/dash"
          className="flex items-center gap-1 font-semibold hover:text-gray-900 transition-colors cursor-pointer"
        >
          <IconArrowLeft className="size-4" />
          Inicio
        </Link>
        <span>/</span>
        <span className="font-semibold text-gray-900">{project.name}</span>
      </div>

      {/* Header */}
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{project.name}</h1>
        <Badge variant={statusCfg.variant}>{statusCfg.label}</Badge>
      </div>

      {/* Project info row */}
      <div className="flex flex-wrap items-center gap-6 text-sm">
        <span className="font-semibold text-gray-500">
          Código: <span className="text-gray-900">{project.code}</span>
        </span>
        <span className="font-semibold text-gray-500">
          Cliente: <span className="text-gray-900">{project.client}</span>
        </span>
        <span className="font-semibold text-gray-500">
          Casas: <span className="text-gray-900">{project.totalHouses}</span>
        </span>
      </div>

      <Separator className="bg-gray-200" />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label="Total producido" value={projectKpis.totalProducido} />
        <KpiCard label="Total despachado" value={projectKpis.totalDespachado} />
        <KpiCard label="Stock" value={projectKpis.stock} />
        <KpiCard label="Productos" value={products.length} />
      </div>

      <Separator className="bg-gray-200" />

      {/* Products section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Productos</h2>
          <Button onClick={handleCreate} className="cursor-pointer">
            + Crear producto
          </Button>
        </div>

        {productsLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={`product-skeleton-${i}`} className="h-12 w-full" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-full bg-gris p-4 mb-4">
              <IconBox className="size-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold mb-1">Sin productos</h3>
            <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">
              Agrega modelos de casa para definir sus paneles y requisitos
            </p>
            <Button onClick={handleCreate} className="cursor-pointer">
              Crear producto
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-gris rounded-xl">
                <TableHead>Nombre</TableHead>
                <TableHead>Código</TableHead>
                <TableHead>Cantidad</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product) => {
                const pStatus = PRODUCT_STATUS[product.status];
                return (
                  <TableRow
                    key={product.id}
                    className="bg-white hover:bg-gray-100/50 cursor-pointer transition-colors"
                    onClick={() =>
                      router.push(`/dash/proyectos/${projectId}/productos/${product.id}`)
                    }
                  >
                    <TableCell className="font-semibold">{product.name}</TableCell>
                    <TableCell className="font-semibold text-gray-600">{product.code}</TableCell>
                    <TableCell className="font-semibold">{product.quantity}</TableCell>
                    <TableCell>
                      <Badge variant={pStatus.variant}>{pStatus.label}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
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
                              handleEdit(product);
                            }}
                          >
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleStatus(product);
                            }}
                          >
                            {product.status === "active" ? "Marcar completado" : "Reactivar"}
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
      </div>

      <ProductoDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        product={editingProduct}
        projectId={projectId}
      />
    </div>
  );
}
