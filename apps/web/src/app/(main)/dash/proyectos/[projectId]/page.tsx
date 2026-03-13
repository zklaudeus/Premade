"use client";

import { type AnalyticsPeriod, PeriodFilter, filterByPeriod } from "@/components/PeriodFilter";
import { exportToCsv } from "@/lib/csv-export";
import { callFunction } from "@/lib/firebase/functions";
import { formatCLP } from "@/lib/format";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useMockData } from "@/stores/mock-store";
import { useProductStore } from "@/stores/product-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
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
import {
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  Tooltip as UiTooltip,
} from "@premade/ui/components/tooltip";
import {
  IconArrowLeft,
  IconBox,
  IconChevronDown,
  IconDots,
  IconDownload,
  IconPencil,
} from "@tabler/icons-react";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ProductionDispatchChart } from "../../_components/ActivityCharts";
import { ProyectoDrawer } from "../_components/ProyectoDrawer";
import { ProductoDrawer } from "./_components/ProductoDrawer";

const PRODUCT_STATUS = {
  active: { label: "Activo", variant: "default" as const },
  completed: { label: "Completado", variant: "secondary" as const },
};

function KpiCard({
  label,
  value,
  tooltip,
}: { label: string; value: number | string; tooltip?: string }) {
  const card = (
    <div className="rounded-xl border border-gray-200 p-4">
      <p className="text-sm text-gray-500 font-medium">{label}</p>
      <p className="text-2xl font-medium mt-1">{value}</p>
    </div>
  );
  if (!tooltip) return card;
  return (
    <UiTooltip>
      <TooltipTrigger asChild>{card}</TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-[16rem] text-xs">
        {tooltip}
      </TooltipContent>
    </UiTooltip>
  );
}

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.projectId as string;

  const { projects, loading: projectLoading, fetchProjects } = useProjectStore();
  const {
    products,
    loading: productsLoading,
    fetchProducts,
    updateProduct,
    deleteProduct,
  } = useProductStore();
  const { entries: prodEntries, fetchEntries: fetchProdEntries } = useProductionStore();
  const { entries: dispEntries, fetchEntries: fetchDispEntries } = useDispatchStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");
  const [variablesByProduct, setVariablesByProduct] = useState<Map<string, Variable[]>>(new Map());
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set());
  const [statsProductFilter, setStatsProductFilter] = useState<string>("all");
  const [statsVariableFilter, setStatsVariableFilter] = useState<string>("all");
  const { mockData } = useMockData();

  const isMockProject = projectId.startsWith("proj-");

  const project = isMockProject
    ? mockData?.projects.find((p) => p.id === projectId)
    : projects.find((p) => p.id === projectId);

  const effectiveProducts = useMemo(() => {
    if (isMockProject) return mockData?.productsByProject.get(projectId) ?? [];
    return products;
  }, [isMockProject, projectId, products, mockData]);

  const allVariables = useMemo(() => {
    const vars: Variable[] = [];
    for (const v of variablesByProduct.values()) vars.push(...v);
    return vars;
  }, [variablesByProduct]);

  const effectiveVars = useMemo(() => {
    if (isMockProject) return mockData?.allVariables.filter((v) => v.projectId === projectId) ?? [];
    return allVariables;
  }, [isMockProject, projectId, allVariables, mockData]);

  const effectiveVarsByProduct = useMemo(() => {
    if (isMockProject && mockData) {
      const map = new Map<string, Variable[]>();
      const prods = mockData.productsByProject.get(projectId) ?? [];
      for (const p of prods) {
        map.set(
          p.id,
          mockData.allVariables.filter((v) => v.productId === p.id)
        );
      }
      return map;
    }
    return variablesByProduct;
  }, [isMockProject, projectId, mockData, variablesByProduct]);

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

  const loadVariables = useCallback(async () => {
    if (!projectId || isMockProject || products.length === 0) return;
    const entries = await Promise.all(
      products.map(async (p) => {
        const result = await callFunction<Variable[]>("getVariablesByProductFn", {
          projectId,
          productId: p.id,
        });
        return [p.id, result.data ?? []] as [string, Variable[]];
      })
    );
    setVariablesByProduct(new Map(entries));
  }, [projectId, isMockProject, products]);

  useEffect(() => {
    loadVariables();
  }, [loadVariables]);

  const filteredProd = useMemo(
    () => filterByPeriod(effectiveProdEntries, period),
    [effectiveProdEntries, period]
  );
  const filteredDisp = useMemo(
    () => filterByPeriod(effectiveDispEntries, period),
    [effectiveDispEntries, period]
  );

  // ── Stats filters: cascading tipología → componente ──
  function handleStatsProductChange(value: string) {
    setStatsProductFilter(value);
    setStatsVariableFilter("all");
  }

  const statsProductOptions = useMemo(() => {
    return effectiveProducts
      .map((p) => ({ id: p.id, label: p.name }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [effectiveProducts]);

  const statsVariableOptions = useMemo(() => {
    if (statsProductFilter !== "all") {
      const vars = effectiveVarsByProduct.get(statsProductFilter) ?? [];
      return vars
        .map((v) => ({ id: v.id, label: v.name }))
        .sort((a, b) => a.label.localeCompare(b.label));
    }
    return effectiveVars
      .map((v) => ({ id: v.id, label: v.name }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [statsProductFilter, effectiveVars, effectiveVarsByProduct]);

  const statsProd = useMemo(() => {
    return filteredProd.filter((e) => {
      if (statsProductFilter !== "all" && e.productId !== statsProductFilter) return false;
      if (statsVariableFilter !== "all" && e.variableId !== statsVariableFilter) return false;
      return true;
    });
  }, [filteredProd, statsProductFilter, statsVariableFilter]);

  const statsDisp = useMemo(() => {
    return filteredDisp.filter((e) => {
      if (statsProductFilter !== "all" && e.productId !== statsProductFilter) return false;
      if (statsVariableFilter !== "all" && e.variableId !== statsVariableFilter) return false;
      return true;
    });
  }, [filteredDisp, statsProductFilter, statsVariableFilter]);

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
      statsProd.map((e) => [
        e.date,
        productNameMap[e.productId] ?? e.productId,
        varNameMap[e.variableId] ?? e.variableId,
        e.crewId ?? "",
        String(e.quantity),
        e.notes ?? "",
      ])
    );
  }, [statsProd, project, projectId, productNameMap, varNameMap]);

  const handleExportDispatch = useCallback(() => {
    exportToCsv(
      `despachos-${project?.code ?? projectId}`,
      ["Fecha", "Producto", "Variable", "Destino", "Cantidad", "N° Guía", "Facturado"],
      statsDisp.map((e) => [
        e.date,
        productNameMap[e.productId] ?? e.productId,
        varNameMap[e.variableId] ?? e.variableId,
        e.destination ?? "",
        String(e.quantity),
        e.guideNumber ?? "",
        e.invoiced ? "Sí" : "No",
      ])
    );
  }, [statsDisp, project, projectId, productNameMap, varNameMap]);

  // ── KPIs ──
  const projectKpis = useMemo(() => {
    const totalProd = statsProd.reduce((sum, e) => sum + e.quantity, 0);
    const totalDisp = statsDisp.reduce((sum, e) => sum + e.quantity, 0);

    const varM2Map = new Map<string, number>();
    for (const v of effectiveVars) if (v.m2) varM2Map.set(v.id, v.m2);
    let m2Prod = 0;
    for (const e of statsProd) m2Prod += e.quantity * (varM2Map.get(e.variableId) ?? 0);
    let m2Disp = 0;
    for (const e of statsDisp) m2Disp += e.quantity * (varM2Map.get(e.variableId) ?? 0);

    const productPriceMap = new Map<string, number>();
    for (const p of effectiveProducts) if (p.price) productPriceMap.set(p.id, p.price);
    const varPriceMap = new Map<string, number>();
    for (const v of effectiveVars) if (v.price) varPriceMap.set(v.id, v.price);
    function getPrice(entry: { variableId: string; productId: string }) {
      return varPriceMap.get(entry.variableId) ?? productPriceMap.get(entry.productId) ?? 0;
    }

    const invoicedDisp = statsDisp.filter((e) => e.invoiced);
    let totalInvoicedValue = 0;
    for (const e of invoicedDisp) totalInvoicedValue += e.quantity * getPrice(e);

    const varCostMap = new Map<string, number>();
    for (const v of effectiveVars) if (v.price) varCostMap.set(v.id, v.price);
    let fabCost = 0;
    for (const e of statsProd) fabCost += e.quantity * (varCostMap.get(e.variableId) ?? 0);

    return {
      totalProducido: totalProd,
      totalDespachado: totalDisp,
      stock: totalProd - totalDisp,
      m2Prod: Math.round(m2Prod * 10) / 10,
      m2Disp: Math.round(m2Disp * 10) / 10,
      totalInvoicedValue,
      fabCost,
    };
  }, [statsProd, statsDisp, effectiveVars, effectiveProducts]);

  const filteredProducts = useMemo(() => {
    if (statsProductFilter === "all") return effectiveProducts;
    return effectiveProducts.filter((p) => p.id === statsProductFilter);
  }, [effectiveProducts, statsProductFilter]);

  const casasFabricadas = useMemo(() => {
    const prodByVar = new Map<string, number>();
    for (const e of statsProd)
      prodByVar.set(e.variableId, (prodByVar.get(e.variableId) ?? 0) + e.quantity);

    return filteredProducts.map((product) => {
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
  }, [statsProd, filteredProducts, effectiveVars, filteredProd]);

  const totalCasasFab = casasFabricadas.reduce((s, r) => s + r.fabricadas, 0);
  const totalCasasObj = casasFabricadas.reduce((s, r) => s + r.objective, 0);

  // ── Production per variable (for accordion) ──
  const prodByVariable = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of statsProd) map.set(e.variableId, (map.get(e.variableId) ?? 0) + e.quantity);
    return map;
  }, [statsProd]);

  function toggleExpand(productId: string) {
    setExpandedProducts((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  }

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
        <h3 className="text-lg font-medium mb-1">Proyecto no encontrado</h3>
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
          className="flex items-center gap-1 font-medium hover:text-gray-900 transition-colors cursor-pointer"
        >
          <IconArrowLeft className="size-4" />
          Inicio
        </Link>
        <span>/</span>
        <span className="font-medium text-gray-900">{project.name}</span>
      </div>

      <div className="flex items-center gap-3">
        <h1 className="text-3xl font-medium tracking-tight">{project.name}</h1>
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
        <span className="font-medium text-gray-500">
          Código: <span className="text-gray-900">{project.code}</span>
        </span>
        {project.client && (
          <span className="font-medium text-gray-500">
            Cliente: <span className="text-gray-900">{project.client}</span>
          </span>
        )}
        {project.totalHouses > 0 && (
          <span className="font-medium text-gray-500">
            Casas: <span className="text-gray-900">{project.totalHouses}</span>
          </span>
        )}
        {(project as Project).purchaseOrderQty ? (
          <span className="font-medium text-gray-500">
            Cantidad OC:{" "}
            <span className="text-gray-900">{(project as Project).purchaseOrderQty}</span>
          </span>
        ) : null}
        {(project as Project).purchaseOrderPrice ? (
          <span className="font-medium text-gray-500">
            Precio OC:{" "}
            <span className="text-gray-900">
              {formatCLP((project as Project).purchaseOrderPrice ?? 0)}
            </span>
          </span>
        ) : null}
      </div>

      <Separator className="bg-gray-200" />

      {/* Products section — DataTable */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Tipologías edificación</h2>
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
        ) : effectiveProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-full bg-gris p-4 mb-4">
              <IconBox className="size-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium mb-1">Sin tipologías</h3>
            <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">
              Agrega tipologías de edificación para definir sus componentes y requisitos
            </p>
            <Button onClick={handleCreate} className="cursor-pointer">
              Crear tipología
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-gris rounded-xl">
                <TableHead className="w-8" />
                <TableHead>Tipología</TableHead>
                <TableHead>Código</TableHead>
                <TableHead>Cantidad</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {effectiveProducts.map((product) => {
                const isExpanded = expandedProducts.has(product.id);
                const pVars = effectiveVarsByProduct.get(product.id) ?? [];
                const pStatus = PRODUCT_STATUS[product.status];
                return (
                  <Fragment key={product.id}>
                    <TableRow
                      className="bg-white hover:bg-gray-100/50 cursor-pointer transition-colors"
                      onClick={() => toggleExpand(product.id)}
                    >
                      <TableCell className="w-8 px-2">
                        <IconChevronDown
                          className={`size-4 text-gray-400 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                        />
                      </TableCell>
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell className="font-medium text-gray-600">{product.code}</TableCell>
                      <TableCell className="font-medium">{product.quantity}</TableCell>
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
                      </TableCell>
                    </TableRow>
                    {isExpanded && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={6} className="p-0 border-b border-gray-100">
                          {pVars.length === 0 ? (
                            <div className="px-10 py-4 text-sm text-gray-400 font-medium">
                              Sin componentes
                            </div>
                          ) : (
                            <div className="px-10 py-3">
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="text-xs font-medium text-gray-500 border-b border-gray-100">
                                    <th className="text-left pb-2 pr-4">Componente</th>
                                    <th className="text-left pb-2 pr-4">Código</th>
                                    <th className="text-right pb-2 pr-4">Req/unidad</th>
                                    <th className="text-right pb-2 pr-4">Fabricados</th>
                                    <th className="text-right pb-2 pr-4">Total requerido</th>
                                    <th className="text-right pb-2">%</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {pVars.map((v) => {
                                    const fabricated = prodByVariable.get(v.id) ?? 0;
                                    const required = v.requiredPerUnit * product.quantity;
                                    const pct =
                                      required > 0
                                        ? Math.min(100, Math.round((fabricated / required) * 100))
                                        : 0;
                                    return (
                                      <tr key={v.id} className="border-t border-gray-50">
                                        <td className="py-1.5 pr-4 font-medium">{v.name}</td>
                                        <td className="py-1.5 pr-4 font-medium text-gray-500">
                                          {v.code}
                                        </td>
                                        <td className="py-1.5 pr-4 font-medium text-right">
                                          {v.requiredPerUnit}
                                        </td>
                                        <td className="py-1.5 pr-4 font-medium text-right">
                                          {fabricated}
                                        </td>
                                        <td className="py-1.5 pr-4 font-medium text-right text-gray-500">
                                          {required}
                                        </td>
                                        <td className="py-1.5 font-medium text-right">
                                          <span
                                            className={
                                              pct >= 100
                                                ? "text-green-700"
                                                : pct >= 50
                                                  ? "text-amber-600"
                                                  : "text-gray-600"
                                            }
                                          >
                                            {pct}%
                                          </span>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        )}

        <Separator className="bg-gray-200 mt-10" />

        {/* Period filter + CSV export + KPI Cards */}
        <div className="flex items-center justify-between mt-4 mb-3">
          <h2 className="text-lg font-medium">Estadísticas</h2>
          <div className="flex items-center gap-2">
            {statsProd.length > 0 && (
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
            {statsDisp.length > 0 && (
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

        {/* Stats filters */}
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <Select value={statsProductFilter} onValueChange={handleStatsProductChange}>
            <SelectTrigger variant="gris" className="w-[14rem]">
              <SelectValue placeholder="Tipología" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las tipologías</SelectItem>
              {statsProductOptions.map((opt) => (
                <SelectItem key={opt.id} value={opt.id}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statsVariableFilter} onValueChange={setStatsVariableFilter}>
            <SelectTrigger variant="gris" className="w-[14rem]">
              <SelectValue placeholder="Componente" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los componentes</SelectItem>
              {statsVariableOptions.map((opt) => (
                <SelectItem key={opt.id} value={opt.id}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <TooltipProvider delayDuration={200}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KpiCard
              label="Fabricados"
              value={projectKpis.totalProducido}
              tooltip="Total de componentes producidos en el periodo"
            />
            <KpiCard
              label="Despachados"
              value={projectKpis.totalDespachado}
              tooltip="Total de componentes despachados en el periodo"
            />
            <KpiCard label="Stock" value={projectKpis.stock} tooltip="Fabricados − Despachados" />
            {statsProductFilter === "all" && statsVariableFilter === "all" && (
              <KpiCard
                label="Tipologías"
                value={effectiveProducts.length}
                tooltip="Cantidad de tipologías en este proyecto"
              />
            )}
            {projectKpis.m2Prod > 0 && (
              <KpiCard
                label="m² producidos"
                value={projectKpis.m2Prod}
                tooltip="Metros cuadrados totales producidos"
              />
            )}
            {projectKpis.m2Disp > 0 && (
              <KpiCard
                label="m² despachados"
                value={projectKpis.m2Disp}
                tooltip="Metros cuadrados totales despachados"
              />
            )}
            {statsVariableFilter === "all" && totalCasasObj > 0 && (
              <KpiCard
                label="Avance casas"
                value={`${totalCasasFab} / ${totalCasasObj}`}
                tooltip="Casas equivalentes fabricadas vs objetivo total"
              />
            )}
            {statsVariableFilter === "all" && totalCasasObj > 0 && (
              <KpiCard
                label="% Completitud"
                value={`${Math.round((totalCasasFab / totalCasasObj) * 100)}%`}
                tooltip="Porcentaje de avance global del proyecto"
              />
            )}
            {statsVariableFilter !== "all" &&
              (() => {
                const selectedVar = effectiveVars.find((v) => v.id === statsVariableFilter);
                if (!selectedVar) return null;
                const parentProduct =
                  effectiveProducts.find((p) => p.id === statsProductFilter) ??
                  effectiveProducts.find((p) =>
                    effectiveVarsByProduct.get(p.id)?.some((v) => v.id === statsVariableFilter)
                  );
                const objective = parentProduct
                  ? selectedVar.requiredPerUnit * parentProduct.quantity
                  : 0;
                const fabricated = projectKpis.totalProducido;
                const pct = objective > 0 ? Math.round((fabricated / objective) * 100) : 0;
                return (
                  <>
                    <KpiCard
                      label="Objetivo"
                      value={objective}
                      tooltip={`${selectedVar.requiredPerUnit} requeridos/unidad × ${parentProduct?.quantity ?? 0} unidades`}
                    />
                    <KpiCard
                      label="% Avance"
                      value={`${Math.min(pct, 100)}%`}
                      tooltip={`${fabricated} fabricados de ${objective} requeridos`}
                    />
                  </>
                );
              })()}
            <KpiCard
              label="Costo fabricación"
              value={formatCLP(projectKpis.fabCost)}
              tooltip="Costo total de componentes producidos"
            />
            <KpiCard
              label="Facturado"
              value={formatCLP(projectKpis.totalInvoicedValue)}
              tooltip="Valor total de despachos facturados"
            />
          </div>
        </TooltipProvider>

        {/* Production vs Dispatch Chart */}
        {(statsProd.length > 0 || statsDisp.length > 0) && (
          <div className="mt-6">
            <p className="text-sm font-medium text-gray-500 mb-2">Producción vs Despacho</p>
            <ProductionDispatchChart prodEntries={statsProd} dispEntries={statsDisp} />
          </div>
        )}

        {/* Casas fabricadas — solo cuando no se filtra por componente */}
        {statsVariableFilter === "all" &&
          casasFabricadas.length > 0 &&
          casasFabricadas.some((r) => r.fabricadas > 0 || r.objective > 0) && (
            <div className="mt-6">
              <Separator className="bg-gray-200 mb-4" />
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium text-gray-500">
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
                            <p className="text-xs font-medium text-gray-700 mb-1">{label}</p>
                            {payload.map((entry) => (
                              <div
                                key={entry.name}
                                className="flex items-center gap-2 text-xs font-medium"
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
                    <Bar dataKey="objective" fill="#e5e7eb" radius={[0, 4, 4, 0]} name="Objetivo" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
      </div>

      <ProductoDrawer
        open={drawerOpen}
        onOpenChange={(open) => {
          setDrawerOpen(open);
          if (!open) loadVariables();
        }}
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
            <DialogTitle className="text-lg font-medium">Eliminar tipología</DialogTitle>
            <DialogDescription className="text-sm text-gray-500">
              ¿Eliminar <span className="font-medium text-gray-900">{deleteTarget?.name}</span>?
              Se borrarán todos sus componentes. Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteProduct}
              disabled={deleteSubmitting}
              className="cursor-pointer"
            >
              {deleteSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
