"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useProjectStore } from "@/stores/project-store";
import { useProductStore } from "@/stores/product-store";
import { Card, CardContent } from "@premade/ui/components/card";
import { Badge } from "@premade/ui/components/badge";
import { Button } from "@premade/ui/components/button";
import { Skeleton } from "@premade/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import {
  IconArrowLeft,
  IconBox,
  IconDots,
  IconHome,
  IconPlus,
} from "@tabler/icons-react";
import type { Product } from "@premade/types";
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

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.projectId as string;

  const { projects, loading: projectLoading, fetchProjects } = useProjectStore();
  const { products, loading: productsLoading, fetchProducts, updateProduct } = useProductStore();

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
    }
  }, [projectId, fetchProducts]);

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
            <Card key={`kpi-skeleton-${i}`}>
              <CardContent className="pt-4 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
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
        <Button onClick={() => router.push("/dash/proyectos")} className="cursor-pointer">
          Volver a proyectos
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
          href="/dash/proyectos"
          className="flex items-center gap-1 font-semibold hover:text-gray-900 transition-colors cursor-pointer"
        >
          <IconArrowLeft className="size-4" />
          Proyectos
        </Link>
        <span>/</span>
        <span className="font-semibold text-gray-900">{project.name}</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {project.name}
          </h1>
          <Badge variant={statusCfg.variant}>{statusCfg.label}</Badge>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Código</p>
            <span className="text-2xl font-semibold">{project.code}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Cliente</p>
            <span className="text-2xl font-semibold">{project.client}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Total casas</p>
            <div className="flex items-center gap-2 mt-1">
              <IconHome className="size-5 text-gray-500" />
              <span className="text-2xl font-semibold">{project.totalHouses}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Productos</p>
            <div className="flex items-center gap-2 mt-1">
              <IconBox className="size-5 text-gray-500" />
              <span className="text-2xl font-semibold">{products.length}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Products section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Productos</h2>
          <Button onClick={handleCreate} className="cursor-pointer">
            <IconPlus className="size-4" />
            Producto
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
                    className="bg-white hover:bg-gray-100/50 cursor-pointer"
                    onClick={() =>
                      router.push(
                        `/dash/proyectos/${projectId}/productos/${product.id}`,
                      )
                    }
                  >
                    <TableCell className="font-semibold">
                      {product.name}
                    </TableCell>
                    <TableCell className="font-semibold text-gray-600">
                      {product.code}
                    </TableCell>
                    <TableCell className="font-semibold">
                      {product.quantity}
                    </TableCell>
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
                            <IconDots className="size-4" />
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
                            {product.status === "active"
                              ? "Marcar completado"
                              : "Reactivar"}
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
