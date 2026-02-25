"use client";

import { formatCLP } from "@/lib/format";
import type { Product, ProductionEntry, Project, Variable } from "@premade/types";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@premade/ui/components/drawer";
import { Progress } from "@premade/ui/components/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@premade/ui/components/select";
import { Separator } from "@premade/ui/components/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@premade/ui/components/table";
import { useMemo, useState } from "react";

// ─── Types ──────────────────────────────────────────────────

export type AnalyticsView = "projects" | "products" | "production";

export interface VariableWithContext extends Variable {
  projectId: string;
  productId: string;
}

interface AnalyticsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  view: AnalyticsView;
  projects: Project[];
  allProducts: Map<string, Product[]>;
  allVariables: VariableWithContext[];
  prodEntries: ProductionEntry[];
  projectMap: Map<string, string>;
}

// ─── Main Drawer ────────────────────────────────────────────

const VIEW_META: Record<AnalyticsView, { title: string; desc: string }> = {
  projects: { title: "Análisis por proyecto", desc: "Producción y progreso por proyecto" },
  products: { title: "Análisis por tipología", desc: "Costos de fabricación y avance" },
  production: { title: "Producción por fecha", desc: "Historial de producción diaria" },
};

export function AnalyticsDrawer({
  open,
  onOpenChange,
  view,
  projects,
  allProducts,
  allVariables,
  prodEntries,
  projectMap,
}: AnalyticsDrawerProps) {
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const { title, desc } = VIEW_META[view];

  return (
    <Drawer direction="right" open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-full w-full max-w-[32rem] ml-auto">
        <DrawerHeader>
          <DrawerTitle className="text-lg font-semibold">{title}</DrawerTitle>
          <DrawerDescription className="text-sm text-gray-500">{desc}</DrawerDescription>
        </DrawerHeader>
        <div className="px-4 pb-6 overflow-y-auto hide-scrollbar flex-1 space-y-4">
          {view === "projects" && (
            <ProjectsView
              projects={projects}
              allProducts={allProducts}
              allVariables={allVariables}
              prodEntries={prodEntries}
            />
          )}
          {view === "products" && (
            <ProductsView
              projects={projects}
              allProducts={allProducts}
              allVariables={allVariables}
              prodEntries={prodEntries}
              projectMap={projectMap}
              projectFilter={projectFilter}
              setProjectFilter={setProjectFilter}
            />
          )}
          {view === "production" && (
            <ProductionView
              projects={projects}
              prodEntries={prodEntries}
              projectMap={projectMap}
              projectFilter={projectFilter}
              setProjectFilter={setProjectFilter}
            />
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

// ─── Projects View ──────────────────────────────────────────

function ProjectsView({
  projects,
  allProducts,
  allVariables,
  prodEntries,
}: {
  projects: Project[];
  allProducts: Map<string, Product[]>;
  allVariables: VariableWithContext[];
  prodEntries: ProductionEntry[];
}) {
  const projectStats = useMemo(() => {
    return projects.map((project) => {
      const products = allProducts.get(project.id) ?? [];
      const projectVars = allVariables.filter((v) => v.projectId === project.id);
      const projectProd = prodEntries.filter((e) => e.projectId === project.id);
      const totalProduced = projectProd.reduce((s, e) => s + e.quantity, 0);

      // Fabrication cost per project = costPerM2 * Σ(m2 * requiredPerUnit) * product.quantity
      let totalCost = 0;
      for (const product of products) {
        const pVars = projectVars.filter((v) => v.productId === product.id);
        const m2PerUnit = pVars.reduce((s, v) => s + (v.m2 ?? 0) * v.requiredPerUnit, 0);
        totalCost += (product.costPerM2 ?? 0) * m2PerUnit * product.quantity;
      }

      // Production by date for sparkline idea — just daily totals
      const byDate = new Map<string, number>();
      for (const e of projectProd) {
        byDate.set(e.date, (byDate.get(e.date) ?? 0) + e.quantity);
      }
      const dates = Array.from(byDate.entries()).sort(([a], [b]) => a.localeCompare(b));

      return {
        ...project,
        productCount: products.length,
        totalProduced,
        totalCost,
        dates,
      };
    });
  }, [projects, allProducts, allVariables, prodEntries]);

  return (
    <div className="space-y-3">
      {projectStats.map((p) => (
        <div key={p.id} className="rounded-xl border border-gray-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{p.name}</span>
            <span className="text-xs font-semibold text-gray-500">{p.code}</span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <p className="text-xs text-gray-500 font-semibold">Tipologías</p>
              <p className="text-lg font-semibold">{p.productCount}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 font-semibold">Producido</p>
              <p className="text-lg font-semibold">{p.totalProduced}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 font-semibold">Costo fabr.</p>
              <p className="text-lg font-semibold">{formatCLP(p.totalCost)}</p>
            </div>
          </div>
          {/* Date breakdown */}
          {p.dates.length > 0 && (
            <div>
              <p className="text-xs text-gray-500 font-semibold mb-1">Producción por fecha</p>
              <div className="space-y-1 max-h-32 overflow-y-auto hide-scrollbar">
                {p.dates.slice(-10).map(([date, qty]) => (
                  <div key={date} className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-gray-600">{date}</span>
                    <span className="font-semibold">{qty}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
      {projectStats.length === 0 && (
        <p className="text-sm text-gray-400 text-center py-8">No hay proyectos</p>
      )}
    </div>
  );
}

// ─── Products View ──────────────────────────────────────────

function ProductsView({
  projects,
  allProducts,
  allVariables,
  prodEntries,
  projectMap,
  projectFilter,
  setProjectFilter,
}: {
  projects: Project[];
  allProducts: Map<string, Product[]>;
  allVariables: VariableWithContext[];
  prodEntries: ProductionEntry[];
  projectMap: Map<string, string>;
  projectFilter: string;
  setProjectFilter: (v: string) => void;
}) {
  const productStats = useMemo(() => {
    const filteredProjects =
      projectFilter === "all" ? projects : projects.filter((p) => p.id === projectFilter);

    const stats: Array<{
      id: string;
      name: string;
      code: string;
      projectName: string;
      quantity: number;
      costPerUnit: number;
      totalCost: number;
      produced: number;
      casasEquiv: number;
      progress: number;
    }> = [];

    for (const project of filteredProjects) {
      const products = allProducts.get(project.id) ?? [];
      for (const product of products) {
        const pVars = allVariables.filter(
          (v) => v.productId === product.id && v.projectId === project.id
        );
        const m2PerUnit = pVars.reduce((s, v) => s + (v.m2 ?? 0) * v.requiredPerUnit, 0);
        const costPerUnit = (product.costPerM2 ?? 0) * m2PerUnit;
        const pProd = prodEntries.filter(
          (e) => e.productId === product.id && e.projectId === project.id
        );
        const totalProduced = pProd.reduce((s, e) => s + e.quantity, 0);

        // Casas equivalentes
        let casasEquiv = product.quantity > 0 ? Number.POSITIVE_INFINITY : 0;
        for (const v of pVars) {
          const varProd = pProd
            .filter((e) => e.variableId === v.id)
            .reduce((s, e) => s + e.quantity, 0);
          const eq = v.requiredPerUnit > 0 ? varProd / v.requiredPerUnit : Number.POSITIVE_INFINITY;
          casasEquiv = Math.min(casasEquiv, eq);
        }
        if (!Number.isFinite(casasEquiv)) casasEquiv = 0;
        casasEquiv = Math.floor(casasEquiv);

        const progress =
          product.quantity > 0
            ? Math.min(100, Math.round((casasEquiv / product.quantity) * 100))
            : 0;

        stats.push({
          id: product.id,
          name: product.name,
          code: product.code,
          projectName: projectMap.get(project.id) ?? "—",
          quantity: product.quantity,
          costPerUnit,
          totalCost: costPerUnit * product.quantity,
          produced: totalProduced,
          casasEquiv,
          progress,
        });
      }
    }
    return stats;
  }, [projects, allProducts, allVariables, prodEntries, projectFilter, projectMap]);

  return (
    <div className="space-y-4">
      {/* Project filter */}
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-gray-600">Filtrar por proyecto</p>
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger variant="gris">
            <SelectValue placeholder="Todos los proyectos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los proyectos</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Product cards */}
      {productStats.map((p) => (
        <div key={p.id} className="rounded-xl border border-gray-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-sm font-semibold">{p.name}</span>
              <span className="text-xs font-semibold text-gray-400 ml-2">{p.code}</span>
            </div>
            <span className="text-xs font-semibold text-gray-500">{p.projectName}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-gray-500 font-semibold">Objetivo</p>
              <p className="text-lg font-semibold">{p.quantity}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 font-semibold">Casas equiv.</p>
              <p className="text-lg font-semibold">
                {p.casasEquiv}
                <span className="text-xs text-gray-400 font-semibold ml-1">/ {p.quantity}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 font-semibold">Costo / unidad</p>
              <p className="text-lg font-semibold">{formatCLP(p.costPerUnit)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 font-semibold">Costo total</p>
              <p className="text-lg font-semibold">{formatCLP(p.totalCost)}</p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-gray-600">Progreso</span>
              <span className="font-semibold text-gray-500">{p.progress}%</span>
            </div>
            <Progress value={p.progress} className="h-2" />
          </div>
        </div>
      ))}
      {productStats.length === 0 && (
        <p className="text-sm text-gray-400 text-center py-8">No hay tipologías</p>
      )}
    </div>
  );
}

// ─── Production View ────────────────────────────────────────

function ProductionView({
  projects,
  prodEntries,
  projectMap,
  projectFilter,
  setProjectFilter,
}: {
  projects: Project[];
  prodEntries: ProductionEntry[];
  projectMap: Map<string, string>;
  projectFilter: string;
  setProjectFilter: (v: string) => void;
}) {
  const filtered = useMemo(() => {
    const entries =
      projectFilter === "all"
        ? prodEntries
        : prodEntries.filter((e) => e.projectId === projectFilter);

    // Group by date
    const byDate = new Map<string, { total: number; byProject: Map<string, number> }>();
    for (const e of entries) {
      if (!byDate.has(e.date)) {
        byDate.set(e.date, { total: 0, byProject: new Map() });
      }
      const day = byDate.get(e.date)!;
      day.total += e.quantity;
      day.byProject.set(e.projectId, (day.byProject.get(e.projectId) ?? 0) + e.quantity);
    }

    return Array.from(byDate.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, data]) => ({
        date,
        total: data.total,
        projects: Array.from(data.byProject.entries()).map(([pid, qty]) => ({
          name: projectMap.get(pid) ?? "—",
          quantity: qty,
        })),
      }));
  }, [prodEntries, projectFilter, projectMap]);

  const totalQty = filtered.reduce((s, d) => s + d.total, 0);
  const avgDaily = filtered.length > 0 ? Math.round(totalQty / filtered.length) : 0;

  return (
    <div className="space-y-4">
      {/* Project filter */}
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-gray-600">Filtrar por proyecto</p>
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger variant="gris">
            <SelectValue placeholder="Todos los proyectos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los proyectos</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-gris p-3">
          <p className="text-xs text-gray-500 font-semibold">Total</p>
          <p className="text-lg font-semibold">{totalQty}</p>
        </div>
        <div className="rounded-xl bg-gris p-3">
          <p className="text-xs text-gray-500 font-semibold">Días</p>
          <p className="text-lg font-semibold">{filtered.length}</p>
        </div>
        <div className="rounded-xl bg-gris p-3">
          <p className="text-xs text-gray-500 font-semibold">Promedio diario</p>
          <p className="text-lg font-semibold">{avgDaily}</p>
        </div>
      </div>

      <Separator className="bg-gray-200" />

      {/* Date table */}
      <Table>
        <TableHeader>
          <TableRow className="bg-gris rounded-xl">
            <TableHead>Fecha</TableHead>
            <TableHead>Cantidad</TableHead>
            <TableHead>Proyectos</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.map((row) => (
            <TableRow key={row.date} className="bg-white hover:bg-gray-100/50">
              <TableCell className="font-semibold">{row.date}</TableCell>
              <TableCell className="font-semibold">{row.total}</TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {row.projects.map((p) => (
                    <span key={p.name} className="text-xs font-semibold text-gray-500">
                      {p.name}: {p.quantity}
                    </span>
                  ))}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {filtered.length === 0 && (
        <p className="text-sm text-gray-400 text-center py-8">No hay registros</p>
      )}
    </div>
  );
}
