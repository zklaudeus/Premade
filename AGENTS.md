# Repository Guidelines

## Project Overview
**Premade Producción** — Sistema de gestión de producción, KPIs y facturación para empresas de prefabricados.
UI ultra-minimalista estilo **Notion × Apple**. Solo tema claro. Solo Open Runde.
**Principio #1: si el usuario tiene que pensar, fallamos. Todo obvio, cero fricción.**

## Project Structure & Module Organization
pnpm monorepo con Turborepo.

```
apps/web/src/       → Dashboard (Next.js 16, App Router, Turbopack)
apps/firebase/src/  → Cloud Functions (Firebase Admin)
packages/types/src/ → Tipos compartidos (misma estructura que firebase)
packages/ui/src/    → Componentes shadcn/ui (Radix + Tailwind 4)
packages/typescript-config/ → Configs TS compartidas
```

## Build, Test, and Development Commands
- `pnpm install` — instala dependencias
- `pnpm dev` — corre dashboard + firebase emulators
- `pnpm --filter @premade/web dev` — solo dashboard
- `pnpm --filter @premade/firebase dev` — solo emulators

## Coding Style & Naming Conventions
Biome: two-space indent, ES5 trailing commas, sorted imports.
Componentes funcionales con hooks. `camelCase` para variables/funciones, `PascalCase` para componentes/tipos.
Archivos de componentes en `PascalCase.tsx`, utilidades en `kebab-case.ts`.

---

## ⚠️ Arquitectura de Código — REGLAS OBLIGATORIAS

### Principio: UI separada de lógica. SIEMPRE.
Todo código nuevo DEBE separar la lógica de negocio/data de la presentación.
Si una página mezcla fetching, cálculos y JSX en un solo archivo, está mal.

### Estructura de carpetas por página
Cada ruta con lógica compleja debe tener esta estructura:
```
app/(main)/mi-pagina/
  page.tsx              → Orquestador (~200-300 líneas máx)
  _hooks/
    useMiPaginaData.ts  → Fetching, cálculos, transformaciones
  _components/
    SeccionA.tsx         → Componente visual autocontenido
    SeccionB.tsx         → Componente visual autocontenido
    TablaDetalle.tsx     → Tabla específica de la página
```

### Custom Hooks (`_hooks/`)
- **Todo el fetching va en hooks** — `useEffect`, llamadas a stores, `callFunction`, merge de mock data
- **Todas las computaciones derivadas van en hooks** — `useMemo` para KPIs, mapas de lookup, filtrados
- **El hook retorna datos listos para renderizar** — El componente NO debe hacer cálculos
- **Naming**: `use[NombrePagina]Data.ts` (ej: `useDashboardData.ts`, `useProduccionData.ts`)

```typescript
// ✅ CORRECTO — Hook retorna todo listo
export function useDashboardData(projectId: string | null) {
  // fetching, merging, cálculos...
  return {
    loading,
    kpis,              // datos computados listos para KpiCard
    chartData,         // datos transformados listos para Recharts
    tableData,         // datos listos para DataTable
    productMap,        // Map<id, nombre> para resolver FKs
    variableMap,
  };
}

// ❌ INCORRECTO — Cálculos dentro del componente
function MiPagina() {
  const entries = useProductionStore(s => s.entries);
  const total = entries.reduce((sum, e) => sum + e.quantity, 0); // NO — va en hook
}
```

### Componentes de página (`_components/`)
- **Autocontenidos** — Cada componente maneja su propio estado local (período, paginación, toggle chart/table)
- **Reciben datos procesados** — Props tipadas, nunca acceden a stores directamente
- **Máximo ~150 líneas** — Si crece más, extraer sub-componentes
- **Naming**: `PascalCase.tsx`, descriptivo (ej: `GeneralTab.tsx`, `KpiSection.tsx`, `ProduccionTab.tsx`)

```typescript
// ✅ CORRECTO — Componente recibe datos listos
interface ProduccionTabProps {
  entries: ProductionEntry[];
  productMap: Map<string, string>;
  variableMap: Map<string, string>;
  loading: boolean;
}
export function ProduccionTab({ entries, productMap, variableMap, loading }: ProduccionTabProps) {
  const [view, setView] = useState<"chart" | "table">("table"); // estado local OK
  // solo renderizado...
}

// ❌ INCORRECTO — Componente hace fetching
function ProduccionTab() {
  const { fetchEntries } = useProductionStore();
  useEffect(() => { fetchEntries(); }, []); // NO — va en hook del padre
}
```

### Página orquestadora (`page.tsx`)
- **Solo orquestación** — Conecta hook + componentes + dialogs
- **~200-300 líneas máximo** — Si crece más, extraer componentes
- **Estado de UI va aquí** — Tab activo, dialog abierto, drawer abierto
- **Handlers de acciones van aquí** — create, update, delete (llaman a stores)

```typescript
"use client";
export default function DashPage() {
  // 1. Hook de datos
  const { loading, kpis, chartData, ... } = useDashboardData(projectId);

  // 2. Estado de UI
  const [activeTab, setActiveTab] = useState("general");
  const [drawerOpen, setDrawerOpen] = useState(false);

  // 3. Handlers
  const handleCreate = async () => { ... };

  // 4. Render — delega a componentes
  return (
    <div>
      <KpiSection kpis={kpis} loading={loading} />
      <Tabs value={activeTab}>
        <GeneralTab data={chartData} ... />
        <ProduccionTab entries={entries} ... />
      </Tabs>
      <MiDrawer open={drawerOpen} ... />
    </div>
  );
}
```

### Componentes compartidos (OBLIGATORIO reutilizar)
Estos componentes existen en `components/` y DEBEN usarse en vez de código inline:

| Componente | Uso | Ubicación |
|------------|-----|-----------|
| `DeleteConfirmDialog` | Confirmación antes de eliminar | `components/DeleteConfirmDialog.tsx` |
| `KpiCard` | Card de KPI (variant="card"\|"border") | `components/KpiCard.tsx` |
| `ChartTooltip` | Tooltip estandarizado para Recharts | `components/ChartTooltip.tsx` |
| `PageSkeleton` | Loading skeleton configurable | `components/PageSkeleton.tsx` |
| `DataTable` | Tabla con search, sort, pagination, CSV | `components/DataTable.tsx` |
| `PeriodFilter` | Filtro de período (7d, 30d, todo) | `components/PeriodFilter.tsx` |
| `useProductVariableMaps` | Hook para resolver product/variable names | `lib/hooks/useProductVariableMaps.ts` |

```
❌ NUNCA crear KpiCard inline en una página
❌ NUNCA crear skeleton de loading inline
❌ NUNCA crear dialog de confirmación inline
❌ NUNCA duplicar lógica de product/variable maps
✅ SIEMPRE importar de components/ o lib/hooks/
```

### Ejemplo de referencia
El dashboard (`app/(main)/dash/`) es el patrón de referencia:
- `page.tsx` (~230 líneas) — orquestación pura
- `_hooks/useDashboardData.ts` (~250 líneas) — todo el fetching y cálculos
- `_components/GeneralTab.tsx` — tab general con chart/table
- `_components/ProduccionTab.tsx` — tab producción con CSV export
- `_components/DespachosTab.tsx` — tab despachos con CSV export
- `_components/WorkTypesTab.tsx` — CRUD inline de tipos de trabajo
- `_components/KpiSection.tsx` — grid de KPIs con PeriodFilter

### Regla de tamaño
| Archivo | Máximo recomendado |
|---------|-------------------|
| `page.tsx` (orquestador) | ~300 líneas |
| `_hooks/use*.ts` | ~300 líneas |
| `_components/*.tsx` | ~150 líneas |
| Componente compartido | ~200 líneas |

Si un archivo supera estos límites → **extraer** en sub-componentes o sub-hooks.

---

## UI Design System — REGLAS ESTRICTAS

### ⚠️ PRINCIPIO CORE
Usuarios con bajo conocimiento técnico. Si algo requiere instrucciones, está mal diseñado.
- Labels clarísimos en español
- Botones con texto descriptivo (nunca solo íconos sin tooltip)
- Feedback inmediato (toasts, loading states)
- Confirmación antes de destruir data

### Tipografía — Open Runde
Font: Open Runde (local files en `public/fonts/`).
```tsx
// Root layout
import localFont from "next/font/local";
const openRunde = localFont({
  src: [
    { path: "../../public/fonts/OpenRunde-Regular.woff2", weight: "400" },
    { path: "../../public/fonts/OpenRunde-Medium.woff2", weight: "500" },
    { path: "../../public/fonts/OpenRunde-Semibold.woff2", weight: "600" },
    { path: "../../public/fonts/OpenRunde-Bold.woff2", weight: "700" },
  ],
  variable: "--font-open-runde",
});
```

### ⚠️ font-medium SIEMPRE, font-normal NUNCA
```
✅ font-medium  — para TODO: labels, valores, celdas de tabla, botones, sidebar items
❌ font-normal  — NO USAR, se ve débil. Solo para body text largo (párrafos de descripción)
```

### Escala tipográfica (copiar exacto)
```
Títulos de página:     text-2xl font-medium tracking-tight
Títulos de sección:    text-xl font-medium
Labels de KPI:         text-sm font-medium text-gray-500
Valores de KPI:        text-2xl font-medium (o text-3xl para destacar)
Labels de formulario:  text-xs font-medium text-gray-600
Texto de tabla header: text-sm font-medium text-gray-600
Texto de tabla celda:  text-sm font-medium
Texto de badge:        text-xs font-medium
Descripción/hint:      text-xs text-gray-500
Placeholder input:     text-sm text-gray-400 font-medium (via variant="gris")
Sidebar items:         text-sm font-medium
```

### Colores — Paleta Gris Dominante
```css
/* globals.css ya define estas variables */
--gris: #f4f4f4         → bg-gris (inputs, hover, tags)
--gris-suave: #666666   → text-gris-suave (texto terciario)
--gris-oscurito: #333333 → text-gris-oscurito (select values)
```

**Uso de grises en Tailwind:**
```
Texto principal:       text-gray-900 o text-foreground
Texto labels KPI:      text-gray-500 font-medium
Texto labels form:     text-gray-600 font-medium
Texto secundario:      text-gray-500
Texto terciario:       text-gray-400
Íconos:                text-gray-500 size-5
Íconos hover:          text-gray-700
Bordes:                border-gray-200 o border-gray-200/50
Dividers:              bg-gray-200 o bg-black/10
Fondo global:          bg-zinc-50/70 (dashboard layout)
Fondo auth:            bg-[#f5f5f7]
Fondo cards:           bg-white
Fondo inputs:          bg-gris o bg-gray-50
Fondo hover fila:      hover:bg-gray-100/50
Fondo hover item:      hover:bg-accent
Fondo tabla header:    bg-gris rounded-xl
```

### Layout Principal
```tsx
// DashboardLayout.tsx — COPIAR ESTE PATRÓN EXACTO
<div className="min-h-screen bg-zinc-50/70">
  <div className="flex flex-row items-start">
    {/* Sidebar — sticky, hidden mobile */}
    <div className="hidden md:block h-screen p-6 sticky top-0">
      <Sidebar />
    </div>
    {/* Content — centrado con ancho máximo */}
    <div className="flex p-2 w-full max-md:px-6">
      <div className="m-auto w-full max-w-[76rem] py-6">
        {children}
      </div>
    </div>
  </div>
</div>
```

### Sidebar — COPIAR ESTE PATRÓN EXACTO
```tsx
<aside className="w-70 h-full bg-white rounded-2xl shadow-sm border border-gray-200/50 pt-4 pb-2 overflow-y-auto hide-scrollbar flex flex-col">
  {/* Header — logo */}
  <div className="px-4 mb-4">
    <h1 className="text-lg font-medium">Premade</h1>
  </div>

  {/* Nav items */}
  <nav className="flex-1 px-2 space-y-1">
    <Button
      variant="ghost"
      className={cn(
        "w-full justify-start gap-3 text-sm font-medium h-9",
        isActive && "bg-accent"
      )}
    >
      <Icon className="size-5 text-gray-500" />
      <span>Proyectos</span>
    </Button>
    {/* más items... */}
  </nav>

  {/* Footer — separador + usuario */}
  <div className="mt-auto flex flex-col gap-1 px-4">
    <Separator className="bg-black/10" />
    <NavUser />
  </div>
</aside>
```

### Cards KPI — COPIAR ESTE PATRÓN EXACTO
```tsx
{/* Grid de KPIs */}
<div className="grid grid-cols-2 md:grid-cols-4 gap-4">
  <Card>
    <CardContent className="pt-4">
      <p className="text-sm text-gray-500 font-medium">Total producido</p>
      <div className="flex items-center gap-2 mt-1">
        <span className="text-2xl font-medium">42</span>
      </div>
    </CardContent>
  </Card>
</div>
```

**Con ícono y divider:**
```tsx
<div className="px-4 py-3">
  <p className="text-sm text-gray-500 font-medium">Total órdenes</p>
  <div className="flex items-center gap-3 mt-1">
    <span className="text-2xl font-medium">{total}</span>
    <div className="w-[2px] h-5 bg-gray-300" />
    <span className="flex items-center gap-1 text-2xl font-medium">
      <IconCheck className="size-5 text-gray-500" />
      {completed}
    </span>
  </div>
</div>
```

### Tablas — DOS PATRONES

**Patrón A: Tabla simple (sin tanstack) — para CRUD básico**
```tsx
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@premade/ui/components/table";

<Table>
  <TableHeader>
    <TableRow className="bg-gris rounded-xl">
      <TableHead>Nombre</TableHead>
      <TableHead>Código</TableHead>
      <TableHead>Estado</TableHead>
      <TableHead className="text-right">Acciones</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    {items.map((item) => (
      <TableRow key={item.id} className="bg-white hover:bg-gray-100/50">
        <TableCell className="font-medium">{item.name}</TableCell>
        <TableCell className="font-medium text-gray-600">{item.code}</TableCell>
        <TableCell>
          <Badge variant={item.status === "active" ? "default" : "secondary"}>
            {STATUS_LABELS[item.status]}
          </Badge>
        </TableCell>
        <TableCell className="text-right">
          <DropdownMenu>...</DropdownMenu>
        </TableCell>
      </TableRow>
    ))}
  </TableBody>
</Table>
```

**Patrón B: Tabla con @tanstack/react-table — para tablas con filtros, sort, search**
```tsx
import { flexRender, getCoreRowModel, getFilteredRowModel, getSortedRowModel, useReactTable } from "@tanstack/react-table";

// ⚠️ Row model functions FUERA del componente (evita re-renders infinitos)
const coreRowModel = getCoreRowModel();
const filteredRowModel = getFilteredRowModel();
const sortedRowModel = getSortedRowModel();

function DataTable({ data, columns }) {
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: coreRowModel,
    getFilteredRowModel: filteredRowModel,
    getSortedRowModel: sortedRowModel,
  });

  return (
    <Table>
      <TableHeader>
        {table.getHeaderGroups().map((hg) => (
          <TableRow key={hg.id} className="bg-gris rounded-xl">
            {hg.headers.map((h) => (
              <TableHead key={h.id}>
                {flexRender(h.column.columnDef.header, h.getContext())}
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => (
          <TableRow key={row.id} className="bg-white hover:bg-gray-100/50">
            {row.getVisibleCells().map((cell) => (
              <TableCell key={cell.id} className="py-3 font-medium">
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
```

### Badges de Estado
```tsx
const STATUS_CONFIG = {
  active:    { label: "Activo",     variant: "default" as const },
  completed: { label: "Completado", variant: "secondary" as const },
  pending:   { label: "Pendiente",  variant: "outline" as const },
  paused:    { label: "Pausado",    variant: "outline" as const },
};

// Badges con color custom
const CUSTOM_BADGES = {
  production: { label: "Producción", className: "bg-blue-50 text-blue-700 border-blue-200" },
  dispatch:   { label: "Despacho",   className: "bg-amber-50 text-amber-700 border-amber-200" },
  paid:       { label: "Pagado",     className: "bg-green-50 text-green-700 border-green-200" },
};
```

### Inputs — variant="gris" SIEMPRE en formularios
```tsx
<div className="space-y-1.5">
  <Label className="text-xs font-medium text-gray-600">Nombre del proyecto</Label>
  <Input
    variant="gris"
    placeholder="Ej: Casas Valparaíso"
    value={name}
    onChange={(e) => setName(e.target.value)}
  />
</div>
```

Input variant="gris" produce: `bg-gris border-0 text-gray-600 rounded-lg h-auto py-2.5 px-2.5 text-sm font-medium`

### Select — variant="gris" SIEMPRE
```tsx
<div className="space-y-1.5">
  <Label className="text-xs font-medium text-gray-600">Cuadrilla</Label>
  <Select value={crewId} onValueChange={setCrewId}>
    <SelectTrigger variant="gris">
      <SelectValue placeholder="Seleccionar cuadrilla" />
    </SelectTrigger>
    <SelectContent>
      {crews.map((c) => (
        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
      ))}
    </SelectContent>
  </Select>
</div>
```

### Drawers — Para ingreso de datos
```tsx
<Drawer direction="right">
  <DrawerTrigger asChild>
    <Button>+ Producción</Button>
  </DrawerTrigger>
  <DrawerContent className="h-full w-full max-w-[28rem] ml-auto">
    <DrawerHeader>
      <DrawerTitle className="text-lg font-medium">Registrar producción</DrawerTitle>
      <DrawerDescription className="text-sm text-gray-500">
        Ingresa los datos de producción del día
      </DrawerDescription>
    </DrawerHeader>
    <div className="px-4 space-y-4 overflow-y-auto hide-scrollbar">
      {/* Formulario aquí */}
    </div>
    <DrawerFooter>
      <Button className="w-full">Guardar</Button>
    </DrawerFooter>
  </DrawerContent>
</Drawer>
```

### Dialogs — Para confirmaciones y CRUD ligero
```tsx
<Dialog>
  <DialogContent className="max-w-[28rem]">
    <DialogHeader>
      <DialogTitle className="text-lg font-medium">Crear cuadrilla</DialogTitle>
      <DialogDescription className="text-sm text-gray-500">
        Agrega una nueva cuadrilla de trabajo
      </DialogDescription>
    </DialogHeader>
    <div className="space-y-4">
      {/* Campos */}
    </div>
    <DialogFooter>
      <Button variant="outline">Cancelar</Button>
      <Button>Crear</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

### Botones
| Variante | Uso |
|----------|-----|
| `default` (negro) | Acción principal ("Guardar", "Crear") |
| `outline` | Secundaria, hover se pone negro ("Cancelar", "Configurar") |
| `ghost` | Sidebar items, acciones terciarias |
| `gris` | bg-gris rounded-full, para filtros y tags |
| `destructive` | Rojo, eliminar (SIEMPRE con Dialog de confirmación) |

### Progress Bar
```tsx
<div className="space-y-1">
  <div className="flex justify-between text-xs">
    <span className="font-medium text-gray-600">Progreso</span>
    <span className="font-medium text-gray-500">72%</span>
  </div>
  <Progress value={72} className="h-2" />
</div>
```

### Empty States
```tsx
<div className="flex flex-col items-center justify-center py-16 text-center">
  <div className="rounded-full bg-gris p-4 mb-4">
    <IconFolderPlus className="size-8 text-gray-400" />
  </div>
  <h3 className="text-lg font-medium mb-1">Sin proyectos</h3>
  <p className="text-sm text-gray-500 mb-6 max-w-[20rem]">
    Crea tu primer proyecto para comenzar a registrar producción
  </p>
  <Button>Crear proyecto</Button>
</div>
```

### Toasts — Sonner, español, cortos
```typescript
toast.success("Producción registrada");
toast.success("Proyecto creado");
toast.error("Error al guardar. Intenta de nuevo.");
toast.error("No se pudo eliminar la cuadrilla");
```

### Loading States
```tsx
// Skeleton para cards KPI
<div className="grid grid-cols-2 md:grid-cols-4 gap-4">
  {Array.from({ length: 4 }).map((_, i) => (
    <Card key={i}>
      <CardContent className="pt-4 space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-16" />
      </CardContent>
    </Card>
  ))}
</div>

// Spinner en botón
<Button disabled={isSubmitting}>
  {isSubmitting ? (
    <><Loader2 className="size-4 animate-spin" /> Guardando...</>
  ) : "Guardar"}
</Button>
```

---

## Auth System

### ⚠️ NO hay registro público
Usuarios se crean **manualmente** en Firebase Console → Authentication → Add user.
La app SOLO tiene login (email + contraseña). Nada más.

### Login Page
```tsx
// Fondo: bg-[#f5f5f7]
// Card: max-w-[24rem] rounded-xl bg-white p-6 shadow-sm
// Inputs: h-9 rounded-lg border-gray-200 bg-gray-50 text-sm
// Botón: w-full h-9 rounded-lg bg-black text-sm text-white
// Labels: text-xs font-medium text-gray-600
```

### AuthContext
```tsx
interface AuthContextType {
  user: User | null;
  loading: boolean;
}
```

### Firebase Client
```tsx
// apps/web/src/lib/firebase/client.ts
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const functions = getFunctions(app, "us-central1");
// Auto-connect emulators en development
export { auth, db, functions };
```

---

## Data Architecture

### Firestore Collections
```
projects/{projectId}
projects/{projectId}/products/{productId}
projects/{projectId}/products/{productId}/variables/{variableId}
productionEntries/{entryId}        → indexed by projectId + date
dispatchEntries/{entryId}          → indexed by projectId + date
crews/{crewId}
billingEntries/{entryId}           → indexed by projectId + crewId + date
```

### FunctionResponse — SIEMPRE
```typescript
type FunctionResponse<T> = { data: T | null; error: string | null };

// Dashboard accede a result.data (el wrapper) → result.data.data (la data)
const result = await httpsCallable(functions, "createProject")(payload);
const response = result.data as FunctionResponse<Project>;
if (response.error) { toast.error(response.error); return; }
const project = response.data;
```

---

## State Management — Zustand

```typescript
// Un store simple, devtools activado
export const useProjectStore = create<ProjectStore>()(
  devtools((set, get) => ({
    projects: [],
    selectedProject: null,
    loading: false,
    fetchProjects: async () => { /* ... */ },
    setSelectedProject: (id) => {
      set({ selectedProject: get().projects.find((p) => p.id === id) || null });
    },
  }))
);
```

---

## KPI Calculations

### ⚠️ REGLA CRÍTICA: Materiales (`kind === "material"`) — Exclusión de KPIs
Las variables con `kind === "material"` son insumos comprados, NO fabricados.
- **NUNCA tienen entries de producción** — solo se despachan
- **EXCLUIR de**: stock, velocidad, ratio despacho, avance (%), conteos de componentes
- **INCLUIR en**: cálculos financieros (facturado, saldo despachado, valor total)
- Construir `materialVarIds: Set<string>` y filtrar en AMBOS lados (producción Y despacho) para KPIs de conteo/stock
- En `perProjectStats`: usar despachos filtrados (solo componentes) para stock/conteos, y despachos completos para financieros

```typescript
// ✅ CORRECTO — Filtrar materiales de AMBOS lados
const periodProdComp = periodProd.filter(e => !materialVarIds.has(e.variableId));
const periodDispComp = periodDisp.filter(e => !materialVarIds.has(e.variableId));
// Stock, ratio, velocidad usan periodProdComp y periodDispComp

// ✅ CORRECTO — Financieros incluyen materiales
const totalFacturado = periodDisp.filter(e => invoicedEntryIds.has(e.id))
  .reduce((s, e) => s + (e.spiTotal ?? 0), 0);
```

### ⚠️ REGLA CRÍTICA: Facturado usa Invoice objects, NO `invoiced` flag
El campo `invoiced: boolean` en dispatch entries puede quedar desactualizado.
- **SIEMPRE** usar `useInvoiceStore` y construir `invoicedEntryIds: Set<string>` desde `Invoice.items[].dispatchEntryId`
- **Para valores monetarios facturados**: usar `invoicedValueByEntryId: Map<string, number>` que calcula el valor real de cada dispatch entry incluyendo IVA (desde `item.total × taxMultiplier`)
- Esto garantiza que el KPI "Facturado" coincida exactamente con la página de Facturación

```typescript
// ✅ CORRECTO — Valor real desde invoices (incluye IVA)
const invoicedValueByEntryId = useMemo(() => {
  const m = new Map<string, number>();
  for (const inv of invoices) {
    const taxMultiplier = inv.subtotal > 0 ? inv.total / inv.subtotal : 1;
    for (const item of inv.items) m.set(item.dispatchEntryId, item.total * taxMultiplier);
  }
  return m;
}, [invoices]);

// ❌ INCORRECTO — No confiar en el flag booleano
const facturado = entries.filter(e => e.invoiced);

// ❌ INCORRECTO — Re-calcular desde precios de variable (no incluye IVA)
const facturado = invoicedDisp.reduce((s, e) => s + e.quantity * varPrice, 0);
```

### ⚠️ REGLA CRÍTICA: Cálculos de Tipologías Fabricadas
Una tipología se cuenta como "fabricada" SOLO cuando **TODOS** sus componentes cumplen el requerimiento.
- Se usa el MÍNIMO de `floor(producido / requeridoPorUnidad)` entre TODOS los componentes
- Si un componente tiene 0 producción → la tipología tiene 0 fabricadas
- Siempre usar `effectiveVarsByProduct` (mapa directo), NUNCA buscar variables por producción existente
- La producción de componentes debe usar datos **all-time** (sin filtro de período) para determinar completitud
- Variables con `kind === "material"` se EXCLUYEN del cálculo de tipologías

### ⚠️ REGLA: Trabajadores y Cuadrillas
Los m² producidos por una cuadrilla se **dividen** entre el número de miembros activos en esa fecha específica.
- `m²_trabajador = Math.ceil(m²_entrada / activeMembersCount)` — cada trabajador recibe su parte proporcional
- Se verifica `startDate` y `endDate` del membership para saber si estaba activo en la fecha de la entrada
- Si la cuadrilla tiene 1 solo miembro, el resultado es idéntico al total (÷1 = sin cambio)
- El informe de pago **por cuadrilla** (`generateMonthlyBillingReport`) NO se divide — sigue mostrando el total del equipo

| KPI | Fórmula | Incluye materiales? |
|-----|---------|---------------------|
| Tipologías fabricadas | `min(floor(producido[comp] / requerido[comp]))` | ❌ Solo componentes |
| Stock | `producido[comp] - despachado[comp]` (all-time) | ❌ Solo componentes |
| Ratio despacho | `despachado[comp] / producido[comp]` | ❌ Solo componentes |
| Velocidad | `cantidad[comp] / días activos` | ❌ Solo componentes |
| % Completado (avance) | `(Σ min(producido, requerido) / Σ requerido) × 100` | ❌ Solo componentes |
| Valor prefabricado | `Σ (costoUnitario × cantidadProducida)` | ❌ Solo componentes |
| Facturado / Sin facturar | `Σ spiTotal` de dispatches con/sin invoice | ✅ Incluye materiales |
| Saldo despachado | `Σ spiTotal` de dispatches del período | ✅ Incluye materiales |

### Componentes RankingCard — Tabs
El RankingCard de "Componentes" tiene 4 tabs:
`producido` (default) · `despachado` · `stock` · `requerido`
- Todos excluyen materiales
- `producido` y `requerido` muestran formato `producido / requerido` (ej: "19 / 45")
- `producido` ordena por mayor producción; `requerido` ordena por mayor requerimiento
- `stock = producido - despachado` (all-time)

### Print Report (PDF)
- Header muestra: Proyecto (nombre o "Todos los proyectos"), Período, Rango, Filtros activos, Fecha generación
- Resumen ejecutivo separa: **Producción tipologías** (fabricadas/objetivo) + **Producción componentes** + **Despacho componentes**
- Sección financiera usa datos con materiales incluidos

---

## Currency — Solo CLP
```typescript
export function formatCLP(amount: number): string {
  if (amount === 0) return "$0";
  return `$${amount.toLocaleString("es-CL")}`;
}
```

## Dates — date-fns + es locale
```typescript
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
format(parseISO("2026-01-05"), "dd/MM/yyyy")   // "05/01/2026"
```

---

## Commit & Branch Guidelines
```
feat(projects): add production entry drawer
fix(kpis): correct stock calculation
```
Branch: `feat/projects/create-form`

---

## NUNCA

- ❌ `font-normal` en labels/valores → usar `font-medium`
- ❌ `text-base`, `text-lg` para body → mantener `text-sm` o `text-xs`
- ❌ `max-w-sm`, `max-w-md`, `max-w-lg` → usar `max-w-[28rem]`, `max-w-96`
- ❌ Breakpoints `sm:`, `lg:`, `xl:` → solo `md:` para sidebar
- ❌ Dark mode
- ❌ Google Auth, signup, forgot password
- ❌ Nested component definitions (Biome error)
- ❌ Colores fuertes sueltos — solo grises + badges con significado semántico
- ❌ Padding excesivo (`p-6`, `p-8`) → mantener compacto (`p-2`, `p-3`, `px-4`)

## SIEMPRE

- ✅ `font-medium` en TODO lo visible
- ✅ `text-gray-500 font-medium` para labels de KPIs
- ✅ `text-gray-600 font-medium` para labels de formularios
- ✅ `text-gray-600 font-medium` para texto de celdas secundarias
- ✅ `bg-gris` para inputs, select, tags, hover states
- ✅ `bg-zinc-50/70` para fondo del dashboard
- ✅ `bg-white rounded-2xl shadow-sm border border-gray-200/50` para sidebar y cards principales
- ✅ `bg-gris rounded-xl` para header de tablas
- ✅ `hover:bg-gray-100/50` para filas de tabla
- ✅ `cursor-pointer` en todo clickeable
- ✅ `transition-colors` en hovers
- ✅ Loading (Skeleton / Spinner) mientras carga
- ✅ Empty states cuando no hay data
- ✅ Toast después de acciones
- ✅ Dialog antes de eliminar
- ✅ Español para UI, Inglés para código

