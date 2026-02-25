"use client";

import { DataTable } from "@/components/DataTable";
import { type AnalyticsPeriod, PeriodFilter, filterByPeriod } from "@/components/PeriodFilter";
import { exportToCsv } from "@/lib/csv-export";
import { formatCLP } from "@/lib/format";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useProductStore } from "@/stores/product-store";
import { useMockData } from "@/stores/mock-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import type { Product, Project, Variable } from "@premade/types";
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
import { IconArrowLeft, IconBox, IconDots, IconDownload, IconPencil } from "@tabler/icons-react";
import { Loader2 } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ProductionDispatchChart } from "../../_components/ActivityCharts";
import { ProductoDrawer } from "./_components/ProductoDrawer";
import { ProyectoDrawer } from "../_components/ProyectoDrawer";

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
  const { products, loading: productsLoading, fetchProducts, updateProduct, deleteProduct } = useProductStore();
  const { entries: prodEntries, fetchEntries: fetchProdEntries } = useProductionStore();
  const { entries: dispEntries, fetchEntries: fetchDispEntries } = useDispatchStore();
  const { fetchAllVariablesForProject } = useVariableStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");
  const [allVariables, setAllVariables] = useState<Variable[]>([]);
  const { hasMock, mockData } = useMockData();

  const isMockProject = projectId.startsWith("proj-");

  const project = isMockProject
    ? mockData?.projects.find((p) => p.id === projectId)
    : projects.find((p) => p.id === projectId);

  const effectiveProducts = useMemo(() => {
    if (isMockProject) return mockData?.productsByProject.get(projectId) ?? [];
    return products;
  }, [isMockProject, projectId, products, mockData]);

  const effectiveVars = useMemo(() => {
    if (isMockProject) return mockData?.allVariables.filter((v) => v.projectId === projectId) ?? [];
    return allVariables;
  }, [isMockProject, projectId, allVariables, mockData]);

  const effectiveProdEntries = useMemo(() => {
    if (isMockProject) return mockData?.prodEntries.filter((e) => e.projectId === projectId) ?? [];
    return prodEntries;
  }, [isMockProject, projectId, prodEntries, mockData]);

  const effectiveDispEntries = useMemo(() => {
    if (isMockProject) return mockData?.dispEntries.filter((e) => e.projectId === projectId) ?? [];
    return dispEntries;
  }, [isMockProject, projectId, dispEntries, mockData]);

  useEffect(() => {
    if (projects.length === 0) fetchProjects();
  }, [projects.length, fetchProjects]);

  useEffect(() => {
    if (projectId && !isMockProject) {
      fetchProducts(projectId);
      fetchProdEntries({ projectId });
      fetchDispEntries({ projectId });
    }
  }, [projectId, isMockProject, fetchProducts, fetchProdEntries, fetchDispEntries]);

  useEffect(() => {
    if (projectId && !isMockProject && products.length > 0) {
      fetchAllVariablesForProject(
        projectId,
        products.map((p) => p.id)
      ).then(setAllVariables);
    }
  }, [projectId, isMockProject, products, fetchAllVariablesForProject]);

  const filteredProd = useMemo(
    () => filterByPeriod(effectiveProdEntries, period),
    [effectiveProdEntries, period]
  );
  const filteredDisp = useMemo(
    () => filterByPeriod(effectiveDispEntries, period),
    [effectiveDispEntries, period]
  );

  const varNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const v of effectiveVars) map[v.id] = v.name;
    return map;
  }, [effectiveVars]);

  const productNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of effectiveProducts) map[p.id] = p.name;
    return map;
  }, [effectiveProducts]);

  // ── CSV export handlers ──
  const handleExportProduction = useCallback(() => {
    exportToCsv(
      `produccion-${project?.code ?? projectId}`,
      ["Fecha", "Producto", "Variable", "Cuadrilla", "Cantidad", "Notas"],
      filteredProd.map((e) => [
        e.date,
        productNameMap[e.productId] ?? e.productId,
        varNameMap[e.variableId] ?? e.variableId,
        e.crewId ?? "",
        String(e.quantity),
        e.notes ?? "",
      ])
    );
  }, [filteredProd, project, projectId, productNameMap, varNameMap]);

  const handleExportDispatch = useCallback(() => {
    exportToCsv(
      `despachos-${project?.code ?? projectId}`,
      ["Fecha", "Producto", "Variable", "Destino", "Cantidad", "N° Guía", "Facturado"],
      filteredDisp.map((e) => [
        e.date,
        productNameMap[e.productId] ?? e.productId,
        varNameMap[e.variableId] ?? e.variableId,
        e.destination ?? "",
        String(e.quantity),
        e.guideNumber ?? "",
        e.invoiced ? "Sí" : "No",
      ])
    );
  }, [filteredDisp, project, projectId, productNameMap, varNameMap]);

  // ── KPIs ──
  const projectKpis = useMemo(() => {
    const totalProd = filteredProd.reduce((sum, e) => sum + e.quantity, 0);
    const totalDisp = filteredDisp.reduce((sum, e) => sum + e.quantity, 0);

    const varM2Map = new Map<string, number>();
    for (const v of effectiveVars) if (v.m2) varM2Map.set(v.id, v.m2);
    let m2Prod = 0;
    for (const e of filteredProd) m2Prod += e.quantity * (varM2Map.get(e.variableId) ?? 0);
    let m2Disp = 0;
    for (const e of filteredDisp) m2Disp += e.quantity * (varM2Map.get(e.variableId) ?? 0);

    const productPriceMap = new Map<string, number>();
    for (const p of effectiveProducts) if (p.price) productPriceMap.set(p.id, p.price);
    const varPriceMap = new Map<string, number>();
    for (const v of effectiveVars) if (v.price) varPriceMap.set(v.id, v.price);
    function getPrice(entry: { variableId: string; productId: string }) {
      return varPriceMap.get(entry.variableId) ?? productPriceMap.get(entry.productId) ?? 0;
    }

    const invoicedDisp = filteredDisp.filter((e) => e.invoiced);
    let totalInvoicedValue = 0;
    for (const e of invoicedDisp) totalInvoicedValue += e.quantity * getPrice(e);

    const varCostMap = new Map<string, number>();
    for (const v of effectiveVars) if (v.price) varCostMap.set(v.id, v.price);
    let fabCost = 0;
    for (const e of filteredProd) fabCost += e.quantity * (varCostMap.get(e.variableId) ?? 0);

    return {
      totalProducido: totalProd,
      totalDespachado: totalDisp,
      stock: totalProd - totalDisp,
      m2Prod: Math.round(m2Prod * 10) / 10,
      m2Disp: Math.round(m2Disp * 10) / 10,
      totalInvoicedValue,
      fabCost,
    };
  }, [filteredProd, filteredDisp, effectiveVars, effectiveProducts]);

  // ── Casas fabricadas ──
  const casasFabricadas = useMemo(() => {
    const prodByVar = new Map<string, number>();
    for (const e of filteredProd)
      prodByVar.set(e.variableId, (prodByVar.get(e.variableId) ?? 0) + e.quantity);

    return effectiveProducts.map((product) => {
      const pVars = effectiveVars.filter(
        (v) =>
          v.id.startsWith(`${product.id}-var-`) ||
          ("productId" in v && (v as { productId: string }).productId === product.id)
      );
      const varsForProduct =
        pVars.length > 0
          ? pVars
          : effectiveVars.filter((v) =>
              filteredProd.some((e) => e.productId === product.id && e.variableId === v.id)
            );

      if (varsForProduct.length === 0)
        return {
          productName: product.name,
          objective: product.quantity,
          fabricadas: 0,
          porcentaje: 0,
        };

      let minCasas = Number.POSITIVE_INFINITY;
      for (const v of varsForProduct) {
        const produced = prodByVar.get(v.id) ?? 0;
        const casas = v.requiredPerUnit > 0 ? Math.floor(produced / v.requiredPerUnit) : 0;
        minCasas = Math.min(minCasas, casas);
      }
      if (minCasas === Number.POSITIVE_INFINITY) minCasas = 0;

      const pct = product.quantity > 0 ? Math.round((minCasas / product.quantity) * 100) : 0;
      return {
        productName: product.name,
        objective: product.quantity,
        fabricadas: minCasas,
        porcentaje: pct,
      };
    });
  }, [filteredProd, effectiveProducts, effectiveVars]);

  const totalCasasFab = casasFabricadas.reduce((s, r) => s + r.fabricadas, 0);
  const totalCasasObj = casasFabricadas.reduce((s, r) => s + r.objective, 0);

  // ── Products DataTable columns ──
  const productColumns = useMemo<ColumnDef<Product, unknown>[]>(
    () => [
      { accessorKey: "name", header: "Nombre" },
      {
        accessorKey: "code",
        header: "Código",
        cell: ({ row }) => <span className="text-gray-600">{row.original.code}</span>,
      },
      { accessorKey: "quantity", header: "Cantidad" },
      {
        accessorKey: "status",
        header: "Estado",
        cell: ({ row }) => {
          const pStatus = PRODUCT_STATUS[row.original.status];
          return <Badge variant={pStatus.variant}>{pStatus.label}</Badge>;
        },
      },
      {
        id: "actions",
        header: () => <span className="text-right block">Acciones</span>,
        cell: ({ row }) => {
          const product = row.original;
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
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer text-red-600 focus:text-red-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTarget(product);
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

  async function handleDeleteProduct() {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    await deleteProduct(projectId, deleteTarget.id);
    setDeleteSubmitting(false);
    setDeleteTarget(null);
  }

  if (projectLoading && !project) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={`kpi-skeleton-${i}`}
              className="rounded-xl border border-gray-200 p-4 space-y-2"
            >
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

      <div className="flex items-center gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 cursor-pointer"
          onClick={() => setEditProjectOpen(true)}
          aria-label="Editar proyecto"
        >
          <IconPencil className="size-4 text-gray-500" />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-6 text-sm">
        <span className="font-semibold text-gray-500">
          Código: <span className="text-gray-900">{project.code}</span>
        </span>
        {project.client && (
          <span className="font-semibold text-gray-500">
            Cliente: <span className="text-gray-900">{project.client}</span>
          </span>
        )}
        {project.totalHouses > 0 && (
          <span className="font-semibold text-gray-500">
            Casas: <span className="text-gray-900">{project.totalHouses}</span>
          </span>
        )}
        {(project as Project).purchaseOrderQty ? (
          <span className="font-semibold text-gray-500">
            Cantidad OC: <span className="text-gray-900">{(project as Project).purchaseOrderQty}</span>
          </span>
        ) : null}
        {(project as Project).purchaseOrderPrice ? (
          <span className="font-semibold text-gray-500">
            Precio OC: <span className="text-gray-900">{formatCLP((project as Project).purchaseOrderPrice ?? 0)}</span>
          </span>
        ) : null}
      </div>

      <Separator className="bg-gray-200" />

      {/* Products section — DataTable */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Tipologías edificación</h2>
          <Button onClick={handleCreate} className="cursor-pointer">
            + Crear tipología
          </Button>
        </div>

        {productsLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={`product-skeleton-${i}`} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={productColumns}
            data={effectiveProducts}
            showPeriodFilter={false}
            showSearch={false}
            onRowClick={(product) => handleEdit(product)}
            emptyIcon={<IconBox className="size-8 text-gray-400" />}
            emptyTitle="Sin tipologías"
            emptyDescription="Agrega tipologías de edificación para definir sus componentes y requisitos"
            emptyAction={
              <Button onClick={handleCreate} className="cursor-pointer">
                Crear tipología
              </Button>
            }
          />
        )}

        <Separator className="bg-gray-200 mt-10" />

        {/* Period filter + CSV export + KPI Cards */}
        <div className="flex items-center justify-between mt-4 mb-3">
          <h2 className="text-lg font-semibold">Estadísticas</h2>
          <div className="flex items-center gap-2">
            {filteredProd.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportProduction}
                className="cursor-pointer"
              >
                <IconDownload className="size-4 mr-1.5" />
                CSV Producción
              </Button>
            )}
            {filteredDisp.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportDispatch}
                className="cursor-pointer"
              >
                <IconDownload className="size-4 mr-1.5" />
                CSV Despachos
              </Button>
            )}
            <PeriodFilter period={period} onPeriodChange={setPeriod} />
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard label="Componentes fabricados" value={projectKpis.totalProducido} />
          <KpiCard label="Componentes despachados" value={projectKpis.totalDespachado} />
          <KpiCard label="Stock" value={projectKpis.stock} />
          <KpiCard label="Tipologías" value={effectiveProducts.length} />
          {projectKpis.m2Prod > 0 && <KpiCard label="m² producidos" value={projectKpis.m2Prod} />}
          {projectKpis.m2Disp > 0 && <KpiCard label="m² despachados" value={projectKpis.m2Disp} />}
          <KpiCard label="Costo fabricación" value={formatCLP(projectKpis.fabCost)} />
          <KpiCard label="Facturado" value={formatCLP(projectKpis.totalInvoicedValue)} />
          {totalCasasObj > 0 && (
            <KpiCard label="Casas fabricadas" value={`${totalCasasFab} / ${totalCasasObj}`} />
          )}
        </div>

        {/* Production vs Dispatch Chart */}
        {(filteredProd.length > 0 || filteredDisp.length > 0) && (
          <div className="mt-6">
            <p className="text-sm font-semibold text-gray-500 mb-2">Producción vs Despacho</p>
            <ProductionDispatchChart prodEntries={filteredProd} dispEntries={filteredDisp} />
          </div>
        )}

        {/* Casas fabricadas */}
        {casasFabricadas.length > 0 &&
          casasFabricadas.some((r) => r.fabricadas > 0 || r.objective > 0) && (
            <div className="mt-6">
              <Separator className="bg-gray-200 mb-4" />
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-gray-500">
                  Casas fabricadas
                  <span className="ml-2 text-gray-900">
                    {totalCasasFab} / {totalCasasObj}
                  </span>
                </p>
              </div>

              <div className="mb-4">
                <ResponsiveContainer
                  width="100%"
                  height={Math.max(100, casasFabricadas.length * 48)}
                >
                  <BarChart data={casasFabricadas} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 10, fill: "#999" }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="productName"
                      tick={{ fontSize: 11, fill: "#666" }}
                      tickLine={false}
                      axisLine={false}
                      width={140}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        return (
                          <div className="bg-white border border-gray-100 rounded-lg shadow-lg px-3 py-2">
                            <p className="text-xs font-semibold text-gray-700 mb-1">{label}</p>
                            {payload.map((entry) => (
                              <div
                                key={entry.name}
                                className="flex items-center gap-2 text-xs font-semibold"
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: entry.color }}
                                />
                                <span className="text-gray-500">{entry.name}</span>
                                <span className="text-gray-900 ml-auto">{entry.value}</span>
                              </div>
                            ))}
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="fabricadas" fill="#333" radius={[0, 4, 4, 0]} name="Fabricadas" />
                    <Bar dataKey="objetivo" fill="#e5e7eb" radius={[0, 4, 4, 0]} name="Objetivo" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <Table>
                <TableHeader>
                  <TableRow className="bg-gris rounded-xl">
                    <TableHead>Tipología</TableHead>
                    <TableHead className="text-right">Fabricadas</TableHead>
                    <TableHead className="text-right">Objetivo</TableHead>
                    <TableHead className="text-right">%</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {casasFabricadas.map((row) => (
                    <TableRow key={row.productName} className="bg-white hover:bg-gray-100/50">
                      <TableCell className="font-semibold">{row.productName}</TableCell>
                      <TableCell className="font-semibold text-right">{row.fabricadas}</TableCell>
                      <TableCell className="font-semibold text-right text-gray-500">
                        {row.objective}
                      </TableCell>
                      <TableCell className="font-semibold text-right">
                        <span
                          className={
                            row.porcentaje >= 100
                              ? "text-green-700"
                              : row.porcentaje >= 50
                                ? "text-amber-600"
                                : "text-gray-600"
                          }
                        >
                          {row.porcentaje}%
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
      </div>

      <ProductoDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        product={editingProduct}
        projectId={projectId}
      />

      <ProyectoDrawer
        open={editProjectOpen}
        onOpenChange={setEditProjectOpen}
        project={project as Project}
      />

      {/* Delete Product Confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-[24rem]">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Eliminar tipología</DialogTitle>
            <DialogDescription className="text-sm text-gray-500">
              ¿Eliminar <span className="font-semibold text-gray-900">{deleteTarget?.name}</span>? Se borrarán todos sus componentes. Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} className="cursor-pointer">
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDeleteProduct} disabled={deleteSubmitting} className="cursor-pointer">
              {deleteSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
