"use client";

import { Calendar } from "@/components/Calendar";
import { EntryWizardDialog } from "@/components/EntryWizardDialog";
import { useCrewStore } from "@/stores/crew-store";
import { useDispatchStore } from "@/stores/dispatch-store";
import { useProductionStore } from "@/stores/production-store";
import { useProjectStore } from "@/stores/project-store";
import type { Crew } from "@premade/types";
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
  const [members, setMembers] = useState("");
  const isEditing = crew !== null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: open triggers form reset
  useEffect(() => {
    if (crew) {
      setName(crew.name);
      setMembers(String(crew.members));
    } else {
      setName("");
      setMembers("");
    }
  }, [crew, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    const membersNum = Number.parseInt(members, 10);
    if (Number.isNaN(membersNum) || membersNum <= 0) {
      setIsSubmitting(false);
      return;
    }
    const success = isEditing
      ? await updateCrew({ id: crew.id, name, members: membersNum })
      : await createCrew({ name, members: membersNum });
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
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Miembros</Label>
              <Input variant="gris" type="number" min={1} placeholder="Ej: 8" value={members} onChange={(e) => setMembers(e.target.value)} required />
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

function KpiCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-gray-200 p-4">
      <p className="text-sm text-gray-500 font-semibold">{label}</p>
      <p className="text-2xl font-semibold mt-1">{value}</p>
    </div>
  );
}

// ─── Main Page ──────────────────────────────────────────────

export default function DashPage() {
  const { projects, loading: projectsLoading, fetchProjects } = useProjectStore();
  const { crews, loading: crewsLoading, fetchCrews } = useCrewStore();
  const { entries: prodEntries, fetchEntries: fetchProdEntries } = useProductionStore();
  const { entries: dispEntries, fetchEntries: fetchDispEntries } = useDispatchStore();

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

  useEffect(() => {
    fetchProjects();
    fetchCrews();
    fetchProdEntries();
    fetchDispEntries();
  }, [fetchProjects, fetchCrews, fetchProdEntries, fetchDispEntries]);

  // Calendar activity dates
  const activityDates = useMemo(() => {
    const dates = new Set<string>();
    for (const e of prodEntries) dates.add(e.date);
    for (const e of dispEntries) dates.add(e.date);
    return dates;
  }, [prodEntries, dispEntries]);

  // KPIs
  const activeProjects = projects.filter((p) => p.status === "active");
  const totalProd = prodEntries.reduce((sum, e) => sum + e.quantity, 0);
  const totalDisp = dispEntries.reduce((sum, e) => sum + e.quantity, 0);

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
          <IconHome className="size-8 text-red-600" />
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
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label="Proyectos activos" value={activeProjects.length} />
          <KpiCard label="Total producido" value={totalProd} />
          <KpiCard label="Total despachado" value={totalDisp} />
          <KpiCard label="Stock" value={totalProd - totalDisp} />
        </div>
      </div>

      <Separator className="bg-gray-200" />

      {/* ─── Tabs: Cuadrillas / Producción / Despachos ─── */}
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
        </TabsList>

        {/* Cuadrillas Tab */}
        <TabsContent value="cuadrillas" className="pt-4">
          {crewsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-36" />
            </div>
          ) : crews.length === 0 ? (
            <p className="text-sm text-gray-400 mb-3">No hay cuadrillas</p>
          ) : (
            <div className="space-y-1 mb-3">
              {crews.map((crew) => (
                <div key={crew.id} className="flex items-center justify-between group py-1">
                  <span className="text-sm font-semibold text-gray-800">
                    {crew.name}
                    <span className="text-gray-400 ml-2">({crew.members} miembros)</span>
                  </span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="size-7 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                        <IconDots className="size-4 text-gray-400" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem className="cursor-pointer" onClick={() => { setEditingCrew(crew); setCuadrillaDialogOpen(true); }}>
                        Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem className="cursor-pointer text-red-600" onClick={() => { setDeletingCrew(crew); setDeleteDialogOpen(true); }}>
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
            onClick={() => { setEditingCrew(null); setCuadrillaDialogOpen(true); }}
            className="text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
          >
            Crear más +
          </button>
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
                  <TableHead>Cantidad</TableHead>
                  <TableHead>Notas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {prodEntries.slice(0, 20).map((entry) => (
                  <TableRow key={entry.id} className="bg-white hover:bg-gray-100/50">
                    <TableCell className="font-semibold">{entry.date}</TableCell>
                    <TableCell className="font-semibold">{entry.quantity}</TableCell>
                    <TableCell className="font-semibold text-gray-500">{entry.notes || "—"}</TableCell>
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
                  <TableHead>Cantidad</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dispEntries.slice(0, 20).map((entry) => (
                  <TableRow key={entry.id} className="bg-white hover:bg-gray-100/50">
                    <TableCell className="font-semibold">{entry.date}</TableCell>
                    <TableCell className="font-semibold">{entry.quantity}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>
      </Tabs>

      {/* ─── Dialogs ─── */}
      <EntryWizardDialog
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        defaultDate={wizardDate}
        onSuccess={handleWizardSuccess}
      />

      <CreateProjectDialog open={createProjectOpen} onOpenChange={setCreateProjectOpen} />
      <CuadrillaDialog open={cuadrillaDialogOpen} onOpenChange={setCuadrillaDialogOpen} crew={editingCrew} />
      <DeleteCuadrillaDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen} crew={deletingCrew} />
    </div>
  );
}
