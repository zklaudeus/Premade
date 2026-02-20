"use client";

import { formatCLP } from "@/lib/format";
import {
  aggregateProductionByWeek,
  calculateCompletionPercentage,
  calculateEquivalentHouses,
  calculateProductionValue,
  calculateStock,
  cumulativeProduction,
} from "@/lib/kpi-calculations";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useProductStore } from "@/stores/product-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useVariableStore } from "@/stores/variable-store";
import type { Variable } from "@premade/types";
import { Card, CardContent } from "@premade/ui/components/card";
import { Progress } from "@premade/ui/components/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import { Skeleton } from "@premade/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { IconChartBar } from "@tabler/icons-react";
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

export default function KPIsPage() {
  const { projects, fetchProjects } = useProjectStore();
  const { products, fetchProducts } = useProductStore();
  const { fetchAllVariablesForProject } = useVariableStore();
  const { entries: productionEntries, fetchEntries: fetchProduction } = useProductionStore();
  const { entries: dispatchEntries, fetchEntries: fetchDispatch } = useDispatchStore();

  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [allVariables, setAllVariables] = useState<Variable[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  // When project changes, load all related data
  useEffect(() => {
    if (!selectedProjectId) return;

    async function loadProjectData() {
      setLoadingData(true);
      await fetchProducts(selectedProjectId);
      await fetchProduction({ projectId: selectedProjectId });
      await fetchDispatch({ projectId: selectedProjectId });
      setLoadingData(false);
    }

    loadProjectData();
  }, [selectedProjectId, fetchProducts, fetchProduction, fetchDispatch]);

  // Load variables for all products
  useEffect(() => {
    if (!selectedProjectId || products.length === 0) {
      setAllVariables([]);
      return;
    }

    async function loadAllVariables() {
      const productIds = products.map((p) => p.id);
      const vars = await fetchAllVariablesForProject(selectedProjectId, productIds);
      setAllVariables(vars);
    }

    loadAllVariables();
  }, [selectedProjectId, products, fetchAllVariablesForProject]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId),
    [projects, selectedProjectId]
  );

  const totalHouses = selectedProject?.totalHouses ?? 0;

  const equivalentHouses = useMemo(
    () => calculateEquivalentHouses(productionEntries, allVariables, totalHouses),
    [productionEntries, allVariables, totalHouses]
  );

  const completionPct = useMemo(
    () => calculateCompletionPercentage(productionEntries, allVariables, totalHouses),
    [productionEntries, allVariables, totalHouses]
  );

  const productionValue = useMemo(
    () => calculateProductionValue(productionEntries, allVariables),
    [productionEntries, allVariables]
  );

  const stockData = useMemo(
    () => calculateStock(productionEntries, dispatchEntries, allVariables, totalHouses),
    [productionEntries, dispatchEntries, allVariables, totalHouses]
  );

  const weeklyData = useMemo(
    () => aggregateProductionByWeek(productionEntries),
    [productionEntries]
  );

  const cumulativeData = useMemo(
    () => cumulativeProduction(productionEntries),
    [productionEntries]
  );

  // Week production total
  const weekProductionTotal = useMemo(() => {
    if (weeklyData.length === 0) return 0;
    return weeklyData[weeklyData.length - 1]?.quantity ?? 0;
  }, [weeklyData]);

  if (!selectedProjectId) {
    return (
      <div>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">KPIs</h1>
        </div>

        <div className="mb-6">
          <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
            <SelectTrigger variant="gris" className="w-[18rem]">
              <SelectValue placeholder="Seleccionar proyecto" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="rounded-full bg-gris p-4 mb-4">
            <IconChartBar className="size-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold mb-1">Selecciona un proyecto</h3>
          <p className="text-sm text-gray-500 max-w-[20rem]">
            Elige un proyecto para ver sus indicadores de producción
          </p>
        </div>
      </div>
    );
  }

  if (loadingData) {
    return (
      <div>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">KPIs</h1>
        </div>
        <div className="mb-6">
          <Skeleton className="h-10 w-[18rem]" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={`sk-${i}`}>
              <CardContent className="pt-4 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={`sr-${i}`} className="h-12 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">KPIs</h1>
      </div>

      {/* Project selector */}
      <div className="mb-6">
        <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
          <SelectTrigger variant="gris" className="w-[18rem]">
            <SelectValue placeholder="Seleccionar proyecto" />
          </SelectTrigger>
          <SelectContent>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Casas equivalentes</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-2xl font-semibold">{equivalentHouses.produced}</span>
              <span className="text-sm text-gray-400 font-semibold">
                / {equivalentHouses.total}
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">% Completado</p>
            <div className="mt-1">
              <span className="text-2xl font-semibold">{completionPct}%</span>
              <Progress value={completionPct} className="h-2 mt-2" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Valor producido</p>
            <span className="text-2xl font-semibold">{formatCLP(productionValue)}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold">Producción semana</p>
            <span className="text-2xl font-semibold">{weekProductionTotal}</span>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Bar Chart — Production per week */}
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold mb-4">Producción por semana</p>
            {weeklyData.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={weeklyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="week" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    labelFormatter={(label) => `Semana: ${label}`}
                    formatter={(value: number) => [value, "Cantidad"]}
                  />
                  <Bar dataKey="quantity" fill="#1f2937" radius={[4, 4, 0, 0]} name="Cantidad" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-gray-400 text-center py-8">Sin datos</p>
            )}
          </CardContent>
        </Card>

        {/* Line Chart — Cumulative production */}
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-500 font-semibold mb-4">Producción acumulada</p>
            {cumulativeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={cumulativeData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12 }}
                    tickFormatter={(val) => {
                      try {
                        return formatDate(parseISO(val), "dd/MM");
                      } catch {
                        return val;
                      }
                    }}
                  />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    labelFormatter={(label) => {
                      try {
                        return formatDate(parseISO(label as string), "dd/MM/yyyy");
                      } catch {
                        return label;
                      }
                    }}
                    formatter={(value: number) => [value, "Acumulado"]}
                  />
                  <Line
                    type="monotone"
                    dataKey="cumulative"
                    stroke="#1f2937"
                    strokeWidth={2}
                    dot={false}
                    name="Acumulado"
                  />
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
        <h2 className="text-xl font-semibold mb-4">Stock por variable</h2>
        {stockData.length === 0 ? (
          <p className="text-sm text-gray-500">Sin variables registradas</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-gris rounded-xl">
                <TableHead>Variable</TableHead>
                <TableHead>Producido</TableHead>
                <TableHead>Despachado</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Requerido</TableHead>
                <TableHead>% Avance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stockData.map((row) => (
                <TableRow
                  key={row.variableId}
                  className="bg-white hover:bg-gray-100/50 transition-colors"
                >
                  <TableCell className="font-semibold">{row.variableName}</TableCell>
                  <TableCell className="font-semibold text-gray-600">{row.produced}</TableCell>
                  <TableCell className="font-semibold text-gray-600">{row.dispatched}</TableCell>
                  <TableCell className="font-semibold">
                    <span className={row.stock < 0 ? "text-red-600" : ""}>{row.stock}</span>
                  </TableCell>
                  <TableCell className="font-semibold text-gray-600">{row.required}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Progress value={row.percentage} className="h-2 w-20" />
                      <span className="text-xs font-semibold text-gray-500">{row.percentage}%</span>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Progress by product */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Progreso por producto</h2>
        {products.length === 0 ? (
          <p className="text-sm text-gray-500">Sin productos registrados</p>
        ) : (
          <div className="space-y-3">
            {products.map((product) => {
              const productVars = allVariables.filter((v) =>
                stockData.some(
                  (s) =>
                    s.variableId === v.id &&
                    productionEntries.some(
                      (e) => e.productId === product.id && e.variableId === v.id
                    )
                )
              );

              // Simple progress: average of variable percentages
              const relatedStock = stockData.filter((s) =>
                productVars.some((v) => v.id === s.variableId)
              );
              const avgPct =
                relatedStock.length > 0
                  ? Math.round(
                      relatedStock.reduce((sum, s) => sum + s.percentage, 0) / relatedStock.length
                    )
                  : 0;

              return (
                <div key={product.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-gray-600">{product.name}</span>
                    <span className="font-semibold text-gray-500">{avgPct}%</span>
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
