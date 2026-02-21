"use client";

import { Calendar } from "@/components/Calendar";
import { EntryWizardDialog } from "@/components/EntryWizardDialog";
import { formatCLP } from "@/lib/format";
import { callFunction } from "@/lib/firebase/functions";
import { useCrewStore } from "@/stores/crew-store";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import { useWorkTypeStore } from "@/stores/work-type-store";
import type { Crew, Product, Variable, WorkType } from "@premade/types";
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
  DropdownMenuTrigger,
} from "@premade/ui/components/dropdown-menu";
import { Input } from "@premade/ui/components/input";
import { Label } from "@premade/ui/components/label";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@premade/ui/components/tabs";
import { IconDots, IconHome } from "@tabler/icons-react";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AnalyticsDrawer,
  type AnalyticsView,
  type VariableWithContext,
} from "./_components/AnalyticsDrawer";
import { CrewAnalytics } from "./_components/CrewAnalytics";

// ─── Cuadrilla Dialogs (inline) ─────────────────────────────

function CuadrillaDialog({
  open,
  onOpenChange,
  crew,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crew: Crew | null;
}) {
  const { createCrew, updateCrew } = useCrewStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState("");
  const isEditing = crew !== null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: open triggers form reset
  useEffect(() => {
    if (crew) {
      setName(crew.name);
    } else {
      setName("");
    }
  }, [crew, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    const success = isEditing
      ? await updateCrew({ id: crew.id, name })
      : await createCrew({ name });
    setIsSubmitting(false);
    if (success) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            {isEditing ? "Editar cuadrilla" : "Crear cuadrilla"}
          </DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            {isEditing ? "Modifica los datos de la cuadrilla" : "Agrega una nueva cuadrilla"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Nombre</Label>
              <Input variant="gris" placeholder="Ej: Cuadrilla A" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
          </div>
          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="cursor-pointer">Cancelar</Button>
            <Button type="submit" disabled={isSubmitting} className="cursor-pointer">
              {isSubmitting ? <><Loader2 className="size-4 animate-spin" /> Guardando...</> : isEditing ? "Guardar" : "Crear"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteCuadrillaDialog({
  open,
  onOpenChange,
  crew,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  crew: Crew | null;
}) {
  const { deleteCrew } = useCrewStore();
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    if (!crew) return;
    setIsDeleting(true);
    const success = await deleteCrew(crew.id);
    setIsDeleting(false);
    if (success) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Eliminar cuadrilla</DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            ¿Eliminar <span className="font-semibold text-gray-900">{crew?.name}</span>? No se puede deshacer.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="cursor-pointer">Cancelar</Button>
          <Button variant="destructive" onClick={handleDelete} disabled={isDeleting} className="cursor-pointer">
            {isDeleting ? <><Loader2 className="size-4 animate-spin" /> Eliminando...</> : "Eliminar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── WorkType Dialogs (inline) ──────────────────────────────

function WorkTypeDialog({
  open,
  onOpenChange,
  workType,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workType: WorkType | null;
}) {
  const { createWorkType, updateWorkType } = useWorkTypeStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState("");
  const isEditing = workType !== null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: open triggers form reset
  useEffect(() => {
    if (workType) {
      setName(workType.name);
    } else {
      setName("");
    }
  }, [workType, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    const success = isEditing
      ? await updateWorkType({ id: workType.id, name })
      : await createWorkType({ name });
    setIsSubmitting(false);
    if (success) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            {isEditing ? "Editar tipo de trabajo" : "Crear tipo de trabajo"}
          </DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            {isEditing ? "Modifica el nombre del tipo de trabajo" : "Agrega un nuevo tipo de trabajo (ej: Recubrimiento, Aislación)"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Nombre</Label>
              <Input variant="gris" placeholder="Ej: Recubrimiento" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
          </div>
          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="cursor-pointer">Cancelar</Button>
            <Button type="submit" disabled={isSubmitting} className="cursor-pointer">
              {isSubmitting ? <><Loader2 className="size-4 animate-spin" /> Guardando...</> : isEditing ? "Guardar" : "Crear"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteWorkTypeDialog({
  open,
  onOpenChange,
  workType,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workType: WorkType | null;
}) {
  const { deleteWorkType } = useWorkTypeStore();
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    if (!workType) return;
    setIsDeleting(true);
    const success = await deleteWorkType(workType.id);
    setIsDeleting(false);
    if (success) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Eliminar tipo de trabajo</DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            ¿Eliminar <span className="font-semibold text-gray-900">{workType?.name}</span>? No se puede deshacer.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="cursor-pointer">Cancelar</Button>
          <Button variant="destructive" onClick={handleDelete} disabled={isDeleting} className="cursor-pointer">
            {isDeleting ? <><Loader2 className="size-4 animate-spin" /> Eliminando...</> : "Eliminar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Create Project Dialog ──────────────────────────────────

function CreateProjectDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { createProject } = useProjectStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [client, setClient] = useState("");
  const [totalHouses, setTotalHouses] = useState("");
  const [startDate, setStartDate] = useState("");
  const [targetEndDate, setTargetEndDate] = useState("");

  useEffect(() => {
    if (!open) {
      setName("");
      setCode("");
      setClient("");
      setTotalHouses("");
      setStartDate("");
      setTargetEndDate("");
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    const houses = Number.parseInt(totalHouses, 10);
    if (Number.isNaN(houses) || houses <= 0) {
      setIsSubmitting(false);
      return;
    }
    const success = await createProject({ name, code, client, totalHouses: houses, startDate, targetEndDate });
    setIsSubmitting(false);
    if (success) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Crear proyecto</DialogTitle>
          <DialogDescription className="text-sm text-gray-500">Ingresa los datos del nuevo proyecto</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Nombre</Label>
              <Input variant="gris" placeholder="Ej: Casas Valparaíso" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Código</Label>
              <Input variant="gris" placeholder="Ej: CVP-01" value={code} onChange={(e) => setCode(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Cliente</Label>
              <Input variant="gris" placeholder="Ej: Constructora Norte" value={client} onChange={(e) => setClient(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Total de casas</Label>
              <Input variant="gris" type="number" min={1} placeholder="Ej: 50" value={totalHouses} onChange={(e) => setTotalHouses(e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">Fecha inicio</Label>
                <Input variant="gris" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">Fecha objetivo</Label>
                <Input variant="gris" type="date" value={targetEndDate} onChange={(e) => setTargetEndDate(e.target.value)} required />
              </div>
            </div>
          </div>
          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="cursor-pointer">Cancelar</Button>
            <Button type="submit" disabled={isSubmitting} className="cursor-pointer">
              {isSubmitting ? <><Loader2 className="size-4 animate-spin" /> Creando...</> : "Crear proyecto"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── KPI Card ───────────────────────────────────────────────

function KpiCard({
  label,
  value,
  subtitle,
  onClick,
}: {
  label: string;
  value: number | string;
  subtitle?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border border-gray-200 p-4 text-left transition-colors ${onClick ? "hover:bg-gray-50 cursor-pointer" : ""}`}
    >
      <p className="text-sm text-gray-500 font-semibold">{label}</p>
      <p className="text-2xl font-semibold mt-1">{value}</p>
      {subtitle && <p className="text-xs text-gray-400 font-semibold mt-0.5">{subtitle}</p>}
    </button>
  );
}

// ─── Main Page ──────────────────────────────────────────────

export default function DashPage() {
  const { projects, loading: projectsLoading, fetchProjects } = useProjectStore();
  const { crews, loading: crewsLoading, fetchCrews } = useCrewStore();
  const { workTypes, loading: workTypesLoading, fetchWorkTypes } = useWorkTypeStore();
  const { entries: prodEntries, fetchEntries: fetchProdEntries } = useProductionStore();
  const { entries: dispEntries, fetchEntries: fetchDispEntries } = useDispatchStore();

  // All products & variables (with context) across all projects
  const [allProducts, setAllProducts] = useState<Map<string, Product[]>>(new Map());
  const [allVariables, setAllVariables] = useState<VariableWithContext[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  // Variable workTypeIds lookup: variableId → workTypeIds[]
  const varWorkTypeMap = useMemo(
    () => new Map(allVariables.map((v) => [v.id, v.workTypeIds ?? []])),
    [allVariables],
  );

  // Analytics drawer
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [analyticsView, setAnalyticsView] = useState<AnalyticsView>("production");

  // Wizard dialog
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardDate, setWizardDate] = useState<Date>(new Date());

  // Create project
  const [createProjectOpen, setCreateProjectOpen] = useState(false);

  // Cuadrilla dialogs
  const [cuadrillaDialogOpen, setCuadrillaDialogOpen] = useState(false);
  const [editingCrew, setEditingCrew] = useState<Crew | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingCrew, setDeletingCrew] = useState<Crew | null>(null);

  // WorkType dialogs
  const [workTypeDialogOpen, setWorkTypeDialogOpen] = useState(false);
  const [editingWorkType, setEditingWorkType] = useState<WorkType | null>(null);
  const [deleteWtDialogOpen, setDeleteWtDialogOpen] = useState(false);
  const [deletingWorkType, setDeletingWorkType] = useState<WorkType | null>(null);

  useEffect(() => {
    fetchProjects();
    fetchCrews();
    fetchWorkTypes();
    fetchProdEntries();
    fetchDispEntries();
  }, [fetchProjects, fetchCrews, fetchWorkTypes, fetchProdEntries, fetchDispEntries]);

  // Load all products + variables for all projects (for KPI calculations)
  useEffect(() => {
    if (projects.length === 0) return;
    setDataLoading(true);
    async function loadAllData() {
      const prodMap = new Map<string, Product[]>();
      const vars: VariableWithContext[] = [];
      for (const project of projects) {
        const resp = await callFunction<Product[]>("getProductsByProjectFn", {
          projectId: project.id,
        });
        const products = resp.data ?? [];
        prodMap.set(project.id, products);
        for (const product of products) {
          const varResp = await callFunction<Variable[]>("getVariablesByProductFn", {
            projectId: project.id,
            productId: product.id,
          });
          for (const v of varResp.data ?? []) {
            vars.push({ ...v, projectId: project.id, productId: product.id });
          }
        }
      }
      setAllProducts(prodMap);
      setAllVariables(vars);
      setDataLoading(false);
    }
    loadAllData();
  }, [projects]);

  // Calendar activity dates
  const activityDates = useMemo(() => {
    const dates = new Set<string>();
    for (const e of prodEntries) dates.add(e.date);
    for (const e of dispEntries) dates.add(e.date);
    return dates;
  }, [prodEntries, dispEntries]);

  // Lookups for display names
  const crewMap = useMemo(() => new Map(crews.map((c) => [c.id, c.name])), [crews]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects]);
  const workTypeMap = useMemo(() => new Map(workTypes.map((w) => [w.id, w.name])), [workTypes]);
  const productMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const [, products] of allProducts) {
      for (const p of products) map.set(p.id, p.name);
    }
    return map;
  }, [allProducts]);

  // ─── KPI Computations ──────────────────────────────────────
  const flatProducts = useMemo(() => Array.from(allProducts.values()).flat(), [allProducts]);
  const activeProjects = projects.filter((p) => p.status === "active");
  const totalProd = prodEntries.reduce((sum, e) => sum + e.quantity, 0);
  const totalDisp = dispEntries.reduce((sum, e) => sum + e.quantity, 0);
  const totalObjective = flatProducts.reduce((s, p) => s + p.quantity, 0);

  // Fabrication cost = Σ(unitCost * requiredPerUnit) per product unit × product.quantity
  const totalFabCost = useMemo(() => {
    let total = 0;
    for (const [projectId, products] of allProducts) {
      for (const product of products) {
        const pVars = allVariables.filter((v) => v.productId === product.id && v.projectId === projectId);
        const costPerUnit = pVars.reduce((s, v) => s + v.unitCost * v.requiredPerUnit, 0);
        total += costPerUnit * product.quantity;
      }
    }
    return total;
  }, [allProducts, allVariables]);

  // Stats: count by work type (derived from variable's workTypeIds)
  const prodByWorkType = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of prodEntries) {
      const workTypeIds = varWorkTypeMap.get(e.variableId) ?? [];
      if (workTypeIds.length === 0) {
        const key = e.workTypeId || "sin-tipo";
        map.set(key, (map.get(key) ?? 0) + e.quantity);
      } else {
        for (const wtId of workTypeIds) {
          map.set(wtId, (map.get(wtId) ?? 0) + e.quantity);
        }
      }
    }
    return map;
  }, [prodEntries, varWorkTypeMap]);

  function openAnalytics(view: AnalyticsView) {
    setAnalyticsView(view);
    setAnalyticsOpen(true);
  }

  function handleDayClick(date: Date) {
    setWizardDate(date);
    setWizardOpen(true);
  }

  function handleWizardSuccess() {
    fetchProdEntries();
    fetchDispEntries();
  }

  return (
    <div className="space-y-8">
      {/* ─── Header: Crear proyecto ─── */}
      <div>
        <button
          type="button"
          onClick={() => setCreateProjectOpen(true)}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <img src="/construccionn.png" alt="Nuevo proyecto" className="w-16 h-auto" />
          <h2 className="text-2xl font-semibold tracking-tight group-hover:underline">
            Crear nuevo proyecto
          </h2>
        </button>
      </div>

      {/* ─── Project list ─── */}
      <div>
        {projectsLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-5 w-44" />
          </div>
        ) : projects.length === 0 ? (
          <p className="text-sm text-gray-400">No hay proyectos aún</p>
        ) : (
          <div className="space-y-1">
            {projects.map((project) => (
              <Link
                key={project.id}
                href={`/dash/proyectos/${project.id}`}
                className="block text-sm font-semibold text-gray-800 hover:text-black hover:underline transition-colors py-0.5 cursor-pointer"
              >
                {project.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      <Separator className="bg-gray-200" />

      {/* ─── Calendar ─── */}
      <Calendar onDayClick={handleDayClick} activityDates={activityDates} />

      <Separator className="bg-gray-200" />

      {/* ─── KPIs Globales ─── */}
      <div>
        <h3 className="text-lg font-semibold mb-4">KPIs Globales</h3>

        {dataLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={`kpi-sk-${i}`} className="rounded-xl border border-gray-200 p-4 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-16" />
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <KpiCard
                label="Proyectos"
                value={projects.length}
                subtitle={`${activeProjects.length} activos`}
                onClick={() => openAnalytics("projects")}
              />
              <KpiCard
                label="Productos"
                value={flatProducts.length}
                subtitle={`Objetivo: ${totalObjective} unidades`}
                onClick={() => openAnalytics("products")}
              />
              <KpiCard
                label="Costo fabricación"
                value={formatCLP(totalFabCost)}
                subtitle="Σ costo paneles × cantidad"
              />
              <KpiCard
                label="Total producido"
                value={totalProd}
                subtitle="Paneles (mt²)"
                onClick={() => openAnalytics("production")}
              />
              <KpiCard
                label="Total despachado"
                value={totalDisp}
                subtitle="Paneles (mt²)"
              />
              <KpiCard
                label="Stock"
                value={totalProd - totalDisp}
                subtitle="Producido − despachado"
              />
            </div>

            {/* Stats by work type */}
            {prodByWorkType.size > 0 && (
              <div className="mt-4">
                <p className="text-sm text-gray-500 font-semibold mb-2">Producción por tipo de trabajo</p>
                <div className="flex flex-wrap gap-3">
                  {Array.from(prodByWorkType.entries()).map(([wtId, qty]) => (
                    <div key={wtId} className="rounded-lg bg-gris px-3 py-1.5">
                      <span className="text-xs font-semibold text-gray-500">{workTypeMap.get(wtId) ?? "Sin tipo"}</span>
                      <span className="text-sm font-semibold ml-2">{qty}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <Separator className="bg-gray-200" />

      {/* ─── Tabs: Cuadrillas / Producción / Despachos / Tipos de trabajo ─── */}
      <Tabs defaultValue="cuadrillas">
        <TabsList className="bg-transparent border-b border-gray-200 rounded-none w-full justify-start gap-4 px-0 h-auto pb-0">
          <TabsTrigger
            value="cuadrillas"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-semibold cursor-pointer"
          >
            Cuadrillas
          </TabsTrigger>
          <TabsTrigger
            value="produccion"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-semibold cursor-pointer"
          >
            Producción
          </TabsTrigger>
          <TabsTrigger
            value="despachos"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-semibold cursor-pointer"
          >
            Despachos
          </TabsTrigger>
          <TabsTrigger
            value="trabajos"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-semibold cursor-pointer"
          >
            Tipos de trabajo
          </TabsTrigger>
        </TabsList>

        {/* Cuadrillas Tab — with analytics */}
        <TabsContent value="cuadrillas" className="pt-4">
          {crewsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-36" />
            </div>
          ) : (
            <>
              <CrewAnalytics
                crews={crews}
                prodEntries={prodEntries}
                allVariables={allVariables}
                projectMap={projectMap}
                productMap={productMap}
                workTypeMap={workTypeMap}
                varWorkTypeMap={varWorkTypeMap}
                onEditCrew={(crew) => { setEditingCrew(crew as Crew); setCuadrillaDialogOpen(true); }}
                onDeleteCrew={(crew) => { setDeletingCrew(crew as Crew); setDeleteDialogOpen(true); }}
              />
              <button
                type="button"
                onClick={() => { setEditingCrew(null); setCuadrillaDialogOpen(true); }}
                className="mt-3 text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
              >
                Crear cuadrilla +
              </button>
            </>
          )}
        </TabsContent>

        {/* Producción Tab */}
        <TabsContent value="produccion" className="pt-4">
          {prodEntries.length === 0 ? (
            <p className="text-sm text-gray-400">No hay registros. Click en un día del calendario para registrar.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-gris rounded-xl">
                  <TableHead>Fecha</TableHead>
                  <TableHead>Proyecto</TableHead>
                  <TableHead>Producto</TableHead>
                  <TableHead>Cuadrilla</TableHead>
                  <TableHead className="text-right">Cantidad</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {prodEntries.slice(0, 30).map((entry) => (
                  <TableRow key={entry.id} className="bg-white hover:bg-gray-100/50">
                    <TableCell className="font-semibold">{entry.date}</TableCell>
                    <TableCell className="font-semibold text-gray-600">{projectMap.get(entry.projectId) ?? "—"}</TableCell>
                    <TableCell className="font-semibold text-gray-600">{productMap.get(entry.productId) ?? "—"}</TableCell>
                    <TableCell className="font-semibold text-gray-600">{crewMap.get(entry.crewId) ?? "—"}</TableCell>
                    <TableCell className="font-semibold text-right">{entry.quantity}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        {/* Despachos Tab */}
        <TabsContent value="despachos" className="pt-4">
          {dispEntries.length === 0 ? (
            <p className="text-sm text-gray-400">No hay registros. Click en un día del calendario para registrar.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-gris rounded-xl">
                  <TableHead>Fecha</TableHead>
                  <TableHead>Proyecto</TableHead>
                  <TableHead className="text-right">Cantidad</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dispEntries.slice(0, 30).map((entry) => (
                  <TableRow key={entry.id} className="bg-white hover:bg-gray-100/50">
                    <TableCell className="font-semibold">{entry.date}</TableCell>
                    <TableCell className="font-semibold text-gray-600">{projectMap.get(entry.projectId) ?? "—"}</TableCell>
                    <TableCell className="font-semibold text-right">{entry.quantity}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        {/* Tipos de trabajo Tab */}
        <TabsContent value="trabajos" className="pt-4">
          {workTypesLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-36" />
            </div>
          ) : workTypes.length === 0 ? (
            <p className="text-sm text-gray-400 mb-3">No hay tipos de trabajo</p>
          ) : (
            <div className="space-y-1 mb-3">
              {workTypes.map((wt) => (
                <div key={wt.id} className="flex items-center justify-between group py-1">
                  <span className="text-sm font-semibold text-gray-800">
                    {wt.name}
                  </span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="size-7 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                        <IconDots className="size-4 text-gray-400" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem className="cursor-pointer" onClick={() => { setEditingWorkType(wt); setWorkTypeDialogOpen(true); }}>
                        Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem className="cursor-pointer text-red-600" onClick={() => { setDeletingWorkType(wt); setDeleteWtDialogOpen(true); }}>
                        Eliminar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => { setEditingWorkType(null); setWorkTypeDialogOpen(true); }}
            className="text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
          >
            Crear más +
          </button>
        </TabsContent>
      </Tabs>

      {/* ─── Dialogs ─── */}
      <EntryWizardDialog
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        defaultDate={wizardDate}
        onSuccess={handleWizardSuccess}
      />

      <AnalyticsDrawer
        open={analyticsOpen}
        onOpenChange={setAnalyticsOpen}
        view={analyticsView}
        projects={projects}
        allProducts={allProducts}
        allVariables={allVariables}
        prodEntries={prodEntries}
        projectMap={projectMap}
      />

      <CreateProjectDialog open={createProjectOpen} onOpenChange={setCreateProjectOpen} />
      <CuadrillaDialog open={cuadrillaDialogOpen} onOpenChange={setCuadrillaDialogOpen} crew={editingCrew} />
      <DeleteCuadrillaDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen} crew={deletingCrew} />
      <WorkTypeDialog open={workTypeDialogOpen} onOpenChange={setWorkTypeDialogOpen} workType={editingWorkType} />
      <DeleteWorkTypeDialog open={deleteWtDialogOpen} onOpenChange={setDeleteWtDialogOpen} workType={deletingWorkType} />
    </div>
  );
}
