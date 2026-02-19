# PROJECT PLAN — Premade Producción

## Resumen
Sistema de gestión de producción para empresa de casas prefabricadas.
Registrar producción diaria por cuadrilla, calcular KPIs de avance y stock, generar informes de facturación.

---

## Stack Tecnológico

| Herramienta | Versión | Uso |
|-------------|---------|-----|
| Next.js | 15 (App Router + Turbopack) | Dashboard web |
| Tailwind CSS | 4 | Estilos |
| shadcn/ui | latest | Componentes UI (Radix + Tailwind) |
| Zustand | 5 | State management |
| @tanstack/react-table | 8 | Tablas con sort, filtro, search |
| Recharts | 2 | Gráficos |
| Firebase | 11 | Auth, Firestore, Functions |
| Lucide + @tabler/icons-react | latest | Íconos |
| Sonner | latest | Toasts |
| Motion | 12 | Animaciones |
| date-fns | latest | Formateo de fechas |
| Biome | latest | Linter + formatter |
| pnpm | 9 | Package manager |
| Turborepo | latest | Monorepo build system |

---

## Modelo de Datos (Firestore)

### `projects/{projectId}`
```typescript
interface Project {
  id: string;
  name: string;                    // "Casas Condominio Valparaíso"
  code: string;                    // "CVP-01"
  client: string;                  // "Constructora Norte"
  status: "active" | "paused" | "completed";
  totalHouses: number;             // 50 casas a entregar
  startDate: string;               // "2026-01-15"
  targetEndDate: string;           // "2026-06-30"
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

### `projects/{projectId}/products/{productId}`
Un product = un tipo de casa / modelo.
```typescript
interface Product {
  id: string;
  name: string;            // "Casa Modelo A"
  code: string;            // "MOD-A"
  quantity: number;         // 25 unidades a construir
  status: "active" | "completed";
  createdAt: Timestamp;
}
```

### `projects/{projectId}/products/{productId}/variables/{variableId}`
Una variable = un tipo de panel que compone esa casa.
```typescript
interface Variable {
  id: string;
  name: string;                  // "Panel Muro 2.4m"
  code: string;                  // "PM-24"
  requiredPerUnit: number;       // 8 paneles por casa
  unitCost: number;              // $45.000 CLP costo unitario
  unit: string;                  // "panel" | "pieza" | "metro"
  createdAt: Timestamp;
}
```

### `productionEntries/{entryId}`
Registro diario: "la cuadrilla X produjo Y paneles del tipo Z".
```typescript
interface ProductionEntry {
  id: string;
  projectId: string;
  productId: string;
  variableId: string;
  crewId: string;
  date: string;                // "2026-01-20"
  quantity: number;            // 12 paneles producidos
  notes?: string;
  createdBy: string;           // userId
  createdAt: Timestamp;
}
```

### `dispatchEntries/{entryId}`
Registro de despacho: "se enviaron X paneles a obra".
```typescript
interface DispatchEntry {
  id: string;
  projectId: string;
  productId: string;
  variableId: string;
  date: string;
  quantity: number;
  destination?: string;       // "Obra Valparaíso lote 3"
  notes?: string;
  createdBy: string;
  createdAt: Timestamp;
}
```

### `crews/{crewId}`
```typescript
interface Crew {
  id: string;
  name: string;              // "Cuadrilla A"
  members: number;           // 5 integrantes
  status: "active" | "inactive";
  createdAt: Timestamp;
}
```

### `billingEntries/{entryId}`
Para facturación: "la cuadrilla X cobró $Y por producir Z paneles".
```typescript
interface BillingEntry {
  id: string;
  projectId: string;
  crewId: string;
  period: string;             // "2026-01" (mes)
  items: BillingItem[];
  totalAmount: number;        // CLP
  status: "draft" | "approved" | "paid";
  createdBy: string;
  createdAt: Timestamp;
}

interface BillingItem {
  variableId: string;
  variableName: string;
  quantity: number;
  unitCost: number;
  subtotal: number;
}
```

---

## KPIs Principales

| KPI | Cómo se calcula |
|-----|-----------------|
| **Producido total (por variable)** | `SUM(productionEntries.quantity) WHERE variableId = X` |
| **Despachado total (por variable)** | `SUM(dispatchEntries.quantity) WHERE variableId = X` |
| **Stock (por variable)** | `producido - despachado` |
| **Casas equivalentes producidas** | `MIN(producido[var] / requiredPerUnit[var])` por producto |
| **% Completado (producto)** | `(casasEquivalentes / product.quantity) × 100` |
| **% Completado (proyecto)** | Promedio ponderado de % completado de todos los products |
| **Valor producido (CLP)** | `SUM(producido[var] × unitCost[var])` |
| **Producción hoy** | Entries con `date === hoy` |
| **Producción semana** | Entries con `date >= lunesActual` |

---

## Fases de Desarrollo

### FASE 0 — Setup del monorepo (1 día)

**Resultado:** Monorepo corriendo con dashboard vacío y Firebase emulators.

```
Paso a paso:
1. Crear estructura de carpetas del monorepo
   - pnpm-workspace.yaml con ["apps/*", "packages/*"]
   - turbo.json con pipeline dev/build/lint
   - biome.json en la raíz
   - tsconfig.json base en la raíz

2. packages/typescript-config
   - base.json, nextjs.json, library.json (copiar de WebGo)

3. packages/types
   - package.json con name "@premade/types"
   - tsconfig.json extends library.json
   - src/index.ts (vacío por ahora)
   - Subfolders: projects/, products/, production/, dispatch/, crews/, billing/

4. packages/ui
   - Inicializar con `npx shadcn@latest init`
   - Mover globals.css del repo root a packages/ui/src/styles/globals.css
   - Instalar componentes: button, input, select, table, card, badge, dialog,
     drawer, progress, dropdown-menu, separator, skeleton, label, tabs, tooltip
   - Configurar variantes custom en button.tsx (gris, negro)
   - Configurar variantes custom en input.tsx (gris)
   - Configurar variantes custom en select.tsx (gris trigger)

5. apps/web
   - `npx create-next-app@latest` con App Router + Turbopack + Tailwind
   - Configurar next.config.mjs con transpilePackages: ["@premade/ui", "@premade/types"]
   - Importar globals.css de @premade/ui
   - Configurar SF Pro font (archivos .woff2 en public/fonts/)
   - Layout raíz con sfPro variable + metadata configurada
   - Pagina temporal con "Hello Premade" para verificar setup

6. apps/firebase
   - `firebase init` con Auth + Firestore + Functions (TypeScript)
   - tsconfig.json para Node + ES Modules
   - apps/firebase/src/lib/firebase.ts (Admin SDK init)
   - apps/firebase/src/lib/config.ts (detección emulator)
   - apps/firebase/src/index.ts (vacío)

7. Firebase client en dashboard
   - apps/web/src/lib/firebase/client.ts (initializeApp + auto emulators)

8. Verificar: `pnpm dev` arranca dashboard + emulators sin errores
```

### FASE 1 — Auth (0.5 días)

**Resultado:** Login funcional con email+password. Página protegida.

```
Paso a paso:
1. apps/web/src/lib/AuthContext.tsx
   - createContext con { user, loading }
   - onAuthStateChanged listener
   - Proveer en el layout raíz

2. apps/web/src/app/(auth)/login/page.tsx
   - Fondo bg-[#f5f5f7]
   - Card centrada max-w-[24rem] bg-white rounded-xl p-6 shadow-sm
   - Form con email + password fields (inputs h-9 bg-gray-50 rounded-lg)
   - Botón negro w-full h-9 "Iniciar sesión"
   - signInWithEmailAndPassword al submit
   - Redirect a /dash si ya autenticado

3. apps/web/src/app/(main)/dash/layout.tsx
   - Proteger: si no user && !loading → redirect /login
   - Skeleton mientras loading
   - Renderizar DashboardLayout

4. apps/web/src/components/DashboardLayout.tsx
   - Layout exacto del AGENTS.md (sidebar + content area)

5. apps/web/src/components/Sidebar.tsx
   - Items: Proyectos, Cuadrillas, Producción, Despachos, Facturación, KPIs
   - Active state con pathname matching
   - NavUser al fondo con email + botón logout

6. apps/web/src/app/(main)/dash/page.tsx
   - Redirect a /dash/proyectos
```

### FASE 2 — CRUD Proyectos (1 día)

**Resultado:** Lista, crear, editar, pausar/activar proyectos.

```
Paso a paso:
1. packages/types/src/projects/index.ts
   - Interfaces: Project, CreateProjectRequest, UpdateProjectRequest

2. apps/firebase/src/functions/projects/
   - handlers.ts: createProject, getProjects, updateProject
   - schemas.ts: Zod validation
   - index.ts: onCall exports
   - createProject: valida campos → crea doc → retorna FunctionResponse<Project>
   - getProjects: lista todos, ordenados por createdAt desc
   - updateProject: merge parcial

3. apps/web/src/app/(main)/dash/proyectos/page.tsx
   - Título "Proyectos" text-2xl font-semibold + Button "Crear proyecto"
   - Tabla simple con: nombre, código, cliente, estado (Badge), casas, acciones
   - bg-gris rounded-xl en header
   - hover:bg-gray-100/50 en filas
   - DropdownMenu acciones: Editar, Pausar/Activar
   - Empty state si no hay proyectos

4. apps/web/src/app/(main)/dash/proyectos/_components/ProyectoDrawer.tsx
   - Drawer right, max-w-[28rem]
   - Campos: nombre, código, cliente, totalHouses, startDate, targetEndDate
   - Todos los inputs variant="gris"
   - Labels text-xs font-semibold text-gray-600
   - Modo crear y editar (misma form, distintas actions)
```

### FASE 3 — CRUD Productos + Variables (1.5 días)

**Resultado:** Dentro de un proyecto, gestionar modelos de casas y sus paneles requeridos.

```
Paso a paso:
1. packages/types/src/products/index.ts
   - Interfaces: Product, Variable, CreateProductRequest, CreateVariableRequest

2. apps/firebase/src/functions/products/
   - createProduct, getProductsByProject, updateProduct
   - createVariable, getVariablesByProduct, updateVariable, deleteVariable

3. apps/web/src/app/(main)/dash/proyectos/[projectId]/page.tsx
   - Header: nombre del proyecto + badge de estado + breadcrumb
   - Grid de KPIs del proyecto (4 cards)
   - Tabs: "Productos" | "Producción" | "Despachos"
   - Tab Productos: tabla de productos (modelos de casa)
   - Al click en un producto → expandir o navegar a detalle

4. apps/web/src/app/(main)/dash/proyectos/[projectId]/productos/[productId]/page.tsx
   - Detalle del producto: nombre, código, cantidad
   - Tabla de Variables (paneles):
     | Panel | Código | Req/casa | Costo unit. | Total requerido |
   - Drawer para crear/editar variables
   - Cálculo: totalRequerido = requiredPerUnit × product.quantity
```

### FASE 4 — CRUD Cuadrillas (0.5 días)

**Resultado:** ABM de cuadrillas de trabajo.

```
Paso a paso:
1. packages/types/src/crews/index.ts

2. apps/firebase/src/functions/crews/
   - createCrew, getCrews, updateCrew, deleteCrew

3. apps/web/src/app/(main)/dash/cuadrillas/page.tsx
   - Tabla simple: nombre, miembros, estado, acciones
   - Dialog para crear/editar (no un drawer, es formulario corto)
   - Confirmar antes de eliminar
```

### FASE 5 — Registro de Producción (2 días)

**Resultado:** Ingreso diario de producción. KPIs de producción funcionando.

```
Paso a paso:
1. packages/types/src/production/index.ts
   - ProductionEntry, CreateProductionEntryRequest

2. apps/firebase/src/functions/production/
   - createProductionEntry, getProductionEntries (filtros: project, date range, crew)
   - bulkCreateProductionEntries (múltiples variables de una sola vez)

3. apps/web/src/app/(main)/dash/produccion/page.tsx
   - Filtros arriba: Select proyecto, rango de fecha (date pickers)
   - KPIs: producción hoy, producción semana, total acumulado
   - Tabla con @tanstack/react-table:
     | Fecha | Proyecto | Producto | Variable | Cuadrilla | Cantidad |
   - Sort por fecha desc por defecto
   - Search por proyecto/producto/variable

4. apps/web/src/app/(main)/dash/produccion/_components/ProduccionDrawer.tsx
   - Drawer right: selects cascading
     1. Seleccionar proyecto → carga sus productos
     2. Seleccionar producto → carga sus variables
     3. Seleccionar cuadrilla
     4. Fecha (default hoy)
     5. Cantidad
     6. Notas opcionales
   - Opción "múltiples variables": render N filas (variable + cantidad) en la misma form
```

### FASE 6 — Registro de Despachos (1 día)

**Resultado:** Ingreso de despachos. Cálculo de stock funcionando.

```
Paso a paso:
1. packages/types/src/dispatch/index.ts

2. apps/firebase/src/functions/dispatch/
   - createDispatchEntry, getDispatchEntries

3. apps/web/src/app/(main)/dash/despachos/page.tsx
   - Misma estructura que producción (filtros + tabla)
   - Columna extra: "Destino"
   - KPIs: despachado hoy, despachado semana, total acumulado

4. Drawer similar al de producción
```

### FASE 7 — Dashboard de KPIs (2 días)

**Resultado:** Vista completa de KPIs de un proyecto.

```
Paso a paso:
1. apps/web/src/app/(main)/dash/kpis/page.tsx
   - Select de proyecto arriba
   - Grid de KPI cards principales:
     • Casas equivalentes producidas / total
     • % Completado global
     • Valor producido (CLP)
     • Producción esta semana
   - Tabla de stock por variable:
     | Variable | Producido | Despachado | Stock | % Avance |
   - Gráfico Recharts:
     BarChart de producción por semana
     LineChart de producción acumulada vs objetivo
   - Progress bars por producto/modelo (% completado)

2. apps/web/src/lib/kpi-calculations.ts
   - Funciones puras para cada KPI
   - calculateEquivalentHouses(produced, required)
   - calculateStock(produced, dispatched)
   - calculateCompletionPercentage(produced, required)
   - calculateProductionValue(entries, variables)
```

### FASE 8 — Facturación (2 días)

**Resultado:** Generación de informes de facturación por cuadrilla.

```
Paso a paso:
1. packages/types/src/billing/index.ts

2. apps/firebase/src/functions/billing/
   - generateBillingReport (calcula automáticamente desde productionEntries)
   - getBillingEntries, updateBillingStatus

3. apps/web/src/app/(main)/dash/facturacion/page.tsx
   - Filtros: proyecto, cuadrilla, período (mes/año)
   - Botón "Generar informe" → calcula y muestra billing
   - Tabla con detalle:
     | Variable | Cantidad | Costo unit. | Subtotal |
   - Total al fondo
   - Badge estado: Borrador / Aprobado / Pagado
   - Dropdown: Aprobar, Marcar pagado

4. Exportar a PDF/Excel (librerías: jspdf + xlsx, o html2canvas)
```

### FASE 9 — Polish & Deploy (1 día)

```
Paso a paso:
1. Skeleton loading en TODAS las páginas
2. Empty states en TODAS las tablas
3. Confirmar antes de eliminar en TODOS los cruds
4. Toast feedback en TODAS las acciones
5. Responsive: sidebar collapse en mobile (hamburger menu)
6. Deploy Firebase Functions a producción
7. Deploy Next.js a Vercel
8. Seed data: crear 1 proyecto con 2 modelos, 5-6 variables, 2 cuadrillas
```

---

## Navegación del Sidebar

```
📁 Proyectos         /dash/proyectos
👷 Cuadrillas         /dash/cuadrillas
🔨 Producción         /dash/produccion
🚚 Despachos          /dash/despachos
📊 KPIs               /dash/kpis
💰 Facturación        /dash/facturacion
```

---

## Páginas y sus Componentes

| Ruta | Descripción | Componentes clave |
|------|-------------|-------------------|
| `/login` | Login email+pass | Form, Input, Button |
| `/dash/proyectos` | Lista proyectos | Table, Badge, ProyectoDrawer |
| `/dash/proyectos/[id]` | Detalle proyecto | Tabs, KPI Cards, ProductTable |
| `/dash/proyectos/[id]/productos/[id]` | Detalle producto | VariableTable, Drawer |
| `/dash/cuadrillas` | CRUD cuadrillas | Table, Dialog |
| `/dash/produccion` | Registros producción | DataTable (tanstack), Drawer, Filters |
| `/dash/despachos` | Registros despacho | DataTable (tanstack), Drawer, Filters |
| `/dash/kpis` | Dashboard KPIs | KPI Cards, Progress, Charts (Recharts) |
| `/dash/facturacion` | Facturación | Table, Filters, Badge, Export |

---

## Consideraciones Técnicas

### Firestore Indexes
Se necesitarán compound indexes para queries frecuentes:
- `productionEntries`: projectId + date (desc)
- `dispatchEntries`: projectId + date (desc)
- `billingEntries`: projectId + crewId + period

### Seguridad
- Firestore rules: solo usuarios autenticados pueden leer/escribir
- No necesitamos per-user scoping (todos los usuarios autenticados comparten data)
- Si en el futuro se necesita multitenancy, agregar `organizationId` a todo

### Performance
- Paginar productionEntries y dispatchEntries (> 1000 registros)
- Cachear cálculos de KPIs en el store cuando no cambien los datos
- Usar `useMemo` en cálculos pesados de tablas

---

## Estimación Total

| Fase | Tiempo estimado |
|------|-----------------|
| 0. Setup monorepo | 1 día |
| 1. Auth | 0.5 días |
| 2. Proyectos | 1 día |
| 3. Productos + Variables | 1.5 días |
| 4. Cuadrillas | 0.5 días |
| 5. Producción | 2 días |
| 6. Despachos | 1 día |
| 7. KPIs Dashboard | 2 días |
| 8. Facturación | 2 días |
| 9. Polish + Deploy | 1 día |
| **Total** | **~12.5 días** |
