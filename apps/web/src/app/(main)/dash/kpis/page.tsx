"use client";

import { ChartTooltip } from "@/components/ChartTooltip";
import { DataTable } from "@/components/DataTable";
import { KpiCard } from "@/components/KpiCard";
import { PageSkeleton } from "@/components/PageSkeleton";
import { formatCLP } from "@/lib/format";
import {
  aggregateProductionByWeek,
  calculateCompletionPercentage,
  calculateEquivalentHouses,
  calculateProductionValue,
  calculateStock,
  cumulativeProduction,
} from "@/lib/kpi-calculations";
import { callFunction } from "@/lib/firebase/functions";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useMockData } from "@/stores/mock-store";
import { useProductStore } from "@/stores/product-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import type { Product, Variable } from "@premade/types";
import { Card, CardContent } from "@premade/ui/components/card";
import { Progress } from "@premade/ui/components/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import { IconChartBar } from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { format as formatDate, parseISO } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface StockRow {
  variableId: string;
  variableName: string;
  produced: number;
  dispatched: number;
  stock: number;
  required: number;
  percentage: number;
}

export default function KPIsPage() {
  const { projects, fetchProjects } = useProjectStore();
  const { products, fetchProducts } = useProductStore();
  const { fetchAllVariablesForProject } = useVariableStore();
  const { entries: productionEntries, fetchEntries: fetchProduction } = useProductionStore();
  const { entries: dispatchEntries, fetchEntries: fetchDispatch } = useDispatchStore();
  const { hasMock, mockData } = useMockData();

  const [selectedProjectId, setSelectedProjectId] = useState("all");
  const [allVariables, setAllVariables] = useState<Variable[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const isAllProjects = selectedProjectId === "all";

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  useEffect(() => {
    async function loadProjectData() {
      setLoadingData(true);
      if (isAllProjects) {
        await Promise.all([fetchProduction(), fetchDispatch()]);
      } else {
        await Promise.all([fetchProducts(selectedProjectId), fetchProduction({ projectId: selectedProjectId }), fetchDispatch({ projectId: selectedProjectId })]);
      }
      setLoadingData(false);
    }
    loadProjectData();
  }, [selectedProjectId, isAllProjects, fetchProducts, fetchProduction, fetchDispatch]);

  useEffect(() => {
    if (isAllProjects) {
      if (projects.length === 0) { setAllVariables([]); return; }
      async function loadAllVars() {
        try {
          const productResults = await Promise.all(
            projects.map((project) =>
              callFunction<Product[]>("getProductsByProjectFn", { projectId: project.id }).then((r) => ({ projectId: project.id, products: r.data ?? [] })),
            ),
          );
          const varRequests: Array<{ projectId: string; productId: string }> = [];
          for (const { projectId, products: prods } of productResults) {
            for (const product of prods) varRequests.push({ projectId, productId: product.id });
          }
          const varResults = await Promise.all(
            varRequests.map((req) => callFunction<Variable[]>("getVariablesByProductFn", req).then((r) => r.data ?? [])),
          );
          setAllVariables(varResults.flat());
        } catch { setAllVariables([]); }
      }
      loadAllVars();
      return;
    }
    if (products.length === 0) { setAllVariables([]); return; }
    async function loadVars() {
      const vars = await fetchAllVariablesForProject(selectedProjectId, products.map((p) => p.id));
      setAllVariables(vars);
    }
    loadVars();
  }, [selectedProjectId, isAllProjects, projects, products, fetchAllVariablesForProject]);

  // Effective data (merge mock)
  const effectiveProjects = useMemo(() => (hasMock && mockData ? [...projects, ...mockData.projects] : projects), [projects, hasMock, mockData]);
  const effectiveProducts = useMemo(() => {
    if (!hasMock || !mockData) return products;
    const mockProds: Product[] = [];
    for (const [, prods] of mockData.productsByProject) mockProds.push(...prods);
    return [...products, ...mockProds];
  }, [products, hasMock, mockData]);
  const effectiveVariables = useMemo(() => (hasMock && mockData ? [...allVariables, ...mockData.allVariables] : allVariables), [allVariables, hasMock, mockData]);
  const effectiveProdEntries = useMemo(() => (hasMock && mockData ? [...productionEntries, ...mockData.prodEntries] : productionEntries), [productionEntries, hasMock, mockData]);
  const effectiveDispEntries = useMemo(() => (hasMock && mockData ? [...dispatchEntries, ...mockData.dispEntries] : dispatchEntries), [dispatchEntries, hasMock, mockData]);

  const selectedProject = useMemo(() => projects.find((p) => p.id === selectedProjectId), [projects, selectedProjectId]);
  const totalHouses = isAllProjects ? effectiveProjects.reduce((s, p) => s + (p.totalHouses ?? 0), 0) : selectedProject?.totalHouses ?? 0;

  const equivalentHouses = useMemo(() => calculateEquivalentHouses(effectiveProdEntries, effectiveVariables, totalHouses), [effectiveProdEntries, effectiveVariables, totalHouses]);
  const completionPct = useMemo(() => calculateCompletionPercentage(effectiveProdEntries, effectiveVariables, totalHouses), [effectiveProdEntries, effectiveVariables, totalHouses]);
  const productionValue = useMemo(() => calculateProductionValue(effectiveProdEntries, effectiveVariables), [effectiveProdEntries, effectiveVariables]);
  const stockData = useMemo(() => calculateStock(effectiveProdEntries, effectiveDispEntries, effectiveVariables, totalHouses), [effectiveProdEntries, effectiveDispEntries, effectiveVariables, totalHouses]);
  const weeklyData = useMemo(() => aggregateProductionByWeek(effectiveProdEntries), [effectiveProdEntries]);
  const cumulativeData = useMemo(() => cumulativeProduction(effectiveProdEntries), [effectiveProdEntries]);
  const weekProductionTotal = useMemo(() => weeklyData.length > 0 ? weeklyData[weeklyData.length - 1]?.quantity ?? 0 : 0, [weeklyData]);

  const dailyRate = useMemo(() => {
    if (effectiveProdEntries.length === 0) return 0;
    const uniqueDays = new Set(effectiveProdEntries.map((e) => e.date));
    const total = effectiveProdEntries.reduce((s, e) => s + e.quantity, 0);
    return uniqueDays.size > 0 ? Math.round(total / uniqueDays.size) : 0;
  }, [effectiveProdEntries]);

  const deliveryRate = useMemo(() => {
    const totalProd = effectiveProdEntries.reduce((s, e) => s + e.quantity, 0);
    const totalDisp = effectiveDispEntries.reduce((s, e) => s + e.quantity, 0);
    return totalProd === 0 ? 0 : Math.round((totalDisp / totalProd) * 100);
  }, [effectiveProdEntries, effectiveDispEntries]);

  const stockColumns = useMemo<ColumnDef<StockRow, unknown>[]>(
    () => [
      { accessorKey: "variableName", header: "Variable" },
      { accessorKey: "produced", header: "Producido", cell: ({ row }) => <span className="text-gray-600">{row.original.produced}</span> },
      { accessorKey: "dispatched", header: "Despachado", cell: ({ row }) => <span className="text-gray-600">{row.original.dispatched}</span> },
      { accessorKey: "stock", header: "Stock", cell: ({ row }) => <span className={row.original.stock < 0 ? "text-red-600" : ""}>{row.original.stock}</span> },
      { accessorKey: "required", header: "Requerido", cell: ({ row }) => <span className="text-gray-600">{row.original.required}</span> },
      {
        accessorKey: "percentage",
        header: "% Avance",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Progress value={row.original.percentage} className="h-2 w-20" />
            <span className="text-xs font-medium text-gray-500">{row.original.percentage}%</span>
          </div>
        ),
      },
    ],
    [],
  );

  if (!selectedProjectId) return null;
  if (loadingData) return <PageSkeleton showTitle kpiCount={6} tableRows={5} />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-medium tracking-tight">KPIs</h1>
      </div>

      <div className="mb-6">
        <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
          <SelectTrigger variant="gris" className="w-[18rem]">
            <SelectValue placeholder="Seleccionar proyecto" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los proyectos</SelectItem>
            {effectiveProjects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <KpiCard label="Casas equivalentes" value={equivalentHouses.produced} subtitle={`/ ${equivalentHouses.total}`} />
        <KpiCard label="% Completado" value={`${completionPct}%`} />
        <KpiCard label="Valor producido" value={formatCLP(productionValue)} />
        <KpiCard label="Producción semana" value={weekProductionTotal} />
        <KpiCard label="Tasa diaria promedio" value={dailyRate} subtitle="uds/día" />
        <KpiCard label="Tasa despacho" value={`${deliveryRate}%`} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-medium mb-4">Producción por semana</p>
            {weeklyData.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={weeklyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="week" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="quantity" fill="#1f2937" radius={[4, 4, 0, 0]} name="Cantidad" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-gray-400 text-center py-8">Sin datos</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-medium mb-4">Producción acumulada</p>
            {cumulativeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={cumulativeData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} tickFormatter={(val) => { try { return formatDate(parseISO(val), "dd/MM"); } catch { return val; } }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip content={<ChartTooltip />} labelFormatter={(label) => { try { return formatDate(parseISO(label as string), "dd/MM/yyyy"); } catch { return String(label); } }} />
                  <Line type="monotone" dataKey="cumulative" stroke="#1f2937" strokeWidth={2} dot={false} name="Acumulado" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-gray-400 text-center py-8">Sin datos</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Stock Table */}
      <div className="mb-8">
        <h2 className="text-xl font-medium mb-4">Stock por variable</h2>
        <DataTable
          columns={stockColumns}
          data={stockData}
          showPeriodFilter={false}
          showSearch={false}
          csvExport={{
            filename: `stock-${isAllProjects ? "global" : selectedProject?.code ?? "proyecto"}`,
            headers: ["Variable", "Producido", "Despachado", "Stock", "Requerido", "% Avance"],
            rowMapper: (row) => { const r = row as StockRow; return [r.variableName, String(r.produced), String(r.dispatched), String(r.stock), String(r.required), `${r.percentage}%`]; },
          }}
          emptyIcon={<IconChartBar className="size-8 text-gray-400" />}
          emptyTitle="Sin variables registradas"
          emptyDescription="Agrega tipologías y componentes al proyecto para ver stock"
        />
      </div>

      {/* Progress by product */}
      <div>
        <h2 className="text-xl font-medium mb-4">Progreso por tipología</h2>
        {effectiveProducts.length === 0 ? (
          <p className="text-sm text-gray-500">Sin tipologías registradas</p>
        ) : (
          <div className="space-y-3">
            {effectiveProducts.map((product) => {
              const productVars = effectiveVariables.filter((v) =>
                stockData.some((s) => s.variableId === v.id && effectiveProdEntries.some((e) => e.productId === product.id && e.variableId === v.id)),
              );
              const relatedStock = stockData.filter((s) => productVars.some((v) => v.id === s.variableId));
              const avgPct = relatedStock.length > 0 ? Math.round(relatedStock.reduce((sum, s) => sum + s.percentage, 0) / relatedStock.length) : 0;
              return (
                <div key={product.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-gray-600">{product.name}</span>
                    <span className="font-medium text-gray-500">{avgPct}%</span>
                  </div>
                  <Progress value={avgPct} className="h-2" />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
