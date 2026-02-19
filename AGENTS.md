# Repository Guidelines

## Project Overview
**Premade Producción** — Sistema de gestión de producción, KPIs y facturación para empresas de prefabricados.
UI ultra-minimalista estilo Notion × Apple. Principio core: si el usuario tiene que pensar, fallamos.

## Project Structure & Module Organization
Este repo es un pnpm monorepo con Turborepo. La app principal vive en `apps/web` (Next.js 15 con App Router). El backend Firebase vive en `apps/firebase`. Los tipos compartidos están en `packages/types`, los componentes UI (shadcn) en `packages/ui`, y las configs de TS en `packages/typescript-config`.

```
apps/web/src/         → Dashboard Next.js
apps/firebase/src/    → Cloud Functions
packages/types/src/   → Tipos compartidos
packages/ui/src/      → Componentes UI (shadcn + Radix)
```

## Build, Test, and Development Commands
- `pnpm install` — instala dependencias (enforced via `only-allow`)
- `pnpm dev` — corre ambas apps en paralelo
- `pnpm --filter @premade/web dev` — solo el dashboard
- `pnpm --filter @premade/firebase dev` — solo Firebase emulators

## Coding Style & Naming Conventions
Biome enforces two-space, space-indented TypeScript/JS con ES5 trailing commas y sorted imports. Usar componentes funcionales con hooks. Variables y funciones en camelCase. Componentes en PascalCase. Archivos de componentes en PascalCase, utilidades en kebab-case.

---

## UI Design System

### ⚠️ PRINCIPIO #1: CERO FRICCIÓN
Si una persona con bajo conocimiento técnico tiene que detenerse a pensar cómo usar algo, **es un bug de diseño**. Todo debe ser obvio, con labels claros, acciones prominentes, y feedback inmediato.

### Tipografía
**SF Pro** como font principal (local font files).
```
Títulos de página:    text-2xl font-semibold tracking-tight
Títulos de card:      text-xl font-semibold
Descripciones:        text-sm font-semibold text-gray-500
Body texto:           text-sm
Labels de input:      text-xs font-medium
Badge:                text-xs font-medium
KPI valor:            text-2xl font-semibold (o text-3xl para énfasis)
KPI label:            text-sm font-semibold text-gray-500
```

### Paleta de Colores
```css
--background: #f5f5f7     /* Apple light grey — fondo global */
--card: #ffffff            /* Cards, sidebar, modals */
--foreground: #1a1a1a      /* Texto principal */
--muted-foreground: #666   /* Texto secundario */
--border: #e5e7eb          /* Bordes sutiles */
--gris: #f4f4f4            /* Input variant gris, hover states */
--gris-suave: #666666      /* Texto terciario */
```

Solo se usa tema claro. **NO dark mode.**

### Spacing & Layout
```
Gap entre cards:      gap-4
Padding de página:    px-6 py-6
Padding de card:      px-4 py-4 o px-6 py-4
Padding de tabla:     p-2 (celdas)
Border radius:        rounded-2xl (cards), rounded-xl (tablas header), rounded-lg (inputs), rounded-full (badges, botón gris)
```

### Sidebar
- `w-64 bg-white rounded-2xl shadow-sm border` fijo a la izquierda
- Items con `Button variant="ghost"` + iconos Lucide
- Active state: `bg-accent font-semibold`
- Logo arriba, usuario abajo
- Hidden en mobile, visible desde `md:`

### Cards (KPI)
```tsx
<Card>
  <CardContent className="pt-4">
    <p className="text-sm font-semibold text-gray-500">Label del KPI</p>
    <p className="text-2xl font-semibold">42</p>
  </CardContent>
</Card>
```
Grid: `grid grid-cols-2 md:grid-cols-4 gap-4`

### Tablas
Usar `@tanstack/react-table` con componentes shadcn `Table`.
- Header: `bg-gris rounded-xl` con `text-foreground font-medium`
- Rows: `hover:bg-muted/50 border-b`
- Celdas: `p-2 whitespace-nowrap text-sm`
- Siempre incluir búsqueda y filtros relevantes arriba

### Botones
| Variante | Uso |
|----------|-----|
| `default` (negro) | Acción principal ("Guardar", "Crear") |
| `outline` | Acción secundaria ("Cancelar", "Configurar") |
| `ghost` | Sidebar items, acciones terciarias |
| `gris` | Filtros, tags, acciones contextuales |
| `destructive` | Eliminar (siempre con confirmación) |

### Inputs
Preferir `variant="gris"` para formularios dentro de cards/drawers:
```tsx
<Input variant="gris" placeholder="Nombre del proyecto" />
```

### Toasts
Sonner. Mensajes cortos en español:
```typescript
toast.success("Producción registrada");
toast.error("Error al guardar");
```

### Loading States
- `<Skeleton>` para cards y tablas durante carga
- `disabled` + spinner en botones durante submit
- Nunca dejar la pantalla en blanco

### Empty States
```tsx
<Empty>
  <EmptyHeader>
    <EmptyIcon><IconPlus /></EmptyIcon>
    <EmptyTitle>Sin proyectos</EmptyTitle>
    <EmptyDescription>Crea tu primer proyecto para comenzar</EmptyDescription>
  </EmptyHeader>
  <EmptyActions>
    <Button>Crear proyecto</Button>
  </EmptyActions>
</Empty>
```

### Drawers (Ingreso de datos)
Usar `<Drawer>` (vaul) para ingresos de producción y despacho.
Siempre abre desde la derecha. Ancho máximo `max-w-[28rem]`.
Botón de guardar al fondo. Botón cerrar (✕) arriba a la derecha.

### Dialogs
Usar `<Dialog>` para confirmaciones y CRUD simples (crear cuadrilla, editar nombre).
Siempre con título, descripción, y botones "Cancelar" / "Confirmar".

---

## Auth System

### ⚠️ NO hay registro público
Los usuarios se crean **manualmente** en Firebase Auth (consola o script CLI).
La app solo tiene pantalla de login (email + contraseña).

### AuthContext
```typescript
interface AuthContextType {
  user: User | null;     // Firebase User object
  loading: boolean;      // true mientras verifica auth
}
```

### AuthGuard
Cualquier ruta bajo `/dash/*` está protegida. Si no hay user → redirect `/login`.

### Login
- Email + contraseña. Sin Google, sin signup, sin "olvidé contraseña".
- Card blanca centrada en fondo `bg-[#f5f5f7]`.
- Error: toast con "Email o contraseña incorrectos".

---

## Data Architecture

### Firestore Collections
```
projects/{projectId}                              → Metadata del proyecto
projects/{projectId}/products/{productId}         → Productos/casas del proyecto
projects/{projectId}/products/{productId}/variables/{variableId}  → Variables/paneles
productionEntries/{entryId}                       → Registros de producción diaria
dispatchEntries/{entryId}                         → Registros de despacho
crews/{crewId}                                    → Cuadrillas de trabajo
billingEntries/{entryId}                          → Facturación/pagos
```

### API Pattern
```typescript
// Dashboard → Firebase (httpsCallable)
import { functions } from "@/lib/firebase/client";
import { httpsCallable } from "firebase/functions";

const createProject = httpsCallable(functions, "createProject");
const result = await createProject({ name, code, startDate, deliveryDate });
```

### FunctionResponse Pattern
```typescript
// Firebase SIEMPRE retorna FunctionResponse<T>
type FunctionResponse<T> = {
  data: T | null;
  error: string | null;
};

// Dashboard accede a .data.data
const result = await createProject(payload);
const response = result.data; // FunctionResponse wrapper
if (response.error) {
  toast.error(response.error);
  return;
}
const project = response.data;
```

---

## State Management (Zustand)

### Project Store
```typescript
interface ProjectStore {
  // Data
  projects: Project[];
  selectedProject: Project | null;
  products: Product[];
  productionEntries: ProductionEntry[];
  dispatchEntries: DispatchEntry[];

  // Loading
  loading: boolean;

  // Actions
  fetchProjects: () => Promise<void>;
  selectProject: (projectId: string) => void;
  fetchProjectData: (projectId: string) => Promise<void>;
  addProductionEntry: (entry: Omit<ProductionEntry, "id">) => Promise<void>;
  addDispatchEntry: (entry: Omit<DispatchEntry, "id">) => Promise<void>;
}
```

---

## KPI Calculations

### Casas Equivalentes
Un "casa equivalente" = todos los paneles requeridos para una casa completa.
```
casasEquivalentes = min(panelProducido / panelRequerido) para cada panel
```

### Producción por Período
```typescript
// Filtrar productionEntries por rango de fecha
const hoy = entries.filter(e => e.date === today);
const semanaActual = entries.filter(e => isThisWeek(e.date));
const mesActual = entries.filter(e => isThisMonth(e.date));
const semanaAnterior = entries.filter(e => isLastWeek(e.date));
const mesAnterior = entries.filter(e => isLastMonth(e.date));
```

### Stock
```
stockPorPanel = totalProducido - totalDespachado
```

### Porcentaje Completado
```
porcentaje = (totalProducido / (requeridoPorCasa × cantidadCasas)) × 100
```

### Valor Producido
```
valorPrefabricado = Σ (costoUnitario × cantidadProducida) por panel
```

---

## Firebase Cloud Functions

### Structure
```
apps/firebase/src/functions/
├── projects/     → CRUD proyectos
├── production/   → Registrar producción, consultar
├── dispatch/     → Registrar despachos
├── crews/        → CRUD cuadrillas
└── billing/      → CRUD facturación, cálculos
```

### Function Naming
```typescript
// src/index.ts
export { createProject, getProjects, updateProject, deleteProject } from "./functions/projects/index.js";
export { addProductionEntry, getProductionEntries } from "./functions/production/index.js";
export { addDispatchEntry, getDispatchEntries } from "./functions/dispatch/index.js";
export { createCrew, getCrews, updateCrew } from "./functions/crews/index.js";
export { createBillingEntry, getBillingEntries, updateBillingEntry } from "./functions/billing/index.js";
```

### Config
```typescript
// src/lib/config.ts
export const isEmulator = process.env.FUNCTIONS_EMULATOR === "true";
export const REGION = "us-central1";
```

---

## Currency Format

### Solo CLP (Pesos Chilenos)
```typescript
export function formatCLP(amount: number): string {
  if (amount === 0) return "$0";
  return `$${amount.toLocaleString("es-CL")}`;
}

// Uso:
formatCLP(67317)   // → "$67.317"
formatCLP(2380496) // → "$2.380.496"
```

---

## Date Handling

### Formato de display
```typescript
// Fechas se almacenan como ISO strings "2026-01-05"
// Se muestran como "05/01/2026" o "05 ene 2026"

import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

format(parseISO("2026-01-05"), "dd/MM/yyyy")           // → "05/01/2026"
format(parseISO("2026-01-05"), "dd MMM yyyy", { locale: es }) // → "05 ene 2026"
```

---

## Commit & Branch Guidelines

Commit messages: lower-case, present-tense summaries.
Prefijos Conventional Commits cuando el scope es claro:
```
feat(projects): add production entry drawer
fix(kpis): correct stock calculation
refactor(ui): extract stat card component
```

Branch names: `{type}/{scope}/{description}`
```
feat/projects/create-form
feat/production/daily-entry
fix/kpis/stock-calc
```

---

## Testing (Pendiente)
No hay test suite aún. Cuando se introduzca:
- Vitest para unit tests
- Testing Library para componentes
- Archivos `*.test.ts(x)` al lado del código
- Script `test` en turbo.json

---

## Key Patterns & Rules

### ⚠️ NO complicar
- Si una feature se puede hacer con 50 líneas, NO hacerla con 200
- Preferir soluciones simples sobre arquitecturas elaboradas
- Si dudas entre "flexible/complejo" vs "simple/hardcoded", elegir simple

### Español en UI, Inglés en código
- Labels, tooltips, toasts, placeholders → **Español**
- Variables, funciones, tipos, comentarios de código → **Inglés**

### NUNCA
- ❌ `max-w-sm`, `max-w-md`, `max-w-lg` → usar valores numéricos (`max-w-96`, `max-w-[40rem]`)
- ❌ Breakpoints default de Tailwind (`sm:`, `md:`, `lg:`) → usar `md:` solo para sidebar responsivo
- ❌ Dark mode (no existe en este proyecto)
- ❌ Google Auth, signup, forgot password
- ❌ Nested component definitions (Biome error)
- ❌ `any` sin necesidad (Biome warn)
- ❌ Unused imports/variables (Biome error)

### SIEMPRE
- ✅ `cursor-pointer` en elementos clickeables
- ✅ Loading states (Skeleton) mientras carga data
- ✅ Empty states cuando no hay data
- ✅ Toast de feedback después de acciones (crear, eliminar, error)
- ✅ Confirmación antes de eliminar (Dialog)
- ✅ `transition-colors` o `transition-all duration-300` en hover states
