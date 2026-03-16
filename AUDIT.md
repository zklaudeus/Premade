# Auditoría Completa — Premade Producción

> Fecha: 15 de Marzo, 2026
> Alcance: UX/UI, Backend (Cloud Functions), Stores & flujo de datos

---

## Resumen Ejecutivo

| Área | Críticos | Medios | Bajos |
|------|----------|--------|-------|
| **Backend (Cloud Functions)** | 5 | 9 | 9 |
| **Stores & Flujo de datos** | 2 | 7 | 4 |
| **Frontend UX/UI** | 0 | 5 | 17 |
| **Total** | **7** | **21** | **30** |

El frontend está bien implementado y consistente con el design system. Los problemas críticos se concentran en el **backend** (race conditions, integridad de datos) y en los **stores** (datos stale entre navegación).

---

## 1. BACKEND — Issues Críticos

### 1.1 Race Condition: Stock checks no son transaccionales
- **Archivos:** `dispatch/handlers.ts`, `production/handlers.ts`
- **Problema:** `createDispatchEntry` hace `checkStock()` (lectura) y luego `docRef.set()` (escritura) sin transacción. Dos despachos concurrentes pueden ambos pasar el check y crear stock negativo.
- **Fix:** Envolver lectura + escritura en `db.runTransaction()` para toda operación que afecte stock.

### 1.2 deleteProductionEntry no valida stock
- **Archivo:** `production/handlers.ts` ~L264
- **Problema:** Se puede eliminar un registro de producción de 100 paneles que ya fueron despachados, dejando stock negativo. `updateProductionEntry` sí valida; `deleteProductionEntry` no.
- **Fix:** Verificar que `totalProducido - cantidad >= totalDespachado` antes de eliminar.

### 1.3 Race Condition: Duplicate checks no son transaccionales
- **Archivo:** `production/handlers.ts` ~L62
- **Problema:** `createProductionEntry` busca duplicados (mismo variableId + crewId + date) y luego crea — dos requests simultáneos crean duplicados.
- **Fix:** Usar ID determinístico (`${projectId}_${variableId}_${crewId}_${date}`) o transacción.

### 1.4 deleteInvoice falla si dispatch entries ya no existen
- **Archivo:** `invoices/handlers.ts` ~L158
- **Problema:** Al eliminar factura, intenta hacer `batch.update()` en dispatch entries referenciados. Si alguno fue eliminado, el batch completo falla — la factura queda ineliminable.
- **Fix:** Verificar existencia de cada dispatch entry antes de update, o usar `batch.set()` con merge.

### 1.5 deleteProject no elimina invoices en cascada
- **Archivo:** `projects/handlers.ts` ~L99
- **Problema:** Cascade delete borra production, dispatch y billing entries, pero NO facturas. Las facturas quedan huérfanas referenciando dispatch entries que ya no existen.
- **Fix:** Agregar `batchDeleteCollection("invoices", "projectId", id)` al cascade.

---

## 2. BACKEND — Issues Medios

| # | Problema | Archivo | Fix |
|---|----------|---------|-----|
| 2.1 | Factura acepta dispatch entries de otro proyecto | `invoices/handlers.ts` ~L36 | Validar `entry.projectId === projectId` |
| 2.2 | Sin auth admin en delete product/variable/crew/invoice | `products/index.ts`, `crews/index.ts`, `invoices/index.ts` | Agregar role check admin en operaciones destructivas |
| 2.3 | Cascade queries sin filtro projectId | `products/handlers.ts` ~L173 | Agregar `.where("projectId", "==", projectId)` |
| 2.4 | Billing report silenciosamente genera $0 | `billing/handlers.ts` ~L120 | Advertir si totalAmount === 0 |
| 2.5 | Falta composite index para invoices | `firestore.indexes.json` | Agregar index `projectId ASC + date DESC` para invoices |
| 2.6 | deleteDispatchEntry no verifica si está facturado | `dispatch/handlers.ts` ~L230 | Bloquear eliminación de entries facturados o actualizar factura |
| 2.7 | totalHouses default 0 → posible división por cero | `projects/schemas.ts` ~L9 | Cambiar default a 1 o manejar 0 en cálculos KPI |
| 2.8 | Invoice number no es único | `invoices/handlers.ts` ~L22 | Validar unicidad antes de crear |
| 2.9 | Admin puede auto-degradarse (último admin) | `users/handlers.ts` ~L12 | Verificar que existe otro admin antes de degradar |

---

## 3. BACKEND — Issues Bajos

| # | Problema | Archivo |
|---|----------|---------|
| 3.1 | getUsers limitado a 100 sin paginación | `users/handlers.ts` ~L34 |
| 3.2 | Inconsistente `updatedAt` en creates | Múltiples handlers |
| 3.3 | update handlers retornan data stale (pre-update) | `dispatch/handlers.ts` ~L226, `production/handlers.ts` ~L257 |
| 3.4 | updateWorkType permite ratePerM2=0 (create requiere >0) | `work-types/schemas.ts` |
| 3.5 | Todos los handlers retornan `FunctionResponse<any>` | Todos los handlers |
| 3.6 | workTypeIds no se valida que existan | `products/handlers.ts` ~L120 |
| 3.7 | No se enforce unicidad de códigos (project/product) | `projects/handlers.ts`, `products/handlers.ts` |
| 3.8 | Security rules: read abierto a todo usuario autenticado | `firestore.rules` |
| 3.9 | Invoice variable lookup O(n²) y swallow errors | `invoices/handlers.ts` ~L51 |

---

## 4. STORES & FLUJO DE DATOS — Issues Críticos

### 4.1 Mutations refetch sin filtros → datos incorrectos
- **Archivos:** `production-store.ts` ~L69, `dispatch-store.ts` ~L71, `billing-store.ts` ~L66
- **Problema:** Después de `createEntry`, el store llama `fetchEntries()` sin filtros, sobrescribiendo la lista filtrada de la página. El usuario ve momentáneamente entries de todos los proyectos.
- **Fix:** Remover refetch interno del store (la página ya maneja refresh vía `onSuccess` callbacks).

### 4.2 Sin reset en cambio de contexto → datos viejos parpadean
- **Archivos:** Todos los stores
- **Problema:** Ningún store tiene método `reset()`. Al navegar entre proyectos, los productos/variables del proyecto anterior se muestran 200-500ms hasta que el fetch nuevo completa.
- **Fix:** Agregar `set({ products: [], loading: true })` al inicio de `fetchProducts(projectId)`, o exponer `reset()`.

---

## 5. STORES — Issues Medios

| # | Problema | Archivo | Fix |
|---|----------|---------|-----|
| 5.1 | Pagos double-fetch en mount | `pagos/page.tsx` ~L85 | Remover `fetchEntries()` del Effect 1 |
| 5.2 | useProductVariableMaps re-dispara N+ calls en cada entry change | `useProductVariableMaps.ts` ~L73 | Memoizar project IDs como string, skip si no cambió |
| 5.3 | Optimistic updates ignoran respuesta del servidor | `production-store.ts` ~L97, `dispatch-store.ts` ~L100 | Usar `response.data` para update local |
| 5.4 | Silent catch en carga de datos críticos | `facturacion/page.tsx` ~L107, `useProductVariableMaps.ts` | Agregar `toast.error()` en catch |
| 5.5 | handleDuplicateProject ignora errores en sub-operaciones | `proyectos/page.tsx` ~L80 | Verificar `.error` antes de continuar |
| 5.6 | Fetch sin filtros desde cuadrillas/dashboard sobreescribe store global | `useCuadrillasData.ts` ~L33, `useDashboardData.ts` ~L48 | Aceptar que store global = sin filtros, filtrar en página |
| 5.7 | Sin reset de stores en logout → data leakage entre usuarios | `AuthContext.tsx`, todos los stores | Crear `resetAllStores()` en auth state change |

---

## 6. STORES — Issues Bajos

| # | Problema | Archivo |
|---|----------|---------|
| 6.1 | Focus listener dispara heavy fetches sin debounce | `useDashboardData.ts` ~L91 |
| 6.2 | Mismos datos refetched en cada navegación de página | Todas las páginas |
| 6.3 | fetchAllVariablesForProject sin loading indicator | `variable-store.ts` ~L55 |
| 6.4 | Variable matching usa patrón de string frágil en IDs | `proyectos/[projectId]/page.tsx` ~L157 |

---

## 7. FRONTEND UX/UI — Issues Medios

| # | Problema | Archivo | Fix |
|---|----------|---------|-----|
| 7.1 | dash/page.tsx sin PageSkeleton top-level | `dash/page.tsx` | Agregar `PageSkeleton` gate cuando `dataLoading` |
| 7.2 | VariableDrawer: validación silenciosa sin toast | `VariableDrawer.tsx` ~L66 | Agregar `toast.error("Req/unidad debe ser mayor a 0")` |
| 7.3 | Pagos: falta DropdownMenuSeparator antes de "Eliminar" | `pagos/page.tsx` ~L173 | Agregar `<DropdownMenuSeparator />` |
| 7.4 | Sub-tabla de variables no usa patrón estándar bg-gris | `proyectos/[projectId]/page.tsx` ~L328 | Menor — diseño compacto intencional |
| 7.5 | "Crear cuadrilla +" usa text-blue-600 fuera de paleta | `cuadrillas/page.tsx` ~L89 | Cambiar a Button variant ghost o gray |

---

## 8. FRONTEND UX/UI — Issues Bajos

| # | Problema |
|---|----------|
| 8.1 | Títulos de página usan `text-3xl font-bold` vs spec `text-2xl font-medium` (consistente, posiblemente intencional) |
| 8.2 | Calendar.tsx usa `font-bold` para mes (debería ser `font-medium`) |
| 8.3 | UniversalChart.tsx trailing space en className |
| 8.4 | AnalyticsDrawer empty states sin patrón completo (ícono + descripción + botón) |
| 8.5 | EntryWizardDialog usa `text-purple-500`/`text-sky-500` (fuera de paleta gris, pero semántico) |
| 8.6-8.17 | Otros issues menores de spacing y raw buttons en contextos específicos |

**Nota:** No se encontraron violaciones de `font-normal`, breakpoints, dark mode, inputs sin `variant="gris"`, texto en inglés en UI, ni faltas de `cursor-pointer` en componentes `<Button>`.

---

## 9. Priorización Recomendada

### Sprint 1 — Integridad de datos (1-2 días)
1. ✅ Envolver stock checks en transacciones (1.1)
2. ✅ Validar stock en deleteProductionEntry (1.2)
3. ✅ Cascade delete invoices en deleteProject (1.5)
4. ✅ Fix deleteInvoice con dispatch entries eliminados (1.4)
5. ✅ Remover refetch sin filtros en store mutations (4.1)

### Sprint 2 — Seguridad & validación (1 día)
1. ✅ Admin auth en operaciones destructivas (2.2)
2. ✅ Validar cross-project dispatch en invoices (2.1)
3. ✅ Agregar composite index invoices (2.5)
4. ✅ Bloquear delete de dispatch entries facturados (2.6)

### Sprint 3 — UX polish (medio día)
1. ✅ Store reset en cambio de contexto (4.2)
2. ✅ PageSkeleton en dash/page.tsx (7.1)
3. ✅ Toast en VariableDrawer validación (7.2)
4. ✅ Separator en pagos dropdown (7.3)
5. ✅ Store reset en logout (5.7)

### Backlog
- Duplicate check transaccional (1.3)
- Debounce focus listener (6.1)
- Optimistic updates con server response (5.3)
- Silent catch → toast.error (5.4)
- Todos los issues bajos

---

## 10. Lo que está bien ✅

- **Design system compliance**: Sin violaciones de `font-normal`, todos los inputs usan `variant="gris"`, solo breakpoint `md:`, sin dark mode
- **Delete confirmations**: Cada eliminación usa `DeleteConfirmDialog` sin excepción
- **Toast coverage**: Todos los stores tienen toasts comprehensivos para CRUD
- **Español UI / English code**: Consistente en toda la app
- **Shared components**: KpiCard, DataTable, PeriodFilter, FilterDropdown, ChartTooltip reutilizados correctamente
- **Type safety**: Tipos compartidos en `@premade/types` bien estructurados
- **Build**: 13/13 rutas compilan sin errores
- **Architecture**: Separación hooks/componentes/página seguida consistentemente
