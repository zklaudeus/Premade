# Premade Producción — Plan de Proyecto

## Visión General

Sistema de gestión de producción, KPIs y facturación para empresas de prefabricados y manufactura.
UI ultra-minimalista estilo **Notion × Apple**. Tipografía SF Pro. Fondo `#f5f5f7`.
**Principio core:** Si el usuario tiene que pensar, fallamos. Todo debe ser obvio.

---

## Stack Tecnológico

| Capa | Tecnología | Versión |
|------|-----------|---------|
| Framework | Next.js (App Router + Turbopack) | 15.x |
| UI | Tailwind CSS 4 + shadcn/ui (Radix) | latest |
| State | Zustand | 5.x |
| Tables | @tanstack/react-table | 8.x |
| Charts | Recharts | 2.x |
| Auth/DB | Firebase (Auth + Firestore + Functions) | 11.x |
| Icons | Lucide React + @tabler/icons-react | latest |
| Toasts | Sonner | latest |
| Animations | Motion (framer-motion) | 12.x |
| Linting | Biome | latest |
| Package Manager | pnpm | latest |
| Monorepo | Turborepo | latest |
| Language | TypeScript strict | 5.x |

---

## Estructura del Monorepo

```
premade-produccion/
├── AGENTS.md                      # Reglas para AI agents
├── PROJECT_PLAN.md                # Este archivo
├── biome.json                     # Linting/formatting
├── package.json                   # Root workspace
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.json
│
├── apps/
│   ├── web/                       # Next.js dashboard
│   │   ├── package.json
│   │   ├── next.config.mjs
│   │   ├── tsconfig.json
│   │   ├── postcss.config.mjs
│   │   ├── public/
│   │   │   └── fonts/             # SF Pro font files
│   │   └── src/
│   │       ├── app/
│   │       │   ├── layout.tsx     # Root layout (font + providers)
│   │       │   ├── page.tsx       # Redirect → /auth or /dash
│   │       │   ├── (auth)/
│   │       │   │   └── login/
│   │       │   │       └── page.tsx
│   │       │   └── (main)/
│   │       │       └── dash/
│   │       │           ├── layout.tsx          # Sidebar + content
│   │       │           ├── page.tsx            # Dashboard home (proyectos)
│   │       │           ├── _components/
│   │       │           │   ├── Sidebar.tsx
│   │       │           │   └── DashboardLayout.tsx
│   │       │           ├── proyectos/
│   │       │           │   ├── page.tsx        # Lista de proyectos
│   │       │           │   ├── nuevo/
│   │       │           │   │   └── page.tsx    # Crear proyecto
│   │       │           │   └── [projectId]/
│   │       │           │       ├── page.tsx    # Vista proyecto (KPIs + tabla)
│   │       │           │       ├── _components/
│   │       │           │       │   ├── ProjectHeader.tsx
│   │       │           │       │   ├── ProjectKPIs.tsx
│   │       │           │       │   ├── ProductsTable.tsx
│   │       │           │       │   ├── DailyEntryDrawer.tsx
│   │       │           │       │   ├── ProductionEntry.tsx
│   │       │           │       │   ├── DispatchEntry.tsx
│   │       │           │       │   ├── CalendarView.tsx
│   │       │           │       │   └── TableView.tsx
│   │       │           │       ├── productos/
│   │       │           │       │   └── [productId]/
│   │       │           │       │       └── page.tsx  # Detalle producto
│   │       │           │       └── configurar/
│   │       │           │           └── page.tsx      # Editar proyecto
│   │       │           ├── cuadrillas/
│   │       │           │   └── page.tsx        # Gestión de cuadrillas
│   │       │           └── facturacion/
│   │       │               └── page.tsx        # Facturación simple
│   │       ├── components/
│   │       │   ├── providers.tsx   # React providers
│   │       │   └── auth-guard.tsx  # Route protection
│   │       ├── hooks/
│   │       │   ├── useAuth.ts
│   │       │   └── useProject.ts
│   │       ├── lib/
│   │       │   ├── firebase/
│   │       │   │   └── client.ts   # Firebase client init
│   │       │   └── utils.ts
│   │       ├── stores/
│   │       │   └── project-store.ts  # Zustand store
│   │       └── types/
│   │           └── index.ts
│   │
│   └── firebase/                  # Firebase backend
│       ├── package.json
│       ├── firebase.json
│       ├── firestore.rules
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts           # Export all functions
│           ├── lib/
│           │   ├── firebase.ts    # Admin SDK init
│           │   └── config.ts      # Environment config
│           └── functions/
│               ├── projects/
│               │   ├── handlers.ts
│               │   └── index.ts
│               ├── production/
│               │   ├── handlers.ts
│               │   └── index.ts
│               ├── dispatch/
│               │   ├── handlers.ts
│               │   └── index.ts
│               └── billing/
│                   ├── handlers.ts
│                   └── index.ts
│
└── packages/
    ├── types/                     # Shared TypeScript types
    │   ├── package.json
    │   ├── tsconfig.json
    │   └── src/
    │       ├── index.ts
    │       ├── projects.ts
    │       ├── products.ts
    │       ├── production.ts
    │       ├── dispatch.ts
    │       ├── crews.ts
    │       ├── billing.ts
    │       └── users.ts
    ├── ui/                        # shadcn components (copied from WebGo)
    │   ├── package.json
    │   ├── components.json
    │   ├── tsconfig.json
    │   ├── postcss.config.mjs
    │   └── src/
    │       ├── components/        # shadcn primitives
    │       ├── hooks/
    │       ├── lib/
    │       │   └── utils.ts       # cn() helper
    │       └── styles/
    │           └── globals.css    # Tailwind + CSS variables
    └── typescript-config/
        ├── base.json
        ├── nextjs.json
        └── package.json
```

---

## Paso a Paso de Implementación

### FASE 0 — Scaffolding (Día 1)

#### 0.1 Inicializar monorepo
```bash
mkdir premade-produccion && cd premade-produccion
git init
pnpm init
```

#### 0.2 Configurar pnpm workspace
```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
```

#### 0.3 Copiar configs base de WebGo
- `biome.json` → copiar exacto (mismas reglas)
- `turbo.json` → simplificar (solo `build`, `dev`, `lint`)
- `tsconfig.json` → base config
- `packages/typescript-config/` → copiar `base.json`, `nextjs.json`

#### 0.4 Crear `packages/ui`
Copiar de WebGo los componentes necesarios:
- `button.tsx`, `input.tsx`, `label.tsx`, `card.tsx`, `table.tsx`
- `badge.tsx`, `skeleton.tsx`, `separator.tsx`, `tabs.tsx`
- `dialog.tsx`, `drawer.tsx`, `dropdown-menu.tsx`, `select.tsx`
- `chart.tsx`, `calendar.tsx`, `progress.tsx`, `tooltip.tsx`
- `sonner.tsx` (toasts), `form.tsx`, `empty.tsx`
- `lib/utils.ts` (cn helper)
- `styles/globals.css` (CSS variables — misma paleta neutral)

#### 0.5 Crear `packages/types`
Definir tipos base (ver sección Modelo de Datos).

#### 0.6 Crear `apps/web` (Next.js)
```bash
pnpm create next-app apps/web --typescript --tailwind --app --src-dir
```
- Configurar SF Pro como font (local font files)
- Copiar `postcss.config.mjs`
- Setup Firebase client SDK

#### 0.7 Crear `apps/firebase`
- `firebase init` → Firestore + Functions + Auth + Emulators
- Configurar TypeScript functions

---

### FASE 1 — Auth (Día 1-2)

#### Estrategia: Firebase Auth — Solo usuarios pre-autorizados

**No hay signup público.** Los usuarios se crean manualmente:
1. Desde la consola de Firebase Authentication → "Add user"
2. O via un script CLI que invoca `admin.auth().createUser()`
3. O via variable de entorno con emails autorizados (para dev)

#### 1.1 Login page (`/login`)
- Email + contraseña solamente
- Sin Google Auth, sin "Olvidé contraseña", sin "Registrarse"
- UI: card blanca centrada, logo arriba, 2 inputs, 1 botón
- Fondo `bg-[#f5f5f7]`
- Toast de error con Sonner si credenciales inválidas

```tsx
// Simplificado del LoginForm de WebGo:
// - Remover Google Auth
// - Remover "Olvidé contraseña"
// - Remover link a registro
// - Mantener: email input, password input, submit button
```

#### 1.2 AuthContext
```tsx
// apps/web/src/lib/AuthContext.tsx
// Simplificado: solo user, loading, NO userData/plan/subscription
interface AuthContextType {
  user: User | null;
  loading: boolean;
}
```

#### 1.3 AuthGuard
```tsx
// apps/web/src/components/auth-guard.tsx
// Si no autenticado → redirect /login
// Si autenticado → render children
```

#### 1.4 Firebase Security Rules
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Solo usuarios autenticados
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

---

### FASE 2 — Layout & Navegación (Día 2)

#### 2.1 Root Layout
```tsx
// SF Pro font (local)
const sfPro = localFont({
  src: [
    { path: "../public/fonts/SF-Pro-Display-Regular.woff2", weight: "400" },
    { path: "../public/fonts/SF-Pro-Display-Medium.woff2", weight: "500" },
    { path: "../public/fonts/SF-Pro-Display-Semibold.woff2", weight: "600" },
    { path: "../public/fonts/SF-Pro-Display-Bold.woff2", weight: "700" },
  ],
  variable: "--font-sf-pro",
});
```

#### 2.2 Dashboard Layout
Mismo patrón que WebGo:
```
┌─────────────────────────────────────────────┐
│ min-h-screen bg-[#f5f5f7]                   │
│ ┌──────────┬───────────────────────────────┐│
│ │ Sidebar  │  Main content                 ││
│ │ w-64     │  max-w-[76rem] mx-auto        ││
│ │ white    │  px-6 py-6                    ││
│ │ rounded  │                               ││
│ │ shadow   │                               ││
│ └──────────┴───────────────────────────────┘│
└─────────────────────────────────────────────┘
```

#### 2.3 Sidebar — Secciones:
```
🏠 Proyectos         → /dash
👷 Cuadrillas         → /dash/cuadrillas
💰 Facturación        → /dash/facturacion
```

Sidebar mínimo: logo arriba, 3 items, usuario abajo.
Estilo: `bg-white rounded-2xl shadow-sm border` (mismo que WebGo).

---

### FASE 3 — Modelo de Datos & Types (Día 2-3)

#### 3.1 Proyectos
```typescript
// packages/types/src/projects.ts
export interface Project {
  id: string;
  name: string;                    // "Casas Valparaíso"
  code: string;                    // "PPTO 165"
  status: "active" | "completed" | "paused";
  startDate: string;               // ISO date
  deliveryDate: string;            // ISO date
  createdAt: string;
  updatedAt: string;
  userId: string;                  // Owner
}
```

#### 3.2 Productos (Casas)
```typescript
// packages/types/src/products.ts
export interface Product {
  id: string;
  projectId: string;
  name: string;                    // "Casa P01"
  code: string;                    // "P01"
  type: string;                    // "COSAM", "A3", "A2", etc.
  quantity: number;                // Cuántas unidades de este tipo (ej: 4 casas P01)
  status: "pending" | "in_progress" | "completed" | "dispatched";
  createdAt: string;
  updatedAt: string;
}

export interface ProductVariable {
  id: string;
  productId: string;
  projectId: string;
  name: string;                    // "Panel CO1", "Panel CO2", etc.
  code: string;                    // "CO1"
  category: string;                // "PANEL", "TABIQUE", "CASETON TECHO", "ENVIGADO PISO", "ALERO"
  requiredQuantity: number;        // Cantidad requerida por unidad de producto
  unitCost: number;                // Costo unitario en CLP
  squareMeters: number;            // m² del elemento
  requirements: Requirement[];     // Sub-trabajos necesarios
  createdAt: string;
  updatedAt: string;
}

export interface Requirement {
  id: string;
  name: string;                    // "Fabricación Panel", "Revestimiento", "Aislación"
  code: string;                    // "FAB", "REV", "AIS"
  isCompleted: boolean;
}
```

#### 3.3 Producción (Ingresos diarios)
```typescript
// packages/types/src/production.ts
export interface ProductionEntry {
  id: string;
  projectId: string;
  productId: string;
  variableId: string;              // Qué panel/elemento se produjo
  date: string;                    // ISO date — fecha de fabricación
  crewId: string;                  // Cuadrilla que lo hizo
  workType: string;                // "FABRICACION PANEL", "FABRICACION PANEL CC-EM", etc.
  quantity: number;                // Cuántos se produjeron
  createdAt: string;
  createdBy: string;               // userId
}
```

#### 3.4 Despachos
```typescript
// packages/types/src/dispatch.ts
export interface DispatchEntry {
  id: string;
  projectId: string;
  productId: string;
  date: string;                    // ISO date — fecha de despacho
  variablesDispatched: {
    variableId: string;
    quantity: number;
  }[];
  destination: string;             // "Obra", "Bodega", etc.
  notes?: string;
  createdAt: string;
  createdBy: string;
}
```

#### 3.5 Cuadrillas
```typescript
// packages/types/src/crews.ts
export interface Crew {
  id: string;
  name: string;                    // "HENJER/HUGO", "CARLOS C. / ELISEO M."
  members: string[];               // Nombres de los integrantes
  isActive: boolean;
  createdAt: string;
}
```

#### 3.6 Facturación
```typescript
// packages/types/src/billing.ts
export interface BillingEntry {
  id: string;
  projectId: string;
  crewId: string;
  date: string;                    // ISO date
  description: string;
  amount: number;                  // CLP
  squareMeters?: number;           // m² trabajados
  status: "pending" | "paid";
  createdAt: string;
}
```

#### 3.7 Firestore Collections
```
projects/{projectId}
projects/{projectId}/products/{productId}
projects/{projectId}/products/{productId}/variables/{variableId}
productionEntries/{entryId}          ← top-level, indexed by projectId + date
dispatchEntries/{entryId}            ← top-level, indexed by projectId + date
crews/{crewId}
billingEntries/{entryId}             ← top-level, indexed by projectId + crewId
```

---

### FASE 4 — Pantalla de Proyectos (Día 3-4)

#### 4.1 Lista de proyectos (`/dash`)
- Grid de cards: nombre, código, fecha entrega, % progreso
- Badge de status (`active` = verde, `completed` = gris, `paused` = amarillo)
- Botón "Nuevo proyecto" → abre `/dash/proyectos/nuevo`
- Empty state si no hay proyectos

```
┌─────────────────────────────────┐
│  Proyectos              + Nuevo │
│                                 │
│  ┌───────────┐ ┌───────────┐   │
│  │ Casas     │ │ Mirador   │   │
│  │ Valpo     │ │ del Sol   │   │
│  │ PPTO 165  │ │ PPTO 156  │   │
│  │ ████░ 72% │ │ ██░░░ 34% │   │
│  │ Entrega:  │ │ Entrega:  │   │
│  │ 15/03/26  │ │ 20/04/26  │   │
│  └───────────┘ └───────────┘   │
└─────────────────────────────────┘
```

#### 4.2 Crear proyecto (`/dash/proyectos/nuevo`)
Formulario simple de un solo paso:
- **Nombre** (text input)
- **Código** (text input, ej: "PPTO 165")
- **Fecha inicio** (date picker)
- **Fecha entrega** (date picker)
- Botón "Crear proyecto"

Al crear, redirige a la configuración del proyecto donde se agregan productos.

---

### FASE 5 — Vista de Proyecto (Día 4-7)

Esta es la pantalla principal. Al entrar a un proyecto:

#### 5.1 Header del proyecto
```
┌─────────────────────────────────────────┐
│ ← Proyectos                             │
│                                          │
│ Casas Valparaíso                         │
│ PPTO 165 · Inicio: 05/01 · Entrega: 15/03│
│                                          │
│ [Configurar]  [+ Producción]  [+ Despacho]│
└─────────────────────────────────────────┘
```

#### 5.2 KPIs (grid de stat cards)
```
┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ Casas        │ │ Casas        │ │ Stock         │ │ Producción   │
│ Producidas   │ │ Despachadas  │ │ Casas         │ │ Hoy          │
│              │ │              │ │               │ │              │
│ 16           │ │ 5            │ │ 10            │ │ 0            │
└──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘

┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ Prod. Semana │ │ Prod. Mes    │ │ Prod. Semana  │ │ Prod. Mes    │
│ Actual       │ │ Actual       │ │ Anterior      │ │ Anterior     │
│              │ │              │ │               │ │              │
│ 0            │ │ 0            │ │ 12            │ │ 48           │
└──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘
```

Patrón: grid `grid-cols-2 tablet:grid-cols-4 gap-4`
Cada card: `Card` + `CardContent`, label `text-sm text-gray-500 font-semibold`, value `text-2xl font-semibold`.

#### 5.3 Tabla de productos (Vista principal)
```
┌──────────┬────────┬──────────┬──────────┬──────────┬──────────┬────────┐
│ Panel    │ Req.   │ Producido│ Stock    │ Despa-   │ Costo    │ m²     │
│          │        │          │          │ chado    │ Unit.    │        │
├──────────┼────────┼──────────┼──────────┼──────────┼──────────┼────────┤
│ P01      │ 1      │ 19       │ 13       │ 5        │ $67.317  │ 4,14   │
│ P02      │ 1      │ 16       │ 10       │ 5        │ $50.407  │ 3,10   │
│ P03      │ 1      │ 21       │ 15       │ 5        │ $64.716  │ 3,98   │
│ ...      │        │          │          │          │          │        │
└──────────┴────────┴──────────┴──────────┴──────────┴──────────┴────────┘
```

Usar `@tanstack/react-table` con las columnas de shadcn `Table`.
Filtros: por categoría (Panel, Tabique, Casetón, Envigado, Alero), búsqueda por nombre.

#### 5.4 Vista Calendario (toggle)
- Un toggle `Tabla | Calendario` arriba de la tabla
- Calendario: vista mensual con dots indicando días con producción/despacho
- Click en día → muestra entradas de ese día en un panel lateral

#### 5.5 Ingreso de Producción (Drawer)
Botón "+ Producción" abre un Drawer lateral:

```
┌──────────────────────────────────┐
│ Registrar Producción     ✕       │
│                                  │
│ Fecha             [05/01/2026]   │
│ Cuadrilla         [Seleccionar ▼]│
│ Tipo de trabajo   [Seleccionar ▼]│
│ Tipo de casa      [Seleccionar ▼]│
│                                  │
│ Paneles producidos:              │
│ ┌────────┬──────────┐           │
│ │ Panel  │ Cantidad │           │
│ ├────────┼──────────┤           │
│ │ CO1    │ [4    ]  │           │
│ │ CO2    │ [4    ]  │           │
│ │ CO3    │ [2    ]  │           │
│ │ + Agregar panel    │           │
│ └────────┴──────────┘           │
│                                  │
│        [Guardar producción]      │
└──────────────────────────────────┘
```

- Selects con los datos del proyecto (cuadrillas, tipos de casa, paneles)
- Input numérico para cantidad por panel
- Poder agregar múltiples paneles en un solo registro
- Validación: no permitir cantidades negativas

#### 5.6 Ingreso de Despacho (Drawer)
Similar al de producción:
- Fecha, destino, notas
- Selección de paneles y cantidad a despachar
- Mostrar stock disponible al lado de cada panel

---

### FASE 6 — Configuración de Proyecto (Día 7-9)

#### 6.1 Agregar productos al proyecto
Pantalla `/dash/proyectos/[id]/configurar`:

```
┌──────────────────────────────────────────┐
│ Configurar: Casas Valparaíso             │
│                                          │
│ Productos                    [+ Agregar] │
│ ┌──────────┬──────────┬─────────┐        │
│ │ Nombre   │ Código   │ Tipo    │  ✕     │
│ ├──────────┼──────────┼─────────┤        │
│ │ Casa P01 │ P01      │ COSAM   │  ✕     │
│ │ Casa 501 │ 501      │ A3      │  ✕     │
│ └──────────┴──────────┴─────────┘        │
│                                          │
│ Variables de Casa P01        [+ Agregar] │
│ ┌──────────┬──────────┬─────┬──────┐     │
│ │ Panel    │ Categoría│ Req.│ Costo│     │
│ ├──────────┼──────────┼─────┼──────┤     │
│ │ CO1      │ Panel    │ 1   │ $67K │     │
│ │ CO2      │ Panel    │ 1   │ $50K │     │
│ └──────────┴──────────┴─────┴──────┘     │
│                                          │
│ [Guardar cambios]                        │
└──────────────────────────────────────────┘
```

- Edición inline: click en celda para editar
- Agregar fila con botón +
- Eliminar fila con ✕
- Auto-save o save explícito con botón

#### 6.2 Plantillas de variables
- Al crear un producto, opción de "Importar plantilla" con variables predefinidas
- Basado en tipos de casa comunes (COSAM, A3, A2, etc.)

---

### FASE 7 — Cuadrillas (Día 9-10)

#### 7.1 Lista de cuadrillas (`/dash/cuadrillas`)
```
┌──────────────────────────────────────────┐
│ Cuadrillas                   [+ Nueva]   │
│                                          │
│ ┌───────────────────────────────────┐    │
│ │ HENJER/HUGO                 Activa│    │
│ │ 2 integrantes                     │    │
│ └───────────────────────────────────┘    │
│ ┌───────────────────────────────────┐    │
│ │ CARLOS C. / ELISEO M.      Activa│    │
│ │ 2 integrantes                     │    │
│ └───────────────────────────────────┘    │
└──────────────────────────────────────────┘
```

- CRUD simple: crear, editar nombre/miembros, activar/desactivar
- Dialog para crear/editar

---

### FASE 8 — Facturación (Día 10-12)

#### 8.1 Vista de facturación (`/dash/facturacion`)
Tabla con filtros por proyecto, cuadrilla, fecha, estado de pago.

```
┌──────────┬───────────┬──────────┬────────┬──────────┬────────┐
│ Fecha    │ Proyecto  │ Cuadrilla│ m²     │ Monto    │ Estado │
├──────────┼───────────┼──────────┼────────┼──────────┼────────┤
│ 05/01/26 │ PPTO 165  │ Henjer   │ 119.2  │ $41.710  │ Pagado │
│ 06/01/26 │ PPTO 156  │ Henjer   │ 85.4   │ $29.890  │ Pend.  │
└──────────┴───────────┴──────────┴────────┴──────────┴────────┘
```

- Totales abajo de la tabla
- Filtro de fecha (rango)
- Marcar como pagado/pendiente
- Export CSV

#### 8.2 Cálculo automático
- m² se calcula de `ProductVariable.squareMeters × quantity`
- Monto se calcula de `ProductVariable.unitCost × quantity`
- KPIs: Total facturado, Total pendiente, Total pagado

---

### FASE 9 — KPIs & Charts (Día 12-14)

#### 9.1 KPIs del proyecto (calculados)
| KPI | Fórmula |
|-----|---------|
| Casas producidas | Σ paneles producidos / paneles por casa |
| Casas despachadas | Σ despachos completados |
| Stock casas | Producidas - Despachadas |
| Producción hoy | Σ production entries de hoy |
| Producción semana actual | Σ entries de lunes a hoy |
| Producción mes actual | Σ entries del mes |
| Producción semana anterior | Σ entries semana pasada |
| Producción mes anterior | Σ entries del mes anterior |
| % Completado por casa | Paneles producidos / Paneles requeridos × 100 |
| Total valor prefabricado | Σ (unitCost × produced) por tipo panel |
| Total facturado | Σ billing entries |

#### 9.2 Charts (Recharts)
- **Bar chart**: Producción por semana (últimas 8 semanas)
- **Progress bars**: % completado por tipo de panel
- **Pie chart**: Distribución de trabajo por cuadrilla

---

### FASE 10 — Polish & Deploy (Día 14-16)

#### 10.1 Responsive
- Mobile: sidebar collapsa, tabla con scroll horizontal
- Tablet: sidebar visible, tabla completa

#### 10.2 Loading states
- Skeleton en cards y tablas (mismo patrón WebGo)
- Spinner en botones durante submit

#### 10.3 Empty states
- Usar componente `Empty` de WebGo para states vacíos
- Ilustraciones simples o íconos grandes

#### 10.4 Deploy
- Vercel para Next.js (`apps/web`)
- Firebase deploy para functions + rules

---

## Patrones UI (Referencia rápida)

### Color Palette
```css
--background: #f5f5f7     /* Apple light grey — fondo global */
--card: #ffffff            /* Cards, sidebar, modals */
--foreground: #1a1a1a      /* Texto principal */
--muted-foreground: #666   /* Texto secundario */
--border: #e5e7eb          /* Bordes sutiles */
--accent: #f4f4f4          /* Hover, selected states */
```

### Typography (SF Pro)
```
Títulos de página:    text-2xl font-semibold
Títulos de card:      text-xl font-semibold
Subtítulos:           text-sm font-semibold text-gray-500
Body:                 text-sm
Inputs label:         text-xs font-medium
Badge:                text-xs font-medium
KPI value:            text-2xl font-semibold
KPI label:            text-sm font-semibold text-gray-500
```

### Spacing
```
Gap entre cards:      gap-4
Padding de página:    px-6 py-6
Padding de card:      p-4 o px-6 py-4
Padding de tabla:     p-2 (cell)
```

### Components Reference
| Uso | Componente | De |
|-----|-----------|-----|
| Botón principal | `<Button>` | `@premade/ui` |
| Botón gris | `<Button variant="gris">` | `@premade/ui` |
| Botón negro | `<Button variant="negro">` | `@premade/ui` |
| Input texto | `<Input variant="gris">` | `@premade/ui` |
| Select | `<Select>` | `@premade/ui` |
| Card KPI | `<Card><CardContent>` | `@premade/ui` |
| Tabla datos | `@tanstack/react-table` + shadcn Table | ambos |
| Chart | `<ChartContainer>` + Recharts | `@premade/ui` |
| Toast | `toast.success/error()` via Sonner | `@premade/ui` |
| Dialog | `<Dialog>` | `@premade/ui` |
| Drawer | `<Drawer>` (vaul) | `@premade/ui` |
| Badge | `<Badge>` | `@premade/ui` |
| Loading | `<Skeleton>` | `@premade/ui` |
| Empty | `<Empty>` | `@premade/ui` |
| Date picker | `<Calendar>` + `<Popover>` | `@premade/ui` |
| Progress | `<Progress>` | `@premade/ui` |

### Interacciones
- **Click**: siempre con `cursor-pointer` y hover state
- **Hover en filas de tabla**: `hover:bg-muted/50`
- **Transiciones**: `transition-all duration-300` para botones, `transition-colors` para filas
- **Focus**: anillo visible (`focus-visible:ring-2 focus-visible:ring-ring/50`)
- **Toasts**: Sonner, esquina superior derecha, auto-dismiss 4s

---

## Firestore Indexes Necesarios

```json
{
  "indexes": [
    {
      "collectionGroup": "productionEntries",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "projectId", "order": "ASCENDING" },
        { "fieldPath": "date", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "dispatchEntries",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "projectId", "order": "ASCENDING" },
        { "fieldPath": "date", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "billingEntries",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "projectId", "order": "ASCENDING" },
        { "fieldPath": "crewId", "order": "ASCENDING" },
        { "fieldPath": "date", "order": "DESCENDING" }
      ]
    }
  ]
}
```

---

## Variables de Entorno

### `apps/web/.env.local`
```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true
```

### `apps/firebase/.env`
```env
# No se necesitan keys externas por ahora
# El proyecto no usa Stripe, OpenAI, ni servicios externos
```

---

## Timeline Estimado

| Fase | Descripción | Días |
|------|-------------|------|
| 0 | Scaffolding & setup | 1 |
| 1 | Auth (login simple) | 1 |
| 2 | Layout & navegación | 1 |
| 3 | Modelo de datos & types | 1 |
| 4 | Pantalla proyectos | 2 |
| 5 | Vista proyecto (tabla + KPIs + entries) | 3 |
| 6 | Configuración proyecto | 2 |
| 7 | Cuadrillas | 1 |
| 8 | Facturación | 2 |
| 9 | KPIs & Charts | 2 |
| 10 | Polish & Deploy | 2 |
| **Total** | | **~16 días** |
