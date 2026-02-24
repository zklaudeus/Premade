# Repository Guidelines

## Project Overview
**Premade Producción** — Sistema de gestión de producción, KPIs y facturación para empresas de prefabricados.
UI ultra-minimalista estilo **Notion × Apple**. Solo tema claro. Solo SF Pro.
**Principio #1: si el usuario tiene que pensar, fallamos. Todo obvio, cero fricción.**

## Project Structure & Module Organization
pnpm monorepo con Turborepo.

```
apps/web/src/       → Dashboard (Next.js 15, App Router, Turbopack)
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

## UI Design System — REGLAS ESTRICTAS

### ⚠️ PRINCIPIO CORE
Usuarios con bajo conocimiento técnico. Si algo requiere instrucciones, está mal diseñado.
- Labels clarísimos en español
- Botones con texto descriptivo (nunca solo íconos sin tooltip)
- Feedback inmediato (toasts, loading states)
- Confirmación antes de destruir data

### Tipografía — SF Pro
Font: SF Pro Display (local files en `public/fonts/`).
```tsx
// Root layout
import localFont from "next/font/local";
const sfPro = localFont({
  src: [
    { path: "../public/fonts/SF-Pro-Display-Regular.woff2", weight: "400" },
    { path: "../public/fonts/SF-Pro-Display-Semibold.woff2", weight: "600" },
    { path: "../public/fonts/SF-Pro-Display-Bold.woff2", weight: "700" },
  ],
  variable: "--font-sf-pro",
});
```

### ⚠️ font-semibold SIEMPRE, font-medium NUNCA
```
✅ font-semibold  — para TODO: labels, valores, celdas de tabla, botones, sidebar items
❌ font-medium    — NO USAR, se ve débil
❌ font-normal    — Solo para body text largo (párrafos de descripción)
```

### Escala tipográfica (copiar exacto)
```
Títulos de página:     text-2xl font-semibold tracking-tight
Títulos de sección:    text-xl font-semibold
Labels de KPI:         text-sm font-semibold text-gray-500
Valores de KPI:        text-2xl font-semibold (o text-3xl para destacar)
Labels de formulario:  text-xs font-semibold text-gray-600
Texto de tabla header: text-sm font-semibold text-gray-600
Texto de tabla celda:  text-sm font-semibold
Texto de badge:        text-xs font-semibold
Descripción/hint:      text-xs text-gray-500
Placeholder input:     text-sm text-gray-400 font-semibold (via variant="gris")
Sidebar items:         text-sm font-semibold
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
Texto labels KPI:      text-gray-500 font-semibold
Texto labels form:     text-gray-600 font-semibold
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
    <h1 className="text-lg font-semibold">Premade</h1>
  </div>

  {/* Nav items */}
  <nav className="flex-1 px-2 space-y-1">
    <Button
      variant="ghost"
      className={cn(
        "w-full justify-start gap-3 text-sm font-semibold h-9",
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
      <p className="text-sm text-gray-500 font-semibold">Total producido</p>
      <div className="flex items-center gap-2 mt-1">
        <span className="text-2xl font-semibold">42</span>
      </div>
    </CardContent>
  </Card>
</div>
```

**Con ícono y divider:**
```tsx
<div className="px-4 py-3">
  <p className="text-sm text-gray-500 font-semibold">Total órdenes</p>
  <div className="flex items-center gap-3 mt-1">
    <span className="text-2xl font-semibold">{total}</span>
    <div className="w-[2px] h-5 bg-gray-300" />
    <span className="flex items-center gap-1 text-2xl font-semibold">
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
        <TableCell className="font-semibold">{item.name}</TableCell>
        <TableCell className="font-semibold text-gray-600">{item.code}</TableCell>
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
              <TableCell key={cell.id} className="py-3 font-semibold">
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
  <Label className="text-xs font-semibold text-gray-600">Nombre del proyecto</Label>
  <Input
    variant="gris"
    placeholder="Ej: Casas Valparaíso"
    value={name}
    onChange={(e) => setName(e.target.value)}
  />
</div>
```

Input variant="gris" produce: `bg-gris border-0 text-gray-600 rounded-lg h-auto py-2.5 px-2.5 text-sm font-semibold`

### Select — variant="gris" SIEMPRE
```tsx
<div className="space-y-1.5">
  <Label className="text-xs font-semibold text-gray-600">Cuadrilla</Label>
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
      <DrawerTitle className="text-lg font-semibold">Registrar producción</DrawerTitle>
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
      <DialogTitle className="text-lg font-semibold">Crear cuadrilla</DialogTitle>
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
    <span className="font-semibold text-gray-600">Progreso</span>
    <span className="font-semibold text-gray-500">72%</span>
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
  <h3 className="text-lg font-semibold mb-1">Sin proyectos</h3>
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
// Labels: text-xs font-semibold text-gray-600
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

| KPI | Fórmula |
|-----|---------|
| Casas equivalentes | `totalProducido[panel] / requeridoPorCasa[panel]` |
| Stock | `producido[panel] - despachado[panel]` |
| % Completado | `(Σ producido / Σ requerido) × 100` |
| Valor prefabricado | `Σ (costoUnitario × cantidadProducida)` |
| Producción hoy | `entries.filter(e => e.date === today)` |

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

- ❌ `font-medium` → usar `font-semibold`
- ❌ `font-normal` en labels/valores → `font-semibold`
- ❌ `text-base`, `text-lg` para body → mantener `text-sm` o `text-xs`
- ❌ `max-w-sm`, `max-w-md`, `max-w-lg` → usar `max-w-[28rem]`, `max-w-96`
- ❌ Breakpoints `sm:`, `lg:`, `xl:` → solo `md:` para sidebar
- ❌ Dark mode
- ❌ Google Auth, signup, forgot password
- ❌ Nested component definitions (Biome error)
- ❌ Colores fuertes sueltos — solo grises + badges con significado semántico
- ❌ Padding excesivo (`p-6`, `p-8`) → mantener compacto (`p-2`, `p-3`, `px-4`)

## SIEMPRE

- ✅ `font-semibold` en TODO lo visible
- ✅ `text-gray-500 font-semibold` para labels de KPIs
- ✅ `text-gray-600 font-semibold` para labels de formularios
- ✅ `text-gray-600 font-semibold` para texto de celdas secundarias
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

---

## 🔍 AUDITORÍA COMPLETA — Actualizada (Ronda 5)

### Estado de Builds & Tests
- ✅ `@premade/web` build: PASA
- ✅ `@premade/firebase` build: PASA (tsc --noEmit limpio)
- ✅ Tests: 30/30 pasando (2 suites: format + kpi-calculations)

---

### ✅ ISSUES RESUELTOS

#### Backend
| # | Fix | Detalle |
|---|-----|---------|
| B2 | **FK validados** | `bulkCreateProductionEntries` valida que projectId, crewId y cada variableId existan antes de crear. Checks paralelos con `Promise.all`. |
| B3 | **Delete cascada completo** | `deleteProject` borra productionEntries + dispatchEntries + billingEntries en batches chunked de 400. `deleteProduct` cascada a production/dispatch entries. `deleteVariable` cascada a production/dispatch entries. `deleteCrew` cascada a production/billing entries. |
| B4 | **Stock validado** | Dispatch entries verifican `checkStock()` antes de crear. Updates de dispatch validan stock cuando cantidad aumenta. Updates de producción validan que reducir cantidad no cause stock negativo. |
| B5 | **Billing pagados protegidos** | `deleteBillingEntry` bloquea eliminar entries con status `paid`. |
| B6 | **N+1 en billing resuelto** | `generateBillingReport` usa `Promise.all` para cargar variables de todos los productos en paralelo. |
| B7 | **Batch 400-ops chunked** | `deleteProject`, `deleteProduct`, `deleteVariable`, `deleteCrew`, `bulkCreateProductionEntries`, `bulkCreateDispatch` todos usan batches chunked de 400 ops. |
| B8 | **Fechas validadas con regex** | Schemas usan `z.string().regex(/^\d{4}-\d{2}-\d{2}$/)` (dateStr helper). |
| B9 | **Duplicados prevenidos** | Bulk production entries detecta duplicados (mismo projectId + variableId + crewId + date). Billing reports detecta duplicados (mismo projectId + crewId + period). |
| B11 | **updatedAt en todos los updates** | `updateProduct`, `updateVariable`, `updateCrew`, `updateWorkType`, `updateBillingStatus` incluyen `FieldValue.serverTimestamp()`. |
| B12 | **Billing state machine** | `VALID_TRANSITIONS`: draft→[approved,paid], approved→[paid,draft], paid→[]. Revertir aprobado a borrador permitido. |
| NEW | **Billing aggregation por workTypeId** | Composite key `variableId__workTypeId` evita mezclar tarifas de diferentes tipos de trabajo. |
| NEW | **Billing date cross-validation** | `generateBillingSchema` usa `.refine()` para validar endDate >= startDate. |
| NEW | **Dispatch FK validation completa** | `createDispatchEntry` valida variableId via subcollection doc. `bulkCreateDispatch` valida projectId FK. |

#### Frontend
| # | Fix | Detalle |
|---|-----|---------|
| F2 | **Edit/delete en tablas lista** | Páginas /produccion y /despachos tienen acciones edit/delete en cada fila. |
| F3 | **Delete proyecto en UI** | Botón de eliminar proyecto con Dialog de confirmación. |
| F4 | **Delete producto en UI** | Botón de eliminar producto en [projectId] con Dialog y cascada. |
| F5 | **Stores refetch después de create** | production-store y dispatch-store llaman `fetchEntries()` (sin filtro) después de crear/bulk. |
| F6 | **Error state en stores** | Todos los 8 stores tienen `error: string \| null` y manejan errores. |
| F7 | **N+1 en variable-store resuelto** | `fetchAllVariablesForProject` usa `Promise.all` para cargar variables de todos los productos en paralelo. |
| F8 | **Data stale resuelto** | `loadAllData` extraído como `useCallback`, re-ejecuta en `window.focus` para refrescar al navegar de vuelta. |
| F11 | **Billing detail en Drawer** | Detalle de informe ahora se muestra en un Drawer lateral derecho en vez de inline. |
| F12 | **Fechas formateadas** | Dashboard usa `formatDateCL()` en todas las tablas. |
| F13 | **KPIs cross-project** | Vista global "Todos los proyectos" como opción por defecto. Carga paralela de products/variables cross-project. |
| F14 | **Print para billing** | Botón "Imprimir" en Drawer de detalle usa `window.print()` con CSS `@media print` que aísla `.print-area`. |
| NEW | **Botones de acción visibles** | DataTable `<TableRow>` tiene clase `group` para que `group-hover:opacity-100` funcione en botones de acción. |
| NEW | **Columnas Producto/Variable** | Páginas /produccion y /despachos muestran columnas Producto y Variable con nombres resueltos vía `callFunction`. |
| NEW | **Drawers filtran proyectos activos** | ProduccionDrawer y DespachoDrawer solo muestran proyectos con `status === "active"`. |
| NEW | **Toast en cantidad inválida** | ProduccionDrawer, DespachoDrawer y ProyectoDrawer muestran `toast.error()` cuando datos son inválidos. |
| NEW | **Billing revertir/eliminar** | Facturación dropdown permite "Revertir a borrador" (approved→draft) y "Eliminar" (con confirmación, excepto paid). |
| NEW | **Indicador de truncamiento** | Dashboard muestra "Mostrando 200 de N registros" cuando las tablas exceden 200 filas. |

#### Mock Data
| # | Fix | Detalle |
|---|-----|---------|
| M1 | **Bundle size — lazy import** | `MOCK_DATA` se carga con `import()` dinámico solo cuando el toggle mock está activo. No impacta producción. |
| M2 | **Toggle persistente** | `useMock` se guarda en `localStorage("premade-use-mock")`, sobrevive navegación y recargas. |
| M4 | **Fechas relativas** | Mock entries usan `daysAgo(n)` para generar fechas relativas a hoy. Nunca se vuelven stale. |

#### Accesibilidad
| # | Fix | Detalle |
|---|-----|---------|
| A1 | **aria-label en botones icon-only** | Toggle chart/table, acciones de fila, y dropdown triggers tienen `aria-label`. |

---

### ⚠️ ISSUES PENDIENTES (No bloqueantes)

#### Backend
| # | Problema | Severidad |
|---|----------|-----------|
| B1 | **Zero transacciones** — No se usa `db.runTransaction()`. Aceptable con operador único. | LOW |
| B10 | **Sin RBAC** — Solo hay un operador, no se requiere por ahora. | LOW |

#### Frontend
| # | Problema | Severidad |
|---|----------|-----------|
| F1 | **Paths de creación inconsistentes** — EntryWizardDialog tiene más campos que ProduccionDrawer/DespachoDrawer | LOW |
| F10 | **Date picker nativo** — Usa `<Input type="date">` nativo. Funcional pero sin popover personalizado. | LOW |
| M3 | **Mock data solo en /dash** — Mock solo disponible en dashboard y detalle proyecto, no en /produccion /despachos /facturacion | LOW |

---

### ✅ QUÉ FUNCIONA BIEN

- **Builds limpios** — Web y Firebase compilan sin errores TypeScript
- **30/30 tests pasando** — KPI calculations y format utilities bien testeadas
- **KPI calculations correctas** — Casas equivalentes, stock, % completitud, valor producido
- **KPIs cross-project** — Vista global que agrega todos los proyectos
- **CSV export robusto** — UTF-8 BOM, proper escaping, URL.revokeObjectURL
- **Print billing** — Drawer de detalle con botón Imprimir y CSS @media print
- **FunctionResponse pattern consistente** — Todas las funciones usan el mismo wrapper
- **Zero `any` types en frontend** — Codebase bien tipado
- **Auth subscription limpio** — onAuthStateChanged con cleanup funcional
- **DataTable reusable** — Componente con pagination, search, sort, CSV, PeriodFilter
- **Zod validation en todo el backend** — Cada endpoint valida input con dateStr regex + cross-field
- **Calendar + DayDetail + EntryWizard** — Flujo de calendario con registro rápido
- **Cascade deletes completos** — Borrar proyecto/producto/variable/cuadrilla limpia entries relacionados
- **FK validation completa** — Production y dispatch validan existencia de project, variable, crew
- **Stock integrity** — Creates y updates de dispatch/production validan stock
- **Billing state machine** — Transiciones controladas con revert y delete
- **Duplicate prevention** — Billing reports y bulk production entries detectan duplicados
- **Mock data lazy + persistente** — Carga dinámica, toggle en localStorage, fechas relativas
- **Data freshness** — Dashboard re-fetcha products/variables en window focus

---

### 📋 PRIORIDADES PARA SIGUIENTE ITERACIÓN

**Nice to Have (P2):**
1. Date picker component (shadcn Calendar Popover) en vez de `<Input type="date">`
2. Sidebar mobile (hamburger menu)
3. Real-time listeners (onSnapshot) para multi-usuario
4. Mock data en más páginas (/produccion, /despachos, /facturacion)
