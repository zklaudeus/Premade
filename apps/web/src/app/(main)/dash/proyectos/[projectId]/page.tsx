"use client";

import { DeleteConfirmDialog } from "@/components/DeleteConfirmDialog";
import type { FilterDef } from "@/components/FilterDropdown";
import { FilterDropdown, FilterTags } from "@/components/FilterDropdown";
import { KpiCard } from "@/components/KpiCard";
import {
  type AnalyticsPeriod,
  PeriodFilter,
  filterByPeriod,
  getDateRange,
} from "@/components/PeriodFilter";
import { callFunction } from "@/lib/firebase/functions";
import { formatCLP } from "@/lib/format";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useMockData } from "@/stores/mock-store";
import { useProductStore } from "@/stores/product-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import type { Product, Project, Variable } from "@premade/types";
import { Button } from "@premade/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { Label } from "@premade/ui/components/label";
import { Separator } from "@premade/ui/components/separator";
import { Skeleton } from "@premade/ui/components/skeleton";
import { Switch } from "@premade/ui/components/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { TooltipProvider } from "@premade/ui/components/tooltip";
import { IconArrowLeft, IconBox, IconChevronDown, IconDots, IconPencil } from "@tabler/icons-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ProyectoDrawer } from "../_components/ProyectoDrawer";
import { ProductoDrawer } from "./_components/ProductoDrawer";

function getPreviousPeriodEntries<T extends { date: string }>(
  entries: T[],
  period: AnalyticsPeriod
): T[] {
  if (period === "all") return [];
  const { start, end } = getDateRange(period);
  if (!start) return [];
  const durationMs = end.getTime() - start.getTime();
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs);
  const prevStartStr = prevStart.toISOString().slice(0, 10);
  const prevEndStr = prevEnd.toISOString().slice(0, 10);
  return entries.filter((e) => e.date >= prevStartStr && e.date <= prevEndStr);
}

function calcChange(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 1 : null;
  return (current - previous) / previous;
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
    createProduct,
    updateProduct,
    deleteProduct,
  } = useProductStore();
  const { entries: prodEntries, fetchEntries: fetchProdEntries } = useProductionStore();
  const { entries: dispEntries, fetchEntries: fetchDispEntries } = useDispatchStore();
  const { createVariable } = useVariableStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");
  const [variablesByProduct, setVariablesByProduct] = useState<Map<string, Variable[]>>(new Map());
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set());
  const [statsProductFilter, setStatsProductFilter] = useState("all");
  const [statsVariableFilter, setStatsVariableFilter] = useState("all");
  const [showComparison, setShowComparison] = useState(false);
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
      for (const p of mockData.productsByProject.get(projectId) ?? [])
        map.set(
          p.id,
          mockData.allVariables.filter((v) => v.productId === p.id)
        );
      return map;
    }
    return variablesByProduct;
  }, [isMockProject, projectId, mockData, variablesByProduct]);

  const effectiveProdEntries = useMemo(
    () =>
      isMockProject
        ? (mockData?.prodEntries.filter((e) => e.projectId === projectId) ?? [])
        : prodEntries,
    [isMockProject, projectId, prodEntries, mockData]
  );
  const effectiveDispEntries = useMemo(
    () =>
      isMockProject
        ? (mockData?.dispEntries.filter((e) => e.projectId === projectId) ?? [])
        : dispEntries,
    [isMockProject, projectId, dispEntries, mockData]
  );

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
        const r = await callFunction<Variable[]>("getVariablesByProductFn", {
          projectId,
          productId: p.id,
        });
        return [p.id, r.data ?? []] as [string, Variable[]];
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

  function handleStatsProductChange(value: string) {
    setStatsProductFilter(value);
    setStatsVariableFilter("all");
  }

  const statsProductOptions = useMemo(
    () =>
      effectiveProducts
        .map((p) => ({ id: p.id, label: p.name }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [effectiveProducts]
  );
  const statsVariableOptions = useMemo(() => {
    const vars =
      statsProductFilter !== "all"
        ? (effectiveVarsByProduct.get(statsProductFilter) ?? [])
        : effectiveVars;
    return vars
      .map((v) => ({ id: v.id, label: v.name }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [statsProductFilter, effectiveVars, effectiveVarsByProduct]);

  const statsProd = useMemo(
    () =>
      filteredProd.filter((e) => {
        if (statsProductFilter !== "all" && e.productId !== statsProductFilter) return false;
        if (statsVariableFilter !== "all" && e.variableId !== statsVariableFilter) return false;
        return true;
      }),
    [filteredProd, statsProductFilter, statsVariableFilter]
  );
  const statsDisp = useMemo(
    () =>
      filteredDisp.filter((e) => {
        if (statsProductFilter !== "all" && e.productId !== statsProductFilter) return false;
        if (statsVariableFilter !== "all" && e.variableId !== statsVariableFilter) return false;
        return true;
      }),
    [filteredDisp, statsProductFilter, statsVariableFilter]
  );

  // ── KPIs ──
  const projectKpis = useMemo(() => {
    const totalProd = statsProd.reduce((s, e) => s + e.quantity, 0);
    const totalDisp = statsDisp.reduce((s, e) => s + e.quantity, 0);
    const varPriceMap = new Map<string, number>();
    for (const v of effectiveVars) if (v.price) varPriceMap.set(v.id, v.price);
    const productPriceMap = new Map<string, number>();
    for (const p of effectiveProducts) if (p.price) productPriceMap.set(p.id, p.price);
    function getPrice(entry: { variableId: string; productId: string }) {
      return varPriceMap.get(entry.variableId) ?? productPriceMap.get(entry.productId) ?? 0;
    }
    let totalInvoicedValue = 0;
    for (const e of statsDisp.filter((e) => e.invoiced))
      totalInvoicedValue += e.quantity * getPrice(e);
    let fabCost = 0;
    for (const e of statsProd) fabCost += e.quantity * (varPriceMap.get(e.variableId) ?? 0);
    return {
      totalProducido: totalProd,
      totalDespachado: totalDisp,
      stock: totalProd - totalDisp,
      totalInvoicedValue,
      fabCost,
    };
  }, [statsProd, statsDisp, effectiveVars, effectiveProducts]);

  // ── Comparison ──
  const prevProd = useMemo(() => getPreviousPeriodEntries(statsProd, period), [statsProd, period]);
  const prevDisp = useMemo(() => getPreviousPeriodEntries(statsDisp, period), [statsDisp, period]);
  const prevTotalProd = prevProd.reduce((s, e) => s + e.quantity, 0);
  const prevTotalDisp = prevDisp.reduce((s, e) => s + e.quantity, 0);
  const changeProd = calcChange(projectKpis.totalProducido, prevTotalProd);
  const changeDisp = calcChange(projectKpis.totalDespachado, prevTotalDisp);
  const changeStock = calcChange(projectKpis.stock, prevTotalProd - prevTotalDisp);

  const filteredProducts = useMemo(
    () =>
      statsProductFilter === "all"
        ? effectiveProducts
        : effectiveProducts.filter((p) => p.id === statsProductFilter),
    [effectiveProducts, statsProductFilter]
  );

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
        minCasas = Math.min(
          minCasas,
          v.requiredPerUnit > 0 ? Math.floor(produced / v.requiredPerUnit) : 0
        );
      }
      if (minCasas === Number.POSITIVE_INFINITY) minCasas = 0;
      return {
        productName: product.name,
        objective: product.quantity,
        fabricadas: minCasas,
        porcentaje: product.quantity > 0 ? Math.round((minCasas / product.quantity) * 100) : 0,
      };
    });
  }, [statsProd, filteredProducts, effectiveVars, filteredProd]);

  const totalCasasFab = casasFabricadas.reduce((s, r) => s + r.fabricadas, 0);
  const totalCasasObj = casasFabricadas.reduce((s, r) => s + r.objective, 0);

  const prodByVariable = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of statsProd) m.set(e.variableId, (m.get(e.variableId) ?? 0) + e.quantity);
    return m;
  }, [statsProd]);

  function toggleExpand(id: string) {
    setExpandedProducts((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function handleCreate() {
    setEditingProduct(null);
    setDrawerOpen(true);
  }
  function handleEdit(p: Product) {
    setEditingProduct(p);
    setDrawerOpen(true);
  }
  async function handleToggleStatus(p: Product) {
    await updateProduct({
      projectId,
      productId: p.id,
      status: p.status === "active" ? "completed" : "active",
    });
  }
  async function handleDeleteProduct() {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    await deleteProduct(projectId, deleteTarget.id);
    setDeleteSubmitting(false);
    setDeleteTarget(null);
  }

  async function handleDuplicateProduct(product: Product) {
    const newId = await createProduct({
      projectId,
      name: `${product.name} (copia)`,
      code: `${product.code}-copia`,
      quantity: product.quantity,
      costPerM2: product.costPerM2,
    });
    if (newId) {
      for (const v of effectiveVarsByProduct.get(product.id) ?? []) {
        await createVariable({
          projectId,
          productId: newId,
          name: v.name,
          code: v.code,
          requiredPerUnit: v.requiredPerUnit,
          m2: v.m2,
          price: v.price,
          unit: v.unit,
          workTypeIds: v.workTypeIds ?? [],
        });
      }
      toast.success("Tipología duplicada");
      loadVariables();
    }
  }

  if (projectLoading && !project) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={`sk-${i}`} className="rounded-xl border border-gray-200 p-4 space-y-2">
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
        <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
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
            Tipologías: <span className="text-gray-900">{project.totalHouses}</span>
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

      {/* Products section */}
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
              <Skeleton key={`ps-${i}`} className="h-12 w-full" />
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
              <TableRow className="bg-gris rounded-t-2xl">
                <TableHead className="w-8" />
                <TableHead>Tipología</TableHead>
                <TableHead>Código</TableHead>
                <TableHead>Cantidad</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {effectiveProducts.map((product) => {
                const isExpanded = expandedProducts.has(product.id);
                const pVars = effectiveVarsByProduct.get(product.id) ?? [];
                return (
                  <Fragment key={product.id}>
                    <TableRow
                      className="bg-white hover:bg-gray-100/50 cursor-pointer transition-colors group"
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
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-7 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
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
                                handleEdit(product);
                              }}
                            >
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="cursor-pointer"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDuplicateProduct(product);
                              }}
                            >
                              Duplicar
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
                              Eliminar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                    {isExpanded && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={5} className="p-0 border-b border-gray-100">
                          {pVars.length === 0 ? (
                            <div className="px-14 py-4 text-xs text-gray-400 font-medium">
                              Sin componentes
                            </div>
                          ) : (
                            <div className="pl-14 pr-6 py-3 bg-gray-50/50">
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="text-[11px] font-medium text-gray-400 border-b border-gray-100">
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
                                        <td className="py-1.5 pr-4 font-medium text-gray-600">
                                          {v.name}
                                        </td>
                                        <td className="py-1.5 pr-4 font-medium text-gray-400">
                                          {v.code}
                                        </td>
                                        <td className="py-1.5 pr-4 font-medium text-right text-gray-500">
                                          {v.requiredPerUnit}
                                        </td>
                                        <td className="py-1.5 pr-4 font-medium text-right text-gray-600">
                                          {fabricated}
                                        </td>
                                        <td className="py-1.5 pr-4 font-medium text-right text-gray-400">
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

        {/* Statistics section */}
        <h2 className="text-lg font-medium mt-4 mb-3">Estadísticas</h2>
        <div className="flex items-center justify-between mb-3">
          <PeriodFilter period={period} onPeriodChange={setPeriod} />
          <div className="flex items-center gap-3">
            {period !== "all" && (
              <div className="flex items-center gap-2">
                <Switch
                  id="compare-stats"
                  checked={showComparison}
                  onCheckedChange={setShowComparison}
                />
                <Label
                  htmlFor="compare-stats"
                  className="text-[10px] font-medium text-gray-500 cursor-pointer"
                >
                  Comparar
                </Label>
              </div>
            )}
            <FilterDropdown
              filters={
                [
                  {
                    key: "product",
                    value: statsProductFilter,
                    onChange: handleStatsProductChange,
                    placeholder: "Tipología",
                    allLabel: "Todas las tipologías",
                    options: statsProductOptions,
                  },
                  {
                    key: "variable",
                    value: statsVariableFilter,
                    onChange: setStatsVariableFilter,
                    placeholder: "Componente",
                    allLabel: "Todos los componentes",
                    options: statsVariableOptions,
                  },
                ] satisfies FilterDef[]
              }
            />
          </div>
        </div>

        <FilterTags
          filters={
            [
              {
                key: "product",
                value: statsProductFilter,
                onChange: handleStatsProductChange,
                placeholder: "Tipología",
                allLabel: "Todas las tipologías",
                options: statsProductOptions,
              },
              {
                key: "variable",
                value: statsVariableFilter,
                onChange: setStatsVariableFilter,
                placeholder: "Componente",
                allLabel: "Todos los componentes",
                options: statsVariableOptions,
              },
            ] satisfies FilterDef[]
          }
        />

        <TooltipProvider delayDuration={200}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-1">
            <KpiCard
              label="Fabricados"
              value={projectKpis.totalProducido}
              tooltip="Total de componentes producidos en el periodo"
              change={changeProd}
              showChange={showComparison}
            />
            <KpiCard
              label="Despachados"
              value={projectKpis.totalDespachado}
              tooltip="Total de componentes despachados en el periodo"
              change={changeDisp}
              showChange={showComparison}
            />
            <KpiCard
              label="Stock"
              value={projectKpis.stock}
              tooltip="Fabricados − Despachados"
              change={changeStock}
              showChange={showComparison}
            />
            {statsProductFilter === "all" && statsVariableFilter === "all" && (
              <KpiCard
                label="Tipologías"
                value={effectiveProducts.length}
                tooltip="Cantidad de tipologías en este proyecto"
              />
            )}
            {statsVariableFilter === "all" && totalCasasObj > 0 && (
              <KpiCard
                label="Avance tipologías"
                value={`${totalCasasFab} / ${totalCasasObj}`}
                tooltip="Tipologías equivalentes fabricadas vs objetivo total"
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
                const pct =
                  objective > 0 ? Math.round((projectKpis.totalProducido / objective) * 100) : 0;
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
                      tooltip={`${projectKpis.totalProducido} fabricados de ${objective} requeridos`}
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

      <DeleteConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Eliminar tipología"
        description={`¿Eliminar ${deleteTarget?.name}? Se borrarán todos sus componentes. Esta acción no se puede deshacer.`}
        onConfirm={handleDeleteProduct}
        isSubmitting={deleteSubmitting}
      />
    </div>
  );
}
