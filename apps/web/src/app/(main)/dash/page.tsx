"use client";

import { Calendar, type DayActivity } from "@/components/Calendar";
import { DayDetailDialog } from "@/components/DayDetailDialog";
import { EntryWizardDialog } from "@/components/EntryWizardDialog";
import { type AnalyticsPeriod, PeriodFilter, filterByPeriod } from "@/components/PeriodFilter";
import { exportToCsv } from "@/lib/csv-export";
import { callFunction } from "@/lib/firebase/functions";
import { formatCLP, formatDateCL } from "@/lib/format";
import type { MOCK_DATA as MockDataType } from "@/lib/mock-data";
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
import { IconChartArea, IconDots, IconDownload, IconTable } from "@tabler/icons-react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  CrewProductionChart,
  DispatchByProjectChart,
  ProductionDispatchChart,
} from "./_components/ActivityCharts";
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
              <Input
                variant="gris"
                placeholder="Ej: Cuadrilla A"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          </div>
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting} className="cursor-pointer">
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Guardando...
                </>
              ) : isEditing ? (
                "Guardar"
              ) : (
                "Crear"
              )}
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
            ¿Eliminar <span className="font-semibold text-gray-900">{crew?.name}</span>? No se puede
            deshacer.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="cursor-pointer">
            Cancelar
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={isDeleting}
            className="cursor-pointer"
          >
            {isDeleting ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Eliminando...
              </>
            ) : (
              "Eliminar"
            )}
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
  const [ratePerM2, setRatePerM2] = useState("");
  const isEditing = workType !== null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: open triggers form reset
  useEffect(() => {
    if (workType) {
      setName(workType.name);
      setRatePerM2(workType.ratePerM2 ? String(workType.ratePerM2) : "");
    } else {
      setName("");
      setRatePerM2("");
    }
  }, [workType, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    const rate = ratePerM2 ? Number(ratePerM2) : undefined;
    const success = isEditing
      ? await updateWorkType({ id: workType.id, name, ratePerM2: rate })
      : await createWorkType({ name, ratePerM2: rate });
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
            {isEditing
              ? "Modifica el tipo de trabajo y su tarifa"
              : "Agrega un nuevo tipo de trabajo con su tarifa por m²"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Nombre</Label>
              <Input
                variant="gris"
                placeholder="Ej: Recubrimiento"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Tarifa por m² (CLP)</Label>
              <Input
                variant="gris"
                type="number"
                min={0}
                step={1}
                placeholder="Ej: 3500"
                value={ratePerM2}
                onChange={(e) => setRatePerM2(e.target.value)}
              />
              <p className="text-xs text-gray-400">Se usa para calcular el pago a las cuadrillas</p>
            </div>
          </div>
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting} className="cursor-pointer">
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Guardando...
                </>
              ) : isEditing ? (
                "Guardar"
              ) : (
                "Crear"
              )}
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
            ¿Eliminar <span className="font-semibold text-gray-900">{workType?.name}</span>? No se
            puede deshacer.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="cursor-pointer">
            Cancelar
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={isDeleting}
            className="cursor-pointer"
          >
            {isDeleting ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Eliminando...
              </>
            ) : (
              "Eliminar"
            )}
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
      toast.error("Ingresa un número de casas válido");
      setIsSubmitting(false);
      return;
    }
    if (startDate && targetEndDate && targetEndDate < startDate) {
      toast.error("La fecha objetivo debe ser posterior a la fecha de inicio");
      setIsSubmitting(false);
      return;
    }
    const success = await createProject({
      name,
      code,
      client,
      totalHouses: houses,
      startDate,
      targetEndDate,
    });
    setIsSubmitting(false);
    if (success) onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Crear proyecto</DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            Ingresa los datos del nuevo proyecto
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Nombre</Label>
              <Input
                variant="gris"
                placeholder="Ej: Casas Valparaíso"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Código</Label>
              <Input
                variant="gris"
                placeholder="Ej: CVP-01"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Cliente</Label>
              <Input
                variant="gris"
                placeholder="Ej: Constructora Norte"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Total de casas</Label>
              <Input
                variant="gris"
                type="number"
                min={1}
                placeholder="Ej: 50"
                value={totalHouses}
                onChange={(e) => setTotalHouses(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">Fecha inicio</Label>
                <Input
                  variant="gris"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">Fecha objetivo</Label>
                <Input
                  variant="gris"
                  type="date"
                  value={targetEndDate}
                  onChange={(e) => setTargetEndDate(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting} className="cursor-pointer">
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Creando...
                </>
              ) : (
                "Crear proyecto"
              )}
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

  // Analytics drawer
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [analyticsView, setAnalyticsView] = useState<AnalyticsView>("production");

  // Wizard dialog
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardDate, setWizardDate] = useState<Date>(new Date());
  const [dayDetailOpen, setDayDetailOpen] = useState(false);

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

  // Table vs Chart toggle — charts first by default
  const [viewMode, setViewMode] = useState<"table" | "chart">("chart");

  // Period filter
  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");

  // Day detail from table row click
  const [_tableDetailDate, _setTableDetailDate] = useState<Date | null>(null);

  // Mock data switch (LOCAL only, persisted in localStorage)
  const isDev = process.env.NODE_ENV === "development";
  const [useMock, setUseMock] = useState(() => {
    if (typeof window === "undefined") return false;
    return isDev && localStorage.getItem("premade-use-mock") === "true";
  });
  const [mockData, setMockData] = useState<typeof MockDataType | null>(null);

  // Persist mock toggle
  useEffect(() => {
    localStorage.setItem("premade-use-mock", String(useMock));
  }, [useMock]);

  // Lazy-load mock data only when toggle is on (M1: avoid bundle bloat)
  useEffect(() => {
    if (useMock && !mockData) {
      import("@/lib/mock-data").then((m) => setMockData(m.MOCK_DATA));
    }
  }, [useMock, mockData]);

  useEffect(() => {
    fetchProjects();
    fetchCrews();
    fetchWorkTypes();
    fetchProdEntries();
    fetchDispEntries();
  }, [fetchProjects, fetchCrews, fetchWorkTypes, fetchProdEntries, fetchDispEntries]);

  // Load all products + variables for all projects (for KPI calculations)
  const loadAllData = useCallback(async () => {
    if (projects.length === 0) return;
    setDataLoading(true);
    try {
      const prodMap = new Map<string, Product[]>();
      const vars: VariableWithContext[] = [];

      // Fetch all products in parallel
      const productResults = await Promise.all(
        projects.map((project) =>
          callFunction<Product[]>("getProductsByProjectFn", {
            projectId: project.id,
          }).then((resp) => ({ projectId: project.id, products: resp.data ?? [] }))
        )
      );

      for (const { projectId, products } of productResults) {
        prodMap.set(projectId, products);
      }

      // Fetch all variables in parallel
      const varRequests: Array<{
        projectId: string;
        productId: string;
      }> = [];
      for (const { projectId, products } of productResults) {
        for (const product of products) {
          varRequests.push({ projectId, productId: product.id });
        }
      }

      const varResults = await Promise.all(
        varRequests.map((req) =>
          callFunction<Variable[]>("getVariablesByProductFn", req).then((resp) => ({
            ...req,
            variables: resp.data ?? [],
          }))
        )
      );

      for (const { projectId, productId, variables } of varResults) {
        for (const v of variables) {
          vars.push({ ...v, projectId, productId });
        }
      }

      setAllProducts(prodMap);
      setAllVariables(vars);
    } catch (err) {
      console.error("Error loading products/variables:", err);
    } finally {
      setDataLoading(false);
    }
  }, [projects]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Re-fetch products/variables when the user navigates back (window focus)
  useEffect(() => {
    const onFocus = () => {
      loadAllData();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadAllData]);

  // ─── Effective data (merge mock when switch is on) ──────────
  const hasMock = useMock && mockData !== null;
  const effectiveProjects = hasMock ? [...projects, ...mockData.projects] : projects;
  const effectiveCrews = hasMock ? [...crews, ...mockData.crews] : crews;
  const effectiveWorkTypes = hasMock ? [...workTypes, ...mockData.workTypes] : workTypes;
  const effectiveProd = hasMock ? [...prodEntries, ...mockData.prodEntries] : prodEntries;
  const effectiveDisp = hasMock ? [...dispEntries, ...mockData.dispEntries] : dispEntries;
  const effectiveProducts = useMemo(() => {
    if (!hasMock || !mockData) return allProducts;
    const merged = new Map(allProducts);
    for (const [k, v] of mockData.productsByProject) {
      merged.set(k, [...(merged.get(k) ?? []), ...v]);
    }
    return merged;
  }, [allProducts, hasMock, mockData]);
  const effectiveVariables = useMemo(
    () => (hasMock && mockData ? [...allVariables, ...mockData.allVariables] : allVariables),
    [allVariables, hasMock, mockData]
  );

  // Calendar activity dates
  const activityDates = useMemo(() => {
    const dates = new Set<string>();
    for (const e of effectiveProd) dates.add(e.date);
    for (const e of effectiveDisp) dates.add(e.date);
    return dates;
  }, [effectiveProd, effectiveDisp]);

  // Day activity map — production/dispatch counts per day
  const dayActivityMap = useMemo(() => {
    const map = new Map<string, DayActivity>();
    for (const e of effectiveProd) {
      const cur = map.get(e.date) ?? { production: 0, dispatch: 0 };
      cur.production += e.quantity;
      map.set(e.date, cur);
    }
    for (const e of effectiveDisp) {
      const cur = map.get(e.date) ?? { production: 0, dispatch: 0 };
      cur.dispatch += e.quantity;
      map.set(e.date, cur);
    }
    return map;
  }, [effectiveProd, effectiveDisp]);

  // Lookups for display names
  const crewMap = useMemo(
    () => new Map(effectiveCrews.map((c) => [c.id, c.name])),
    [effectiveCrews]
  );
  const projectMap = useMemo(
    () => new Map(effectiveProjects.map((p) => [p.id, p.name])),
    [effectiveProjects]
  );
  const workTypeMap = useMemo(
    () => new Map(effectiveWorkTypes.map((w) => [w.id, w.name])),
    [effectiveWorkTypes]
  );
  const workTypeRateMap = useMemo(
    () => new Map(effectiveWorkTypes.map((w) => [w.id, w.ratePerM2 ?? 0])),
    [effectiveWorkTypes]
  );
  const productMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const [, products] of effectiveProducts) {
      for (const p of products) map.set(p.id, p.name);
    }
    return map;
  }, [effectiveProducts]);
  const variableMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of effectiveVariables) map.set(v.id, v.name);
    return map;
  }, [effectiveVariables]);

  // ─── Filtered data by period ────────────────────────────────
  const filteredProd = useMemo(
    () => filterByPeriod(effectiveProd, period),
    [effectiveProd, period]
  );
  const filteredDisp = useMemo(
    () => filterByPeriod(effectiveDisp, period),
    [effectiveDisp, period]
  );

  // ─── KPI Computations ──────────────────────────────────────
  const flatProducts = useMemo(
    () => Array.from(effectiveProducts.values()).flat(),
    [effectiveProducts]
  );
  const activeProjects = effectiveProjects.filter((p) => p.status === "active");
  const totalProd = filteredProd.reduce((sum, e) => sum + e.quantity, 0);
  const totalDisp = filteredDisp.reduce((sum, e) => sum + e.quantity, 0);
  const totalObjective = flatProducts.reduce((s, p) => s + p.quantity, 0);

  // Total m² produced/dispatched
  const varM2Map = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of effectiveVariables) m.set(v.id, v.m2 ?? 0);
    return m;
  }, [effectiveVariables]);
  const totalM2Prod = filteredProd.reduce(
    (s, e) => s + e.quantity * (varM2Map.get(e.variableId) ?? 0),
    0
  );
  const totalM2Disp = filteredDisp.reduce(
    (s, e) => s + e.quantity * (varM2Map.get(e.variableId) ?? 0),
    0
  );

  // Fabrication cost = Σ(unitCost * requiredPerUnit) per product unit × product.quantity
  const totalFabCost = useMemo(() => {
    let total = 0;
    for (const [projectId, products] of effectiveProducts) {
      for (const product of products) {
        const pVars = effectiveVariables.filter(
          (v) => v.productId === product.id && v.projectId === projectId
        );
        const costPerUnit = pVars.reduce((s, v) => s + v.unitCost * v.requiredPerUnit, 0);
        total += costPerUnit * product.quantity;
      }
    }
    return total;
  }, [effectiveProducts, effectiveVariables]);

  // Billing/invoicing: dispatches marked as invoiced
  const invoicedDisp = filteredDisp.filter((e) => e.invoiced);
  const totalInvoicedQty = invoicedDisp.reduce((s, e) => s + e.quantity, 0);
  // Invoiced value: use variable price or product price or 0
  const varPriceMap = useMemo(() => {
    const m = new Map<string, number>();
    const productPriceMap = new Map<string, number>();
    for (const [, products] of effectiveProducts) {
      for (const p of products) if (p.price) productPriceMap.set(p.id, p.price);
    }
    for (const v of effectiveVariables) {
      m.set(v.id, v.price ?? productPriceMap.get(v.productId) ?? 0);
    }
    return m;
  }, [effectiveVariables, effectiveProducts]);

  const totalInvoicedValue = invoicedDisp.reduce(
    (s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0),
    0
  );
  const totalDispValue = filteredDisp.reduce(
    (s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0),
    0
  );

  // Stats: count by work type (derived from variable's workTypeIds)
  const varWorkTypeMapEffective = useMemo(
    () => new Map(effectiveVariables.map((v) => [v.id, v.workTypeIds ?? []])),
    [effectiveVariables]
  );
  const prodByWorkType = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filteredProd) {
      const workTypeIds = varWorkTypeMapEffective.get(e.variableId) ?? [];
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
  }, [filteredProd, varWorkTypeMapEffective]);

  // ─── Casas fabricadas por proyecto / producto ───────────────
  // For each product: casas = min across variables of floor(produced / requiredPerUnit)
  const casasFabricadas = useMemo(() => {
    // Build production totals per variableId
    const prodByVar = new Map<string, number>();
    for (const e of filteredProd) {
      prodByVar.set(e.variableId, (prodByVar.get(e.variableId) ?? 0) + e.quantity);
    }

    const rows: Array<{
      projectId: string;
      projectName: string;
      productId: string;
      productName: string;
      objective: number;
      casasFabricadas: number;
      porcentaje: number;
    }> = [];

    for (const [projectId, products] of effectiveProducts) {
      const projName = projectMap.get(projectId) ?? projectId;
      for (const product of products) {
        const pVars = effectiveVariables.filter(
          (v) => v.projectId === projectId && v.productId === product.id
        );
        if (pVars.length === 0) continue;

        // Min across all variables of floor(produced / requiredPerUnit)
        let minCasas = Number.POSITIVE_INFINITY;
        for (const v of pVars) {
          const produced = prodByVar.get(v.id) ?? 0;
          const casas = v.requiredPerUnit > 0 ? Math.floor(produced / v.requiredPerUnit) : 0;
          minCasas = Math.min(minCasas, casas);
        }
        if (minCasas === Number.POSITIVE_INFINITY) minCasas = 0;

        const pct = product.quantity > 0 ? Math.round((minCasas / product.quantity) * 100) : 0;

        rows.push({
          projectId,
          projectName: projName,
          productId: product.id,
          productName: product.name,
          objective: product.quantity,
          casasFabricadas: minCasas,
          porcentaje: pct,
        });
      }
    }
    return rows;
  }, [filteredProd, effectiveProducts, effectiveVariables, projectMap]);

  // Aggregate casas by project for the chart
  const casasByProject = useMemo(() => {
    const map = new Map<string, { name: string; fabricadas: number; objetivo: number }>();
    for (const row of casasFabricadas) {
      const prev = map.get(row.projectId) ?? { name: row.projectName, fabricadas: 0, objetivo: 0 };
      prev.fabricadas += row.casasFabricadas;
      prev.objetivo += row.objective;
      map.set(row.projectId, prev);
    }
    return Array.from(map.values());
  }, [casasFabricadas]);

  const totalCasasFabricadas = casasFabricadas.reduce((s, r) => s + r.casasFabricadas, 0);
  const totalCasasObjetivo = casasFabricadas.reduce((s, r) => s + r.objective, 0);

  function openAnalytics(view: AnalyticsView) {
    setAnalyticsView(view);
    setAnalyticsOpen(true);
  }

  function handleDayClick(date: Date) {
    setWizardDate(date);
    const dateStr = format(date, "yyyy-MM-dd");
    const hasEntries = activityDates.has(dateStr);
    if (hasEntries) {
      setDayDetailOpen(true);
    } else {
      setWizardOpen(true);
    }
  }

  function handleAddFromDay() {
    setDayDetailOpen(false);
    setWizardOpen(true);
  }

  function handleWizardSuccess() {
    fetchProdEntries();
    fetchDispEntries();
  }

  function handleEntriesChanged() {
    fetchProdEntries();
    fetchDispEntries();
  }

  // ─── CSV Export ────────────────────────────────────────────
  const exportProdCsv = useCallback(() => {
    exportToCsv(
      "produccion",
      ["Fecha", "Proyecto", "Producto", "Panel", "Cuadrilla", "Cantidad"],
      filteredProd.map((e) => [
        e.date,
        projectMap.get(e.projectId) ?? "",
        productMap.get(e.productId) ?? "",
        variableMap.get(e.variableId) ?? "",
        crewMap.get(e.crewId) ?? "",
        String(e.quantity),
      ])
    );
  }, [filteredProd, projectMap, productMap, variableMap, crewMap]);

  const exportDispCsv = useCallback(() => {
    exportToCsv(
      "despachos",
      ["Fecha", "Proyecto", "Producto", "Panel", "Cantidad", "N° Guía", "Facturado", "Destino"],
      filteredDisp.map((e) => [
        e.date,
        projectMap.get(e.projectId) ?? "",
        productMap.get(e.productId) ?? "",
        variableMap.get(e.variableId) ?? "",
        String(e.quantity),
        e.guideNumber ?? "",
        e.invoiced ? "Sí" : "No",
        e.destination ?? "",
      ])
    );
  }, [filteredDisp, projectMap, productMap, variableMap]);

  // Open day detail from table row
  function handleTableRowClick(dateStr: string) {
    const d = new Date(`${dateStr}T12:00:00`);
    setWizardDate(d);
    setDayDetailOpen(true);
  }

  return (
    <div className="space-y-8">
      {/* ─── Header: Crear proyecto + Mock switch + Period filter ─── */}
      <div className="flex items-center justify-between">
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

        <div className="flex items-center gap-3">
          <PeriodFilter period={period} onPeriodChange={setPeriod} />

          {isDev && (
            <button
              type="button"
              onClick={() => setUseMock(!useMock)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                useMock
                  ? "bg-violet-100 text-violet-700 border border-violet-300"
                  : "bg-gris text-gray-500 border border-gray-200"
              }`}
            >
              <span
                className={`size-2 rounded-full ${useMock ? "bg-violet-500" : "bg-gray-300"}`}
              />
              Mock data
            </button>
          )}
        </div>
      </div>

      {/* ─── Project list ─── */}
      <div>
        {projectsLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-5 w-44" />
          </div>
        ) : effectiveProjects.length === 0 ? (
          <p className="text-sm text-gray-400">No hay proyectos aún</p>
        ) : (
          <div className="space-y-1">
            {effectiveProjects.map((project) => (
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
      <Calendar
        onDayClick={handleDayClick}
        activityDates={activityDates}
        dayActivityMap={dayActivityMap}
      />

      <Separator className="bg-gray-200" />

      {/* ─── Tabs ─── */}
      <Tabs defaultValue="general">
        <div className="flex items-center justify-between">
          <TabsList className="bg-transparent border-b border-gray-200 rounded-none flex-1 justify-start gap-4 px-0 h-auto pb-0">
            <TabsTrigger
              value="general"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-semibold cursor-pointer"
            >
              General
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
              value="cuadrillas"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-semibold cursor-pointer"
            >
              Cuadrillas
            </TabsTrigger>
            <TabsTrigger
              value="trabajos"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-black data-[state=active]:shadow-none px-1 pb-2 text-sm font-semibold cursor-pointer"
            >
              Tipos de trabajo
            </TabsTrigger>
          </TabsList>
          {/* View toggle */}
          <div className="flex items-center gap-0.5 bg-gris rounded-lg p-0.5 mb-1 ml-3 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("chart")}
              aria-label="Ver gráfico"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === "chart" ? "bg-white shadow-sm" : "hover:bg-gray-200/50"
              }`}
            >
              <IconChartArea className="size-4 text-gray-600" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Ver tabla"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === "table" ? "bg-white shadow-sm" : "hover:bg-gray-200/50"
              }`}
            >
              <IconTable className="size-4 text-gray-600" />
            </button>
          </div>
        </div>

        {/* ── General Tab ── */}
        <TabsContent value="general" className="pt-4 space-y-6">
          {filteredProd.length === 0 && filteredDisp.length === 0 ? (
            <p className="text-sm text-gray-400">No hay registros aún.</p>
          ) : (
            <>
              {/* Chart */}
              <div>
                <p className="text-sm font-semibold text-gray-500 mb-2">Producción vs Despacho</p>
                <ProductionDispatchChart prodEntries={filteredProd} dispEntries={filteredDisp} />
              </div>
              {/* Table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold text-gray-500">Registros</p>
                  <button
                    type="button"
                    onClick={() => {
                      const all = [
                        ...filteredProd.map((e) => ({
                          date: e.date,
                          tipo: "Producción",
                          proyecto: projectMap.get(e.projectId) ?? "",
                          producto: productMap.get(e.productId) ?? "",
                          panel: variableMap.get(e.variableId) ?? "",
                          cuadrilla: crewMap.get(e.crewId) ?? "",
                          cantidad: String(e.quantity),
                        })),
                        ...filteredDisp.map((e) => ({
                          date: e.date,
                          tipo: "Despacho",
                          proyecto: projectMap.get(e.projectId) ?? "",
                          producto: productMap.get(e.productId) ?? "",
                          panel: variableMap.get(e.variableId) ?? "",
                          cuadrilla: "",
                          cantidad: String(e.quantity),
                        })),
                      ].sort((a, b) => b.date.localeCompare(a.date));
                      exportToCsv(
                        "general",
                        ["Fecha", "Tipo", "Proyecto", "Producto", "Panel", "Cuadrilla", "Cantidad"],
                        all.map((r) => [
                          r.date,
                          r.tipo,
                          r.proyecto,
                          r.producto,
                          r.panel,
                          r.cuadrilla,
                          r.cantidad,
                        ])
                      );
                    }}
                    className="flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-gray-700 transition-colors cursor-pointer"
                  >
                    <IconDownload className="size-3.5" /> CSV
                  </button>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gris rounded-xl">
                      <TableHead>Fecha</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Proyecto</TableHead>
                      <TableHead>Panel</TableHead>
                      <TableHead className="text-right">Cantidad</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[
                      ...filteredProd.map((e) => ({ ...e, _kind: "prod" as const })),
                      ...filteredDisp.map((e) => ({ ...e, _kind: "disp" as const })),
                    ]
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .slice(0, 200)
                      .map((entry) => (
                        <TableRow
                          key={entry.id}
                          className="bg-white hover:bg-gray-100/50 cursor-pointer"
                          onClick={() => handleTableRowClick(entry.date)}
                        >
                          <TableCell className="font-semibold">{formatDateCL(entry.date)}</TableCell>
                          <TableCell className="font-semibold text-gray-600">
                            {entry._kind === "prod" ? (
                              <span className="inline-flex items-center gap-1">
                                <img src="/produccion.png" alt="" className="size-3.5" /> Producción
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <img src="/despacho.png" alt="" className="size-3.5" /> Despacho
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="font-semibold text-gray-600">
                            {projectMap.get(entry.projectId) ?? "—"}
                          </TableCell>
                          <TableCell className="font-semibold text-gray-600">
                            {variableMap.get(entry.variableId) ?? "—"}
                          </TableCell>
                          <TableCell className="font-semibold text-right">
                            {entry.quantity}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
                {filteredProd.length + filteredDisp.length > 200 && (
                  <p className="text-xs text-gray-400 font-semibold mt-2 text-right">
                    Mostrando 200 de {filteredProd.length + filteredDisp.length} registros
                  </p>
                )}
              </div>

              {/* ─── Casas fabricadas por proyecto ─── */}
              {casasFabricadas.length > 0 && (
                <>
                  <Separator className="bg-gray-200" />
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-semibold text-gray-500">
                        Casas fabricadas
                        <span className="ml-2 text-gray-900">
                          {totalCasasFabricadas} / {totalCasasObjetivo}
                        </span>
                      </p>
                    </div>

                    {/* Bar chart */}
                    {casasByProject.length > 0 && (
                      <div className="mb-4">
                        <ResponsiveContainer
                          width="100%"
                          height={Math.max(120, casasByProject.length * 44)}
                        >
                          <BarChart data={casasByProject} layout="vertical">
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#e5e7eb"
                              horizontal={false}
                            />
                            <XAxis
                              type="number"
                              tick={{ fontSize: 10, fill: "#999" }}
                              tickLine={false}
                              axisLine={false}
                            />
                            <YAxis
                              type="category"
                              dataKey="name"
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
                                    <p className="text-xs font-semibold text-gray-700 mb-1">
                                      {label}
                                    </p>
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
                            <Bar
                              dataKey="fabricadas"
                              fill="#333"
                              radius={[0, 4, 4, 0]}
                              name="Fabricadas"
                            />
                            <Bar
                              dataKey="objetivo"
                              fill="#e5e7eb"
                              radius={[0, 4, 4, 0]}
                              name="Objetivo"
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}

                    {/* Table */}
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-gris rounded-xl">
                          <TableHead>Proyecto</TableHead>
                          <TableHead>Producto (casa)</TableHead>
                          <TableHead className="text-right">Fabricadas</TableHead>
                          <TableHead className="text-right">Objetivo</TableHead>
                          <TableHead className="text-right">%</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {casasFabricadas.map((row) => (
                          <TableRow
                            key={`${row.projectId}-${row.productId}`}
                            className="bg-white hover:bg-gray-100/50"
                          >
                            <TableCell className="font-semibold text-gray-600">
                              {row.projectName}
                            </TableCell>
                            <TableCell className="font-semibold">{row.productName}</TableCell>
                            <TableCell className="font-semibold text-right">
                              {row.casasFabricadas}
                            </TableCell>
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
                </>
              )}
            </>
          )}
        </TabsContent>

        {/* ── Producción Tab ── */}
        <TabsContent value="produccion" className="pt-4 space-y-6">
          {filteredProd.length === 0 ? (
            <p className="text-sm text-gray-400">
              No hay registros. Click en un día del calendario para registrar.
            </p>
          ) : (
            <>
              {/* Chart always visible */}
              {viewMode === "chart" && (
                <div>
                  <p className="text-sm font-semibold text-gray-500 mb-2">
                    Producción por cuadrilla
                  </p>
                  <CrewProductionChart prodEntries={filteredProd} crewMap={crewMap} />
                </div>
              )}
              {/* Table always visible */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold text-gray-500">Tabla de producción</p>
                  <button
                    type="button"
                    onClick={exportProdCsv}
                    className="flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-gray-700 transition-colors cursor-pointer"
                  >
                    <IconDownload className="size-3.5" /> CSV
                  </button>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gris rounded-xl">
                      <TableHead>Fecha</TableHead>
                      <TableHead>Proyecto</TableHead>
                      <TableHead>Producto</TableHead>
                      <TableHead>Panel</TableHead>
                      <TableHead>Cuadrilla</TableHead>
                      <TableHead className="text-right">Cantidad</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...filteredProd]
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .slice(0, 200)
                      .map((entry) => (
                        <TableRow
                          key={entry.id}
                          className="bg-white hover:bg-gray-100/50 cursor-pointer"
                          onClick={() => handleTableRowClick(entry.date)}
                        >
                          <TableCell className="font-semibold">{formatDateCL(entry.date)}</TableCell>
                          <TableCell className="font-semibold text-gray-600">
                            {projectMap.get(entry.projectId) ?? "—"}
                          </TableCell>
                          <TableCell className="font-semibold text-gray-600">
                            {productMap.get(entry.productId) ?? "—"}
                          </TableCell>
                          <TableCell className="font-semibold text-gray-600">
                            {variableMap.get(entry.variableId) ?? "—"}
                          </TableCell>
                          <TableCell className="font-semibold text-gray-600">
                            {crewMap.get(entry.crewId) ?? "—"}
                          </TableCell>
                          <TableCell className="font-semibold text-right">
                            {entry.quantity}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
                {filteredProd.length > 200 && (
                  <p className="text-xs text-gray-400 font-semibold mt-2 text-right">
                    Mostrando 200 de {filteredProd.length} registros
                  </p>
                )}
              </div>
            </>
          )}
        </TabsContent>

        {/* ── Despachos Tab ── */}
        <TabsContent value="despachos" className="pt-4 space-y-6">
          {filteredDisp.length === 0 ? (
            <p className="text-sm text-gray-400">
              No hay registros. Click en un día del calendario para registrar.
            </p>
          ) : (
            <>
              {/* Chart */}
              {viewMode === "chart" && (
                <div>
                  <p className="text-sm font-semibold text-gray-500 mb-2">Despachos por proyecto</p>
                  <DispatchByProjectChart dispEntries={filteredDisp} projectMap={projectMap} />
                </div>
              )}
              {/* Table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold text-gray-500">Tabla de despachos</p>
                  <button
                    type="button"
                    onClick={exportDispCsv}
                    className="flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-gray-700 transition-colors cursor-pointer"
                  >
                    <IconDownload className="size-3.5" /> CSV
                  </button>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gris rounded-xl">
                      <TableHead>Fecha</TableHead>
                      <TableHead>Proyecto</TableHead>
                      <TableHead>Panel</TableHead>
                      <TableHead className="text-right">Cantidad</TableHead>
                      <TableHead>N° Guía</TableHead>
                      <TableHead>Facturado</TableHead>
                      <TableHead>Destino</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...filteredDisp]
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .slice(0, 200)
                      .map((entry) => (
                        <TableRow
                          key={entry.id}
                          className="bg-white hover:bg-gray-100/50 cursor-pointer"
                          onClick={() => handleTableRowClick(entry.date)}
                        >
                          <TableCell className="font-semibold">{formatDateCL(entry.date)}</TableCell>
                          <TableCell className="font-semibold text-gray-600">
                            {projectMap.get(entry.projectId) ?? "—"}
                          </TableCell>
                          <TableCell className="font-semibold text-gray-600">
                            {variableMap.get(entry.variableId) ?? "—"}
                          </TableCell>
                          <TableCell className="font-semibold text-right">
                            {entry.quantity}
                          </TableCell>
                          <TableCell className="font-semibold text-gray-600">
                            {entry.guideNumber || "—"}
                          </TableCell>
                          <TableCell>
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded-full ${entry.invoiced ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}`}
                            >
                              {entry.invoiced ? "Sí" : "No"}
                            </span>
                          </TableCell>
                          <TableCell className="font-semibold text-gray-600">
                            {entry.destination || "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
                {filteredDisp.length > 200 && (
                  <p className="text-xs text-gray-400 font-semibold mt-2 text-right">
                    Mostrando 200 de {filteredDisp.length} registros
                  </p>
                )}
              </div>
            </>
          )}
        </TabsContent>

        {/* ── Cuadrillas Tab ── */}
        <TabsContent value="cuadrillas" className="pt-4">
          {crewsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-36" />
            </div>
          ) : (
            <>
              <CrewAnalytics
                crews={effectiveCrews}
                prodEntries={filteredProd}
                allVariables={effectiveVariables}
                projectMap={projectMap}
                productMap={productMap}
                workTypeMap={workTypeMap}
                workTypeRateMap={workTypeRateMap}
                varWorkTypeMap={varWorkTypeMapEffective}
                onEditCrew={(crew) => {
                  setEditingCrew(crew as Crew);
                  setCuadrillaDialogOpen(true);
                }}
                onDeleteCrew={(crew) => {
                  setDeletingCrew(crew as Crew);
                  setDeleteDialogOpen(true);
                }}
              />
              <button
                type="button"
                onClick={() => {
                  setEditingCrew(null);
                  setCuadrillaDialogOpen(true);
                }}
                className="mt-3 text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
              >
                Crear cuadrilla +
              </button>
            </>
          )}
        </TabsContent>

        {/* ── Tipos de trabajo Tab ── */}
        <TabsContent value="trabajos" className="pt-4">
          {workTypesLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-36" />
            </div>
          ) : effectiveWorkTypes.length === 0 ? (
            <p className="text-sm text-gray-400 mb-3">No hay tipos de trabajo</p>
          ) : (
            <div className="space-y-1 mb-3">
              {effectiveWorkTypes.map((wt) => (
                <div key={wt.id} className="flex items-center justify-between group py-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-gray-800">{wt.name}</span>
                    {wt.ratePerM2 ? (
                      <span className="text-xs font-semibold text-gray-400">
                        ${wt.ratePerM2.toLocaleString("es-CL")}/m²
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-amber-500">Sin tarifa</span>
                    )}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Acciones de tipo de trabajo"
                        className="size-7 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <IconDots className="size-4 text-gray-400" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        className="cursor-pointer"
                        onClick={() => {
                          setEditingWorkType(wt);
                          setWorkTypeDialogOpen(true);
                        }}
                      >
                        Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="cursor-pointer text-red-600"
                        onClick={() => {
                          setDeletingWorkType(wt);
                          setDeleteWtDialogOpen(true);
                        }}
                      >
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
            onClick={() => {
              setEditingWorkType(null);
              setWorkTypeDialogOpen(true);
            }}
            className="text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
          >
            Crear más +
          </button>
        </TabsContent>
      </Tabs>

      <Separator className="bg-gray-200" />

      {/* ─── KPIs Globales (al final) ─── */}
      {dataLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={`kpi-sk-${i}`} className="rounded-xl border border-gray-200 p-4 space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-16" />
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KpiCard
              label="Proyectos"
              value={effectiveProjects.length}
              subtitle={`${activeProjects.length} activos`}
              onClick={() => openAnalytics("projects")}
            />
            <KpiCard
              label="Paneles fabricados"
              value={totalProd}
              subtitle={totalM2Prod > 0 ? `${totalM2Prod.toFixed(1)} m²` : "paneles"}
              onClick={() => openAnalytics("production")}
            />
            <KpiCard
              label="Paneles despachados"
              value={totalDisp}
              subtitle={totalM2Disp > 0 ? `${totalM2Disp.toFixed(1)} m²` : "paneles"}
            />
            <KpiCard
              label="Stock"
              value={totalProd - totalDisp}
              subtitle="Fabricado − despachado"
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
              label="Facturado"
              value={formatCLP(totalInvoicedValue)}
              subtitle={`${totalInvoicedQty} paneles facturados`}
            />
            <KpiCard
              label="Valor despachos"
              value={formatCLP(totalDispValue)}
              subtitle="Total despachos (con precio)"
            />
            {totalCasasObjetivo > 0 && (
              <KpiCard
                label="Casas fabricadas"
                value={`${totalCasasFabricadas} / ${totalCasasObjetivo}`}
                subtitle={`${totalCasasObjetivo > 0 ? Math.round((totalCasasFabricadas / totalCasasObjetivo) * 100) : 0}% completado`}
              />
            )}
          </div>

          {/* Stats by work type */}
          {prodByWorkType.size > 0 && (
            <div className="mt-3">
              <p className="text-sm text-gray-500 font-semibold mb-2">
                Producción por tipo de trabajo
              </p>
              <div className="flex flex-wrap gap-3">
                {Array.from(prodByWorkType.entries()).map(([wtId, qty]) => (
                  <div key={wtId} className="rounded-lg bg-gris px-3 py-1.5">
                    <span className="text-xs font-semibold text-gray-500">
                      {workTypeMap.get(wtId) ?? "Sin tipo"}
                    </span>
                    <span className="text-sm font-semibold ml-2">{qty}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* ─── Dialogs ─── */}
      <DayDetailDialog
        open={dayDetailOpen}
        onOpenChange={setDayDetailOpen}
        date={wizardDate}
        prodEntries={effectiveProd}
        dispEntries={effectiveDisp}
        projectMap={projectMap}
        productMap={productMap}
        variableMap={variableMap}
        crewMap={crewMap}
        onAddEntry={handleAddFromDay}
        onEntriesChanged={handleEntriesChanged}
      />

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
        projects={effectiveProjects}
        allProducts={effectiveProducts}
        allVariables={effectiveVariables}
        prodEntries={effectiveProd}
        projectMap={projectMap}
      />

      <CreateProjectDialog open={createProjectOpen} onOpenChange={setCreateProjectOpen} />
      <CuadrillaDialog
        open={cuadrillaDialogOpen}
        onOpenChange={setCuadrillaDialogOpen}
        crew={editingCrew}
      />
      <DeleteCuadrillaDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        crew={deletingCrew}
      />
      <WorkTypeDialog
        open={workTypeDialogOpen}
        onOpenChange={setWorkTypeDialogOpen}
        workType={editingWorkType}
      />
      <DeleteWorkTypeDialog
        open={deleteWtDialogOpen}
        onOpenChange={setDeleteWtDialogOpen}
        workType={deletingWorkType}
      />
    </div>
  );
}
