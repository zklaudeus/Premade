# Análisis Profundo — Data, Backend y Lógica

## Resumen Ejecutivo

Se detectaron **10 problemas críticos**, **17 problemas altos** y múltiples mejoras en seis áreas: estabilidad del frontend, integridad de datos, manejo de precios/tarifas, respaldo de información, **velocidad/optimizaciones**, y **bugs de funcionalidad + UX**. Checklist total: **41 items**. Este documento cubre cada escenario de error, bugs confirmados, rediseños de UI, y sus soluciones detalladas.

---

## 1. 🧊 BUG: Sitio se congela al navegar

### Síntoma
Al salir del dashboard y volver, el sitio queda en skeleton infinito o se congela. Hay que recargar la página.

### Causa raíz: `loadAllData` dispara O(N×M) requests HTTP — dos veces

```
useDashboardData → useEffect monta:
  1. fetchProjects() (async)
  2. loadAllData() dispara con projects viejos del store (55+ requests)
  3. fetchProjects() termina → projects cambian → loadAllData se recrea
  4. useEffect([loadAllData]) → dispara OTRA VEZ (55+ requests más)
  
Total: ~110 HTTP requests compitiendo por 6 conexiones del browser
```

**`loadAllData` hace `Promise.all` con una call por cada product y otra por cada variable.** Con 5 proyectos × 10 productos = 55 calls simultáneas. Y se dispara DOS veces por el ciclo de dependencias `[projects]`.

### Agravantes

| Factor | Detalle |
|--------|---------|
| **Sin cancelación** | No hay `AbortController`. La primera tanda sigue en vuelo cuando la segunda empieza. |
| **Focus listener** | Si el usuario cambia de tab y vuelve, `loadAllData` se dispara OTRA vez (otra tanda de 55+ requests). |
| **`dataLoading` inicia en `false`** | Flash de contenido vacío antes de que el skeleton aparezca. |
| **Store compartido** | `/dash` pide entries sin filtro, `/dash/produccion` las sobreescribe con filtro por proyecto. Al volver a `/dash`, `entries` está filtrado y los KPIs muestran datos parciales. |

### Solución completa

| Fix | Prioridad | Detalle |
|-----|-----------|---------|
| **Cloud Function agregada** | 🔴 Crítica | Crear `getDashboardData` que retorne todos los products + variables en **1 sola call** en vez de N×M. |
| **Guard de stale closures** | 🔴 Crítica | Agregar flag `stale = false` en el `useEffect` de `loadAllData`, ignorar resultados si el effect se limpió. |
| **`dataLoading` iniciar en `true`** | 🟡 Alta | Cambiar `useState(false)` → `useState(true)` para que el skeleton aparezca inmediatamente. |
| **Separar stores por página** | 🟡 Alta | Que `/dash` y `/dash/produccion` no peleen por el mismo `entries[]` del production store. Usar slices separadas o selectors scoped. |

### Bug relacionado: AuthContext re-subscribe loop

```tsx
// ❌ ACTUAL — dependency on state it sets
useEffect(() => {
  const unsub = onAuthStateChanged(auth, (user) => {
    setUser(user);       // ← cambia user → re-dispara el effect
  });
  return () => unsub();
}, [user]);              // ← depende de user

// ✅ FIX — subscribe una sola vez
useEffect(() => {
  const unsub = onAuthStateChanged(auth, (firebaseUser) => {
    setUser((prev) => {
      if (!firebaseUser && prev) resetAllStores();
      return firebaseUser;
    });
    setLoading(false);
  });
  return () => unsub();
}, []);                  // ← deps vacías
```

Cada token refresh de Firebase (~55 min) potencialmente wipeaba todos los stores y forzaba un recarga completa de datos.

---

## 2. 🗑️ Integridad de Datos — Qué pasa cuando se borra algo

### Estado actual: TODO es hard-delete, sin papelera, sin auditoría

| Entidad | Tipo de borrado | Cascada | Protección |
|---------|----------------|---------|------------|
| **Proyecto** | Hard delete | ✅ Borra TODAS las entries (prod, desp, billing, invoices) + products + variables | Ninguna (solo admin) |
| **Tipología** (Product) | Hard delete | ✅ Borra entries de producción y despacho + variables | ⚠️ NO borra billing ni invoices → quedan huérfanos |
| **Componente** (Variable) | Hard delete | ✅ Borra entries de producción y despacho | ⚠️ NO borra billing ni invoices → quedan huérfanos |
| **Cuadrilla** (Crew) | Hard delete | ✅ Borra producción + billing | 🔴 NO borra despachos → stock queda negativo |
| **Tipo de trabajo** | Hard delete | ❌ Sin cascada | ✅ Bloquea si hay entries (pero NO limpia Variable.workTypeIds) |
| **Entry producción** | Hard delete | ❌ | ✅ Bloquea si stock quedaría negativo |
| **Entry despacho** | Hard delete | ❌ | ✅ Bloquea si está facturada |
| **Billing** | Hard delete | ❌ | ✅ Bloquea si está pagada |
| **Factura** | Hard delete | Inversa: des-factura despachos | ✅ Bloquea si está pagada |

---

## 3. 💥 Los 9 escenarios que rompen la data — y cómo solucionarlos

### Escenario 1: Borrar cuadrilla con despachos existentes

**Qué pasa hoy:**
```
Cuadrilla "Equipo Norte" produjo 200 paneles → 150 fueron despachados
Admin borra "Equipo Norte"
→ Se borran las 200 production entries
→ Los 150 despachos siguen existiendo
→ Stock = 0 producido - 150 despachados = -150 ❌
→ Todos los KPIs de stock quedan negativos
→ Billing entries del crew también se borran → 3 meses de pagos desaparecen
```

**Solución:**
```
1. NUNCA hard-delete cuadrillas con historial
2. Si tiene production entries O billing entries → BLOQUEAR borrado
3. Ofrecer "Archivar" en vez de "Eliminar"
   → crew.status = "archived"
   → No aparece en selects de formularios nuevos
   → SÍ aparece en tablas históricas y KPIs
4. Solo permitir borrado real si tiene 0 entries de cualquier tipo
```

**UX:** Dialog de confirmación muestra:
```
┌─────────────────────────────────────────────────┐
│ ⚠️ No se puede eliminar "Equipo Norte"          │
│                                                  │
│ Esta cuadrilla tiene:                            │
│  • 200 registros de producción                   │
│  • 3 reportes de pago                            │
│                                                  │
│ Eliminarla borraría toda esa información.        │
│                                                  │
│  [Cancelar]  [Archivar cuadrilla]               │
└─────────────────────────────────────────────────┘
```

---

### Escenario 2: Borrar tipología con facturas existentes

**Qué pasa hoy:**
```
Tipología "Casa 60m²" tiene 3 variables, 2 facturas creadas
Admin borra "Casa 60m²"
→ Se borran variables + production entries + dispatch entries
→ Las 2 facturas quedan con items[].variableId apuntando a nada
→ Las facturas muestran variableName (snapshotteado) pero el link está muerto
→ Si se intenta regenerar o editar la factura, falla
→ Billing entries con esos variableIds también quedan huérfanas
```

**Solución:**
```
1. Antes de borrar, verificar:
   a. ¿Hay invoices con items que referencian variables de este product? → BLOQUEAR
   b. ¿Hay billing entries con items que referencian variables? → BLOQUEAR
   c. ¿Hay dispatch entries sin facturar? → ADVERTIR
2. Si pasa todas las verificaciones → borrar con cascada completa
3. Si no pasa → ofrecer archivar (product.status = "archived")
```

**UX:** Dialog escalonado:
```
┌─────────────────────────────────────────────────┐
│ ⚠️ "Casa 60m²" tiene datos vinculados           │
│                                                  │
│  • 2 facturas emitidas (no se pueden eliminar)   │
│  • 5 despachos sin facturar                      │
│  • 12 registros de producción                    │
│                                                  │
│ Para eliminar, primero borra las facturas.       │
│ O puedes archivar esta tipología.                │
│                                                  │
│  [Cancelar]  [Archivar tipología]               │
└─────────────────────────────────────────────────┘
```

---

### Escenario 3: Borrar componente (variable) con 3 meses de historial

**Qué pasa hoy:**
```
Variable "Panel SIP 2.4m" tiene 90 production entries + 60 dispatch entries
Admin la borra
→ 90 + 60 entries eliminadas permanentemente
→ 3 meses de data histórica desaparecen sin rastro
→ KPIs del proyecto bajan misteriosamente
→ Billing items con ese variableId quedan huérfanos
→ Si había facturas → items de factura apuntan a nada
```

**Solución:** Misma lógica que tipología:
```
1. Verificar invoices y billing que referencien esta variable → BLOQUEAR
2. Si tiene entries pero NO facturas/billing → advertir cuánta data se pierde
3. Ofrecer archivar siempre como alternativa
4. variable.status = "archived" → sigue en KPIs y reportes, no en formularios
```

---

### Escenario 4: Cambiar precio de componente y crear factura para despachos viejos

**Qué pasa hoy:**
```
"Panel SIP" estaba a $85.000 cuando se despacharon 50 unidades en enero
En marzo cambian precio a $105.000
Crean factura para esos 50 despachos de enero
→ Factura se crea con 50 × $105.000 = $5.250.000
→ Debería ser 50 × $85.000 = $4.250.000
→ Diferencia de $1.000.000 que no debería existir
→ KPIs de dashboard TAMBIÉN muestran todo recalculado con $105k
```

**Solución:**
```
1. Snapshot unitPrice en DispatchEntry al momento de despachar
   dispatch.unitPrice = variable.price (vigente al momento)
   dispatch.totalValue = quantity × unitPrice

2. Al crear factura:
   invoice.items[].unitPrice = dispatch.unitPrice (del snapshot, NO del variable actual)

3. Dashboard KPIs:
   Usar dispatch.totalValue en vez de recalcular con precio actual

4. Migración de datos existentes:
   Cloud Function one-time que recorre dispatches sin unitPrice
   y les asigna el precio actual (mejor aproximación disponible)
```

---

### Escenario 5: Cambiar m² de componente → billing se calcula mal

**Qué pasa hoy:**
```
Variable "Panel A" tenía m² = 2.5
Cuadrilla produjo 100 paneles a 2.5 m² c/u = 250 m² trabajados
Corrigen m² a 3.0
Generan billing para ese período
→ Billing calcula: 100 × 3.0 × ratePerM2 (usando m² nuevo)
→ Se le paga a la cuadrilla por 300 m² cuando trabajó 250 m²
→ Sobrepago de 50 m² × tarifa
```

**Solución:**
```
1. Snapshot m2 en ProductionEntry al momento de registrar
   production.m2Snapshot = variable.m2 (vigente al momento)

2. Billing usa production.m2Snapshot en vez de variable.m2 actual

3. UX al cambiar m²:
   ┌────────────────────────────────────────────┐
   │ Cambiar m² de "Panel A"                    │
   │                                            │
   │ Valor anterior: 2.5 m²                     │
   │ Nuevo valor:    3.0 m²                     │
   │                                            │
   │ ⚠️ Hay 100 registros con el valor anterior. │
   │ El billing YA GENERADO no cambia.           │
   │ Billing futuro usará 3.0 m².               │
   │                                            │
   │            [Cancelar]  [Guardar]           │
   └────────────────────────────────────────────┘
```

---

### Escenario 6: Cambiar tarifa (ratePerM2) de tipo de trabajo

**Qué pasa hoy:**
```
"Montaje" tenía ratePerM2 = $5.000
Se generó billing enero–febrero con esa tarifa ✅ (snapshotteado)
Suben tarifa a $7.000
Generan billing para marzo
→ Si el billing de marzo incluye producción de febrero (período flexible)
→ Producción de febrero se calcula con $7.000 en vez de $5.000
```

**Solución:**
```
1. Billing ya snapshottea ratePerM2 al generar → billing EXISTENTE está OK
2. Problema es con billing FUTURO que cubre períodos donde la tarifa era otra
3. Fix: Al generar billing, usar la tarifa vigente a la FECHA de la production entry
   → Requiere price history en WorkType (ver sección de precios)
4. Corto plazo: mostrar advertencia al cambiar tarifa:
   "El nuevo valor aplica solo a billing generado a partir de ahora."
```

---

### Escenario 7: Race condition — dos usuarios operan sobre el mismo componente

**Qué pasa hoy:**
```
Usuario A: quiere despachar 50 paneles (stock = 50)
Usuario B: quiere borrar 10 production entries del mismo componente
Ambos validan stock al mismo tiempo → ambos ven stock = 50
→ B borra entries → stock real = 40
→ A despacha 50 → stock = 40 - 50 = -10 ❌
```

**Solución:**
```
1. Validación de stock dentro de una Firestore Transaction
   → La transaction re-lee los datos y falla si cambiaron
   → Firebase lo reintenta automáticamente

2. Implementar en Cloud Functions:
   return db.runTransaction(async (tx) => {
     const prodSnap = await tx.get(prodQuery);
     const dispSnap = await tx.get(dispQuery);
     const currentStock = sumProd - sumDisp;
     if (currentStock < requestedQty) throw new Error("Stock insuficiente");
     tx.create(newDispatchRef, entry);
   });

3. Esto protege: dispatchCreate, productionDelete, dispatchUpdate
```

---

### Escenario 8: Borrar proyecto sin verificar facturas unpaid

**Qué pasa hoy:**
```
Proyecto "Torre Central" tiene 5 facturas sin pagar por $15.000.000
Admin borra el proyecto
→ Cascada borra TODO: facturas, despachos, producción, billing
→ $15.000.000 en cuentas por cobrar desaparecen
→ No queda registro de que un cliente debe esa plata
```

**Solución:**
```
1. Antes de borrar proyecto, verificar:
   a. ¿Hay facturas con status "unpaid"? → BLOQUEAR
      "Este proyecto tiene 5 facturas sin pagar ($15.000.000).
       Cobra o anula las facturas antes de eliminar."
   b. ¿Hay billing con status "approved" (no pagado a cuadrillas)? → ADVERTIR
   c. ¿Hay despachos sin facturar? → ADVERTIR con monto estimado

2. UX:
   ┌─────────────────────────────────────────────────┐
   │ 🛑 No se puede eliminar "Torre Central"          │
   │                                                   │
   │ Tiene facturas sin cobrar:                        │
   │  • 5 facturas unpaid por $15.000.000              │
   │  • 2 reportes de pago pendientes                  │
   │  • 12 despachos sin facturar (~$3.200.000)        │
   │                                                   │
   │ Resuelve estos pendientes antes de eliminar,      │
   │ o archiva el proyecto.                            │
   │                                                   │
   │  [Cancelar]  [Archivar proyecto]                  │
   └─────────────────────────────────────────────────┘

3. project.status = "archived" → no aparece en ProjectSwitcher activos
   pero sí en reportes, KPIs globales y respaldos
```

---

### Escenario 9: Borrar tipo de trabajo que variables referencian

**Qué pasa hoy:**
```
WorkType "Montaje" se borra (pasó el check de production entries)
Pero 15 variables tienen workTypeIds: ["montaje-id", ...]
→ Variables.workTypeIds tiene un ID que no existe
→ Al registrar producción de esas variables, el select de tipo de trabajo
   no encuentra "Montaje" y muestra vacío o error
→ Billing no puede calcular correctamente para esas variables
```

**Solución:**
```
1. Antes de borrar, verificar TAMBIÉN variables que lo referencian
   → Query: variables where workTypeIds array-contains workTypeId
   → Si hay resultados → BLOQUEAR con lista de variables afectadas
2. Ofrecer: "Quitar este tipo de trabajo de las N variables y luego eliminar"
3. Esto requiere admin-only (hoy cualquier usuario puede borrar work types)
```

---

## 4. 💰 Precios y Tarifas — Retroactividad

### Estado actual: NO hay versionado de precios

| Campo | Vive en | Snapshot al crear entry | En dashboard |
|-------|---------|------------------------|-------------|
| `Variable.price` | `projects/{p}/products/{pr}/variables/{v}` | ❌ No se guarda | ❌ Usa precio actual para todo |
| `Product.price` | `projects/{p}/products/{pr}` | ❌ No se guarda | ❌ Usa precio actual para todo |
| `Product.costPerM2` | `projects/{p}/products/{pr}` | ❌ No se guarda | ❌ Retroactivo |
| `Variable.m2` | `projects/{p}/products/{pr}/variables/{v}` | ⚠️ Billing sí | ❌ Dashboard usa actual |
| `WorkType.ratePerM2` | `workTypes/{id}` | ⚠️ Billing sí | N/A |

### Inconsistencia Frontend vs Backend

```
Dashboard calcula:  despacho.quantity × Variable.price (ACTUAL)
Factura real tiene: despacho.quantity × Invoice.items[].unitPrice (SNAPSHOTTEADO)

→ Si el precio cambió, estos números NO coinciden.
→ El KPI "facturado" del dashboard MIENTE.
→ El KPI "sin facturar" sobreestima o subestima el monto real.
```

### Solución: Snapshot al crear + UI de control para el admin

#### Paso 1: Snapshot en entries (backend)
```typescript
// DispatchEntry guarda el precio vigente al despachar
interface DispatchEntry {
  // ... campos actuales ...
  unitPrice: number;     // snapshot: variable.price al momento del despacho
  totalValue: number;    // quantity × unitPrice (calculado una vez, inmutable)
}

// ProductionEntry guarda m² vigente al registrar
interface ProductionEntry {
  // ... campos actuales ...
  m2Snapshot: number;    // snapshot: variable.m2 al momento del registro
}
```

#### Paso 2: Dashboard usa snapshots
```typescript
// ✅ CORRECTO — usa el precio congelado de cada entry
const totalDispValue = dispEntries.reduce((s, e) => s + e.totalValue, 0);

// ❌ INCORRECTO — recalcula con precio actual (lo que hace hoy)
const totalDispValue = dispEntries.reduce(
  (s, e) => s + e.quantity * (varPriceMap.get(e.variableId) ?? 0), 0
);
```

#### Paso 3: UX al cambiar precios
```
┌──────────────────────────────────────────────────┐
│ Editar precio de "Panel SIP 2.4m"                │
│                                                   │
│ Precio anterior: $85.000                          │
│ Nuevo precio:    [$105.000_______]                │
│                                                   │
│ ℹ️ El nuevo precio aplica a despachos futuros.     │
│ Las facturas y despachos existentes conservan      │
│ el precio con el que se registraron.               │
│                                                   │
│              [Cancelar]  [Guardar]                │
└──────────────────────────────────────────────────┘
```

No se ofrece opción de retroactividad. Los datos históricos son inmutables. Si necesitan corregir un error de precio, se hace vía el sistema de respaldos (ver sección 6).

#### Paso 4: Migración de datos existentes
```
Cloud Function one-time: "backfillPriceSnapshots"
→ Recorre todos los DispatchEntry sin unitPrice
→ Les asigna el precio actual del variable (mejor aproximación)
→ Recorre todos los ProductionEntry sin m2Snapshot
→ Les asigna el m² actual del variable
→ Log de cuántos docs se actualizaron
```

---

## 5. 📊 Problemas de Arquitectura Backend

### N+1 Query Problem
```
Dashboard mount:
  → getProjects()           (1 call)
  → getProducts() × N       (N calls, una por proyecto)
  → getVariables() × N × M  (N×M calls, una por producto)
  
Total: 1 + N + N×M Cloud Function calls
Con 5 proyectos × 10 productos = 56 calls
```

**Solución:** Una sola Cloud Function `getDashboardData(projectIds[])` que retorne todos los products + variables anidados en una respuesta.

```typescript
// Nueva Cloud Function
export const getDashboardData = onCall(async (request) => {
  const { projectIds } = request.data;
  const result: Record<string, { products: Product[]; variables: Variable[] }> = {};
  
  for (const pid of projectIds) {
    const prods = await getProductsForProject(pid);
    const vars = [];
    for (const prod of prods) {
      const v = await getVariablesForProduct(pid, prod.id);
      vars.push(...v);
    }
    result[pid] = { products: prods, variables: vars };
  }
  
  return { data: result, error: null };
});
// Frontend: 1 call en vez de 56
```

### Sin cache cliente-side
Cada página hace sus propias llamadas. Navegar entre 5 páginas genera 5 × 56 = 280 calls.

**Solución:** Store global con campo `_lastFetchedAt` por colección. Si `Date.now() - _lastFetchedAt < 30_000`, no refetchear.

### Sin paginación en entries
`fetchEntries()` trae TODAS las entries. Con 1 año de data = 3.650+ docs de golpe.

**Solución:** Paginación server-side con cursor-based pagination, o por defecto cargar solo últimos 3 meses y ofrecer "cargar más".

### Transacciones ausentes en operaciones críticas
Stock se valida con una query normal, no dentro de una Firestore Transaction. Dos operaciones simultáneas pueden pasar la validación y dejar stock negativo.

**Solución:** `db.runTransaction()` en `createDispatchEntry`, `deleteProductionEntry`, y `updateDispatchEntry`.

---

## 6. 💾 Sistema de Respaldo Semanal

### Arquitectura

```
Cloud Scheduler (domingo 3:00 AM Chile)
  → Trigger: Cloud Function "weeklyBackup"
    → Exporta 8 colecciones a CSV
    → Sube archivos a Firebase Storage: backups/{fecha}/
    → Limpia respaldos > 90 días
    → Registra log en Firestore: backupLogs/{id}

Frontend: /dash/respaldos
  → Lista de respaldos disponibles
  → Botón "Descargar" por cada respaldo (ZIP con todos los CSV)
  → Botón "Generar respaldo ahora" (manual, admin-only)
  → Link en Footer (último item del nav)
```

### Cloud Function: `weeklyBackup`

```typescript
// apps/firebase/src/functions/backups/handlers.ts

import { onSchedule } from "firebase-functions/v2/scheduler";
import { onCall } from "firebase-functions/v2/https";

// Ejecuta automático cada domingo 3AM hora Chile
export const weeklyBackup = onSchedule(
  { schedule: "0 3 * * 0", timeZone: "America/Santiago" },
  async () => {
    await generateBackup("scheduled");
  }
);

// Ejecuta manual desde el frontend (admin-only)
export const manualBackup = onCall(async (request) => {
  if (request.auth?.token?.role !== "admin") {
    return { data: null, error: "Solo admin puede generar respaldos" };
  }
  const result = await generateBackup("manual");
  return { data: result, error: null };
});

async function generateBackup(trigger: "scheduled" | "manual") {
  const date = new Date().toISOString().slice(0, 10); // "2026-03-15"
  const basePath = `backups/${date}`;
  
  // 8 colecciones a exportar
  const collections = [
    { name: "projects",          query: db.collection("projects") },
    { name: "productionEntries", query: db.collection("productionEntries") },
    { name: "dispatchEntries",   query: db.collection("dispatchEntries") },
    { name: "billingEntries",    query: db.collection("billingEntries") },
    { name: "invoices",          query: db.collection("invoices") },
    { name: "crews",             query: db.collection("crews") },
    { name: "workTypes",         query: db.collection("workTypes") },
  ];
  
  // Para products y variables (subcollections), iterar por proyecto
  // y aplanar en un solo CSV con columna projectId
  
  const results = [];
  for (const col of collections) {
    const snap = await col.query.get();
    const csv = toCsv(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    const file = storage.bucket().file(`${basePath}/${col.name}.csv`);
    await file.save(csv, { contentType: "text/csv" });
    results.push({ collection: col.name, rows: snap.docs.length });
  }
  
  // Products + Variables (aplanados)
  const { productsCsv, variablesCsv, prodCount, varCount } = 
    await exportProductsAndVariables(basePath);
  
  // Registrar log
  await db.collection("backupLogs").add({
    date,
    trigger,
    timestamp: FieldValue.serverTimestamp(),
    results: [...results, 
      { collection: "products", rows: prodCount },
      { collection: "variables", rows: varCount }
    ],
    storagePath: basePath,
  });
  
  // Cleanup: borrar respaldos > 90 días
  await cleanupOldBackups(90);
  
  return { date, basePath, totalRows: results.reduce((s, r) => s + r.rows, 0) };
}
```

### Formato CSV por colección

Cada CSV tiene headers descriptivos en español y datos ordenados. Se puede abrir directamente en Excel.

```
📁 backups/2026-03-15/
├── projects.csv
│   → ID, Nombre, Código, Cliente, Estado, Total Casas, Fecha Inicio, Fecha Objetivo
├── products.csv
│   → ID, Proyecto ID, Proyecto Nombre, Nombre, Código, Cantidad, Precio, Costo/m², Estado
├── variables.csv
│   → ID, Proyecto ID, Producto ID, Producto Nombre, Nombre, m², Precio, Requerido/Unidad, Tipos Trabajo
├── productionEntries.csv
│   → ID, Fecha, Proyecto, Tipología, Componente, Cuadrilla, Tipo Trabajo, Cantidad, Creado Por
├── dispatchEntries.csv
│   → ID, Fecha, Proyecto, Tipología, Componente, Cantidad, Facturada, Precio Unitario
├── billingEntries.csv
│   → ID, Proyecto, Cuadrilla, Período, Estado, Total, Items (JSON)
├── invoices.csv
│   → ID, Número, Proyecto, Cliente, Fecha, Subtotal, IVA, Total, Estado, Items (JSON)
├── crews.csv
│   → ID, Nombre, Estado
└── workTypes.csv
    → ID, Nombre, Tarifa/m², Estado
```

### Validación post-export

```typescript
// Después de exportar, verificar integridad
for (const col of collections) {
  const csvRows = csv.split("\n").length - 1; // -1 por header
  const firestoreCount = (await col.query.count().get()).data().count;
  if (csvRows !== firestoreCount) {
    console.error(`MISMATCH: ${col.name} — CSV: ${csvRows}, Firestore: ${firestoreCount}`);
    // Notificar por email o log de alerta
  }
}
```

### Página `/dash/respaldos`

```
Ruta: app/(main)/dash/respaldos/page.tsx
Link en Footer: último item, icono IconDatabaseExport
```

**Diseño de la página:**

```
┌─────────────────────────────────────────────────────────────┐
│ Respaldos                              [Generar respaldo]   │
│                                                             │
│ ℹ️ Se genera un respaldo automático cada domingo a las 3 AM. │
│ Los respaldos se conservan por 90 días.                      │
│                                                             │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ 📅  Fecha        Tipo        Registros     Acción      │ │
│ │ ── ─────────── ──────────── ──────────── ──────────── │ │
│ │     15/03/2026   Automático   4.231        [Descargar]  │ │
│ │     08/03/2026   Automático   4.128        [Descargar]  │ │
│ │     05/03/2026   Manual       4.095        [Descargar]  │ │
│ │     01/03/2026   Automático   3.980        [Descargar]  │ │
│ │     22/02/2026   Automático   3.756        [Descargar]  │ │
│ │     ...                                                  │ │
│ └─────────────────────────────────────────────────────────┘ │
│                                                             │
│ Al descargar se obtiene un ZIP con 9 archivos CSV.          │
│ Se pueden abrir en Excel, Google Sheets o Numbers.          │
└─────────────────────────────────────────────────────────────┘
```

**Estructura de archivos:**
```
app/(main)/dash/respaldos/
  page.tsx                    → Orquestador
  _hooks/useBackupsData.ts    → Fetch backup logs
  _components/BackupTable.tsx  → Tabla de respaldos
```

**Componentes:**
- Tabla con `DataTable` (search, sort, pagination)
- Cada fila: fecha formateada, badge "Automático"/"Manual", conteo de registros, botón "Descargar"
- "Descargar" genera un signed URL de Firebase Storage → descarga ZIP
- "Generar respaldo" → llama `manualBackup` Cloud Function → toast "Respaldo generado" → refetch tabla
- Loading: skeleton estándar
- Empty state: "No hay respaldos aún. Se generará el primer respaldo este domingo."

### Link en Footer

```typescript
// Footer.tsx — agregar como último item
const NAV_LINKS = [
  { href: "/dash", label: "Inicio", icon: IconHome },
  { href: "/dash/produccion", label: "Producción", icon: IconBuildingFactory2 },
  { href: "/dash/despachos", label: "Despachos", icon: IconTruck },
  { href: "/dash/cuadrillas", label: "Cuadrillas", icon: IconUsers },
  { href: "/dash/pagos", label: "Pagos Cuadrillas", icon: IconCash },
  { href: "/dash/facturacion", label: "Facturación", icon: IconFileInvoice },
  { href: "/dash/kpis", label: "KPIs", icon: IconLayoutDashboard },
  { href: "/dash/respaldos", label: "Respaldos", icon: IconDatabaseExport }, // ← NUEVO
];
```

### Firestore Collection: `backupLogs`

```typescript
interface BackupLog {
  id: string;
  date: string;              // "2026-03-15"
  trigger: "scheduled" | "manual";
  timestamp: Timestamp;
  results: Array<{
    collection: string;
    rows: number;
  }>;
  storagePath: string;       // "backups/2026-03-15"
  totalRows: number;
}
```

### Firestore Rules para backupLogs
```
match /backupLogs/{logId} {
  allow read: if request.auth != null && request.auth.token.role == 'admin';
  allow write: if false; // solo Cloud Functions
}
```

### Storage Rules para backups/
```
match /backups/{allPaths=**} {
  allow read: if request.auth != null && request.auth.token.role == 'admin';
  allow write: if false; // solo Cloud Functions via Admin SDK
}
```

---

## 7. � Optimizaciones de Velocidad y UX

### 7.1 Creación de componentes/materiales es N+1 secuencial

**Estado actual:** `ProductoDrawer` crea cada variable una por una con `await createVariable()` en un for-loop. Después, `onDrawerClose` dispara `loadVariables()` que hace OTRA ronda de N calls (una por producto).

```
Flujo al guardar tipología con 8 componentes y 3 materiales:
  1. createProduct()                    → 1 call
  2. createVariable() × 11 (secuencial) → 11 calls (uno por uno, ~300ms c/u)
  3. onDrawerClose → loadVariables()    → N calls (una por producto del proyecto)
  
Total: 1 + 11 + N ≈ 17 calls. Tiempo: ~5-7 segundos
```

**Solución:**
```
1. Cloud Function bulk: `bulkCreateVariables(productId, variables[])`
   → Una sola call que crea todas las variables en batch
   → Retorna las variables creadas con sus IDs
   → Ahorra 10 calls × 300ms = 3 segundos

2. Optimistic update en el store
   → Al recibir respuesta del bulk, actualizar state directo
   → No necesitar loadVariables() adicional
   → Ahorra N calls más

3. Total nuevo: 1 (create product) + 1 (bulk variables) = 2 calls. Tiempo: ~1s
```

### 7.2 Duplicar tipología es aún peor

**Estado actual:** `handleDuplicate` crea el producto, lee las variables del producto original, y crea cada una individualmente con `createVariable()`.

```
Duplicar tipología con 8 variables:
  1. createProduct()                    → 1 call
  2. fetchVariables (de la original)    → ya en memoria, OK
  3. createVariable() × 8 (secuencial) → 8 calls (300ms c/u)
  4. loadVariables()                    → N calls
  
Total: 1 + 8 + N ≈ 14 calls. Tiempo: ~4-5 segundos
```

**Solución:** Misma Cloud Function `bulkCreateVariables` + Cloud Function `duplicateProduct(sourceProductId)` que hace todo server-side en una transacción.

### 7.3 Drawer de tipología demasiado estrecho

**Estado actual:** `ProductoDrawer` tiene `max-w-[30.5rem]` (~488px). Con componentes que tienen nombre largo + código + req/unit + m²/unit + precio + work type chips, se queda apretado. Los work type chips se amontonan.

**Solución:**
```
1. Cambiar max-w-[30.5rem] → max-w-[36rem] (576px)
   → Más espacio para los chips de tipos de trabajo
   → Los campos de componentes no se comprimen tanto
   → Los inputs de materiales respiran mejor

2. Reorganizar el layout de ComponentItem:
   → Nombre y código en una fila
   → req/unit, m², precio en segunda fila de 3 columnas
   → Work types en su propia fila completa (más espacio para chips)
```

**UX actual vs propuesto:**
```
ACTUAL (30.5rem):
┌──────────────────────────────────┐
│ [Nombre___________] [Código____] │
│ [Req/u___] [m²____] [Precio___] │
│ [WT1] [WT2] [WT3] [+ Nuevo___]  │  ← chips se amontonan
└──────────────────────────────────┘

PROPUESTO (36rem):              
┌──────────────────────────────────────────┐
│ [Nombre________________] [Código_______] │
│ [Req/unidad__] [m²/unidad__] [Precio__] │
│ [WT1] [WT2] [WT3] [WT4]  [+ Nuevo tipo] │  ← más espacio
└──────────────────────────────────────────┘
```

---

## 8. 🐛 Bugs Confirmados — Funcionalidad Rota

### 8.1 CRÍTICO: Creación de materiales está rota

**Estado actual:** `ProductoDrawer` tiene un componente `MaterialItem` que permite agregar materiales con name, code, requiredPerUnit, price. El `kind` se guarda como `"material"`.

**Bugs encontrados al analizar el código:**

1. **`MaterialItem` no tiene campo `m2`** pero `createVariable` en Firebase puede requerir validación de m2. Si el schema de Firebase valida `m2` como number requerido, la creación falla silenciosamente.

2. **Materiales no aparecen en producción** — esto es by-design (solo componentes se producen), pero NO hay ninguna indicación al usuario. El material desaparece de todos los registros de producción.

3. **Materiales SÍ aparecen en despacho** — correcto, pero el stock de materiales siempre es 0 (producción = 0 - despacho = N → stock negativo siempre). EntryWizardDialog muestra stock negativo en rojo para materiales.

4. **No hay forma de saber cuánto material se tiene** — ya que no se registra "entrada" de materiales. Solo se registra cuánto se despacha. El concepto de stock no aplica igual para materiales que para componentes.

**Solución:**
```
1. Verificar schema de Firebase para variables → asegurar que m2, workTypeIds
   son opcionales cuando kind === "material"
   
2. Opción A: Materiales tienen su propio flujo de "ingreso" (no producción)
   → MaterialEntry con fecha, cantidad, proveedor
   → Stock de material = ingresado - despachado
   
   Opción B (más simple): Materiales solo se despachan, sin stock tracking
   → En despacho, NO mostrar stock para materiales (quitar el badge rojo)
   → Campo "stock" aplica solo a componentes
   
3. En EntryWizardDialog, marcar secciones claramente:
   "Componentes (con stock)" vs "Materiales (sin stock)"
   
4. Tooltips explicativos en la sección materiales del drawer:
   "Los materiales se despachan pero no se producen.
    No generan stock ni participan en KPIs de producción."
```

**PRIORIDAD: 🔴 VERIFICAR — la creación puede estar fallando silenciosamente.**

### 8.2 CRÍTICO: Creación de tipos de trabajo inline en tipología

**Estado actual:** `ComponentItem` tiene un input inline "+ Nuevo tipo" que crea un work type on-the-fly con nombre + tarifa/m².

**Bugs encontrados:**

1. **Race condition potencial:** Después de `createWorkType({ name, ratePerM2 })`, lee `useWorkTypeStore.getState()` y busca por nombre con `.find(w => w.name === wtName)`. Si hay dos work types con el mismo nombre (no se valida duplicados), se puede auto-seleccionar el equivocado.

2. **Sin validación de nombre duplicado:** Un usuario puede crear "Montaje" dos veces. No hay check en el frontend ni en el backend.

3. **Input estrecho:** El input de nombre usa `w-24` (6rem) y se expande a `w-32` (8rem) en focus. Nombres largos como "Instalación eléctrica" no caben. El input de tarifa usa CSS overrides `!rounded-full !w-32 !bg-white` con `!important`.

4. **No se puede editar después:** Si el usuario crea un work type con nombre mal escrito o tarifa incorrecta, no puede editarlo desde el drawer. Tiene que ir a `/dash/cuadrillas` para editar.

**Solución:**
```
1. Backend: validar nombre único en createWorkType
   → if workType with same name exists, return error
   → Frontend: toast.error("Ya existe un tipo de trabajo con ese nombre")

2. Ampliar input de nombre → min-w-32, max-w-48 (expandible)
   → O usar un Popover con un form completo en vez de inline input

3. Después de crear inline, mostrar toast con opción:
   "Tipo 'Montaje' creado → $5.000/m²"
   
4. Considerar usar Combobox en vez de chips:
   → Buscar entre existentes + crear nuevo desde el mismo control
   → Evita el pattern de "chips + input suelto" que es confuso
```

### 8.3 Filtros de /cuadrillas NO actualizan la data

**Estado actual:** `useCuadrillasData` solo tiene `PeriodFilter` (7d/30d/all) que filtra los KPIs. Pero los filtros **no se pasan correctamente** — el period cambia en `page.tsx` pero el hook recalcula sobre `allProdEntries` sin filtrar por fecha.

**Análisis del flujo:**
```
page.tsx: const [period, setPeriod] = useState<Period>("all");
page.tsx: const data = useCuadrillasData(projectId);
  → useCuadrillasData NO recibe period como parámetro
  → Las métricas se calculan sobre TODAS las entries (sin filtro de fecha)
  → PeriodFilter cambia el estado pero NADA pasa con la data
```

**Solución:**
```
1. Pasar `period` como parámetro a useCuadrillasData
2. Dentro del hook, filtrar entries por rango de fecha según period
3. KPIs y tabla se recalculan con el período correcto
4. Ver sección 8.4 para el rediseño completo de la página
```

### 8.4 REDISEÑO: Página /cuadrillas necesita overhaul completo

**Problemas actuales:**
- Filtros no funcionan (ver 8.3)
- Componentes expandibles (`CrewAnalytics`) son confusos y cargados
- No hay filtro por proyecto ni por cuadrilla específica
- No hay detalle de producción diaria por cuadrilla
- Falta detalle de m² por día y por tipo de trabajo
- Layout mezclado: CRUD de cuadrillas + CRUD de work types + analytics en la misma página

**Rediseño propuesto:**
```
/dash/cuadrillas — Foco en GESTIÓN + RESUMEN

┌─────────────────────────────────────────────────────────────────┐
│ Cuadrillas                                  [+ Nueva cuadrilla] │
│                                                                  │
│ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐            │
│ │Cuadrillas│ │Compon.   │ │m² total  │ │Pago est. │            │
│ │    4     │ │   340    │ │ 1.250 m² │ │$6.250.000│            │
│ └──────────┘ └──────────┘ └──────────┘ └──────────┘            │
│                                                                  │
│  Período: [7d] [30d] [Todo]   Proyecto: [Todos ▾]               │
│                                                                  │
│ ┌────────────────────────────────────────────────────────────┐  │
│ │ Cuadrilla      │ Componentes │ m² totales │ Pago estimado  │  │
│ │───────────────────────────────────────────────────────────│  │
│ │ Equipo Norte   │     120     │    480 m²  │   $2.400.000   │  │
│ │ Equipo Sur     │      95     │    380 m²  │   $1.900.000   │  │
│ │ ...            │             │            │                │  │
│ └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│ Al hacer click en una fila → Drawer lateral con detalle:         │
│ ┌──────────────────────────────────────────┐                     │
│ │ Equipo Norte                    [Editar] │                     │
│ │                                          │                     │
│ │ Producción por día (últimos 7d)          │                     │
│ │ ┌─────────────┬─────────────────────┐    │                     │
│ │ │ Fecha       │ m² producidos       │    │                     │
│ │ │ 15/03       │ 68 m²               │    │                     │
│ │ │ 14/03       │ 45 m²               │    │                     │
│ │ │ 13/03       │ 72 m²               │    │                     │
│ │ └─────────────┴─────────────────────┘    │                     │
│ │                                          │                     │
│ │ Por tipo de trabajo                      │                     │
│ │ ┌─────────────┬──────┬──────────────┐    │                     │
│ │ │ Tipo        │ m²   │ Pago est.    │    │                     │
│ │ │ Montaje     │ 280  │ $1.400.000   │    │                     │
│ │ │ Panel SIP   │ 200  │ $1.000.000   │    │                     │
│ │ └─────────────┴──────┴──────────────┘    │                     │
│ │                                          │                     │
│ │ Filtros: Proyecto [Todos ▾]              │                     │
│ │          Componente [Todos ▾]            │                     │
│ └──────────────────────────────────────────┘                     │
│                                                                  │
│ ──────────── Tipos de Trabajo ─────────────────                  │
│ (se mantiene igual, CRUD de work types abajo)                    │
└─────────────────────────────────────────────────────────────────┘
```

**Cambios clave:**
1. **Quitar expandables** — reemplazar por drawer de detalle al click en fila
2. **Agregar filtro de proyecto** en la tabla principal
3. **KPIs respetan el período** (fix 8.3)
4. **Drawer de detalle** muestra:
   - Producción por día (tabla simple, fecha + m²)
   - Desglose por tipo de trabajo (tipo + m² + pago estimado)
   - Filtros de proyecto y componente dentro del drawer
5. **Tabla principal simple** — sin accordion, limpia, click → drawer
6. **Tipos de trabajo sigue abajo** pero separado limpiamente con Separator

---

## 9. 🎨 Mejoras de UI/UX

### 9.1 Cliente obligatorio al crear proyecto

**Estado actual:** `CreateProjectDialog` tiene el campo `client` como `(opcional)`. Sin embargo, `Project.client` está tipado como `string` (no optional). Si no se llena, se guarda como `""`.

**Problema:** La mayoría de las funcionalidades (facturación, reportes, respaldos) necesitan el nombre del cliente. Un proyecto sin cliente genera facturas incompletas.

**Solución:**
```
1. Quitar "(opcional)" del label del campo cliente
2. Agregar validación: if (!client.trim()) → no dejar guardar
3. Mensaje de validación: "El nombre del cliente es obligatorio"
4. Update CreateProjectDialog:
   - Label: "Cliente" (sin "(opcional)")
   - Validación en handleSubmit: name + code + client deben tener valor

UX:
┌──────────────────────────────────────┐
│ Crear proyecto                       │
│                                      │
│ Nombre del proyecto                  │
│ [________________________]           │
│                                      │
│ Código                               │
│ [________________________]           │
│                                      │
│ Cliente                              │
│ [________________________]           │
│                                      │
│           [Cancelar]  [Crear]        │
└──────────────────────────────────────┘
```

### 9.2 Guías de despacho → Drawer con detalle de componentes

**Estado actual:** Las guías de despacho (`guideNumber`) son solo un texto en una columna de la tabla de despachos. No hay vista agregada por guía. En facturación, los badges de guías enlazan a `/dash/despachos?guides=...` que filtra la tabla pero muestra cada entry individual.

**Problema:** El admin quiere ver rápidamente "qué fue en esta guía" sin tener que ir a despachos y buscar. Las guías son un agrupador natural que no se explota.

**Solución:**
```
Tanto en /dash/despachos como en /dash/facturacion:
  Al hacer click en un número de guía → Drawer lateral con detalle

┌──────────────────────────────────────────┐
│ Guía de Despacho #127           [Cerrar] │
│                                          │
│ Fecha: 15 de marzo de 2026              │
│ Destino: Obra Las Condes                │
│                                          │
│ Componentes despachados                  │
│ ┌────────────────┬───────┬──────────────┐│
│ │ Componente     │ Cant. │ Valor        ││
│ │─────────────────────────────────────── ││
│ │ Panel SIP 2.4m │   20  │ $1.700.000  ││
│ │ Panel SIP 1.2m │   15  │   $975.000  ││
│ │ Viga principal │   10  │   $850.000  ││
│ │                │       │             ││
│ │ Kit Materiales │       │             ││
│ │ Tornillos 3"   │  200  │    $40.000  ││
│ │ Adhesivo SIP   │   50  │   $125.000  ││
│ └────────────────┴───────┴──────────────┘│
│                                          │
│ Total guía: $3.690.000                   │
│ Estado: [Badge: Sin facturar]            │
│                                          │
│ [Facturar esta guía]                     │
└──────────────────────────────────────────┘

Estilo: Similar a RankingCard — barras proporcionales + detalle limpio
Separar Componentes de Materiales con un divider y sub-heading
```

**Implementación:**
```
1. Componente: GuideDetailDrawer.tsx (compartido entre despachos y facturación)
2. Props: guideNumber, entries[], productMap, variableMap
3. Agrupa entries por tipología → variable, calcula totales
4. Si está en facturación, botón "Facturar esta guía" abre el dialog de crear factura
   con la guía pre-seleccionada
```

### 9.3 Pago de cuadrilla por mes (simplificación)

**Estado actual:** `/dash/pagos` genera reportes con 4 campos: Proyecto + Cuadrilla + Fecha desde + Fecha hasta. El billing queda asociado a un proyecto específico.

**Problema:** En la práctica, las cuadrillas trabajan en múltiples proyectos. El admin quiere pagar "a Equipo Norte todo el mes de marzo" sin tener que generar un reporte por cada proyecto.

**Rediseño propuesto:**
```
/dash/pagos — Simplificación

┌────────────────────────────────────────────────────────────────┐
│ Pagos Cuadrillas                                               │
│                                                                 │
│ ┌──────────────────────────────────────────────────────────┐   │
│ │ Generar reporte de pago                                   │   │
│ │                                                           │   │
│ │  Cuadrilla          Mes                                   │   │
│ │  [Equipo Norte ▾]   [Marzo 2026 ▾]                       │   │
│ │                                                           │   │
│ │                              [Generar reporte]            │   │
│ └──────────────────────────────────────────────────────────┘   │
│                                                                 │
│ ═══════════════════════════════════════════════════════════════ │
│                                                                 │
│  Filtros:                                                       │
│  Fecha: [Marzo 2026 ▾]     Cuadrilla: [Todas ▾]               │
│  Proyecto: [Todos ▾]       Estado: [Todos ▾]                   │
│                                                                 │
│ ┌────────────────────────────────────────────────────────────┐ │
│ │ Cuadrilla      │ Mes           │ Total       │ Estado      │ │
│ │─────────────────────────────────────────────────────────── │ │
│ │ Equipo Norte   │ Marzo 2026    │ $2.400.000  │ Borrador   │ │
│ │ Equipo Norte   │ Febrero 2026  │ $2.100.000  │ Pagado     │ │
│ │ Equipo Sur     │ Marzo 2026    │ $1.900.000  │ Aprobado   │ │
│ └────────────────────────────────────────────────────────────┘ │
│                                                                 │
│ Click en fila → Drawer con detalle del reporte:                 │
│ ┌──────────────────────────────────────────┐                    │
│ │ Equipo Norte — Marzo 2026       [Estado] │                    │
│ │                                          │                    │
│ │ Resumen por proyecto:                    │                    │
│ │  📋 Casas Valparaíso    $1.200.000       │                    │
│ │  📋 Torre Central       $1.200.000       │                    │
│ │                                          │                    │
│ │ Detalle de producción:                   │                    │
│ │ ┌────────┬──────┬────┬────────┬────────┐ │                    │
│ │ │Proyecto│Comp. │ m² │Tarifa  │Subtotal│ │                    │
│ │ │Casas V │Panel │240 │$5.000  │$1.2M   │ │                    │
│ │ │Torre C │Viga  │200 │$6.000  │$1.2M   │ │                    │
│ │ └────────┴──────┴────┴────────┴────────┘ │                    │
│ │                                          │                    │
│ │ Total: $2.400.000                        │                    │
│ │                                          │                    │
│ │ [Aprobar]  [Marcar pagado]  [Eliminar]   │                    │
│ └──────────────────────────────────────────┘                    │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

**Cambios clave:**
1. **Generación simplificada:** Solo 2 campos: Cuadrilla + Mes (default: mes actual)
   → Backend suma toda la producción de esa cuadrilla en ese mes, cross-project
2. **Tabla principal:** Muestra Cuadrilla + Mes + Total + Estado (no proyecto)
3. **Drawer de detalle:** 
   - Resumen por proyecto (subtotales agrupados)
   - Detalle completo: proyecto, componente, m², tarifa, subtotal
4. **Filtros debajo:** Fecha (mes), Cuadrilla, Proyecto, Estado
   - Fecha y cuadrilla a la izquierda
   - Proyecto y estado a la derecha
5. **Backend:** Nueva Cloud Function `generateMonthlyBilling(crewId, month)` que:
   - Busca production entries del crew en ese mes (todos los proyectos)
   - Calcula m² × tarifa para cada entry
   - Guarda billingEntry con `month: "2026-03"` en vez de `projectId + dateRange`

### 9.4 KPIs Ranking tooltips se cortan → Hacerlos portal

**Estado actual:** `RankingCard.tsx` usa tooltips con posición `absolute -bottom-6 z-20`. El contenedor padre tiene `max-h-[340px] overflow-y-auto`. Los tooltips de items cerca del borde inferior son cortados por el overflow del contenedor.

**Análisis técnico:**
```
Container: <div className="max-h-[340px] overflow-y-auto">
  Row: <div className="relative">
    Tooltip: <div className="absolute -bottom-6 z-20">
      → CORTADO por overflow del container padre
    </div>
  </div>
</div>
```

**Solución:** Usar `createPortal` de React para renderizar el tooltip fuera del contenedor scrolleable. 

```tsx
// Cambio en RankingCard.tsx
import { createPortal } from "react-dom";

// En el handler de hover, guardar las coordenadas absolutas del item
const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
const [tooltipText, setTooltipText] = useState("");

function handleMouseEnter(e: React.MouseEvent, text: string) {
  const rect = e.currentTarget.getBoundingClientRect();
  setTooltipPos({ x: rect.left + 10, y: rect.bottom + 4 });
  setTooltipText(text);
}

function handleMouseLeave() {
  setTooltipPos(null);
}

// Render del portal tooltip (fuera del overflow container)
{tooltipPos && createPortal(
  <div
    className="fixed bg-gray-900 text-white text-xs font-medium px-2 py-1 rounded-md z-50 pointer-events-none"
    style={{ left: tooltipPos.x, top: tooltipPos.y }}
  >
    {tooltipText}
  </div>,
  document.body
)}
```

**Beneficios:**
- Tooltip nunca se corta por overflow de ningún padre
- Posición fixa respecto al viewport
- z-50 asegura que queda sobre todo
- `pointer-events-none` evita interferencia con hover

### 9.5 Producción del día en página Inicio

**Estado actual:** La página Inicio (`/dash`) tiene Calendar, UniversalChart y KpiSection. No hay un resumen de "qué se produjo hoy".

**Problema:** El admin entra cada día y quiere ver rápidamente: "¿cuánto se produjo hoy? ¿qué cuadrillas trabajaron? ¿en qué?"

**Solución:**
```
Componente: DailyProductionSummary.tsx
Ubicación: apps/web/src/app/(main)/dash/_components/DailyProductionSummary.tsx

Posición en page.tsx: debajo del Calendar, arriba del KpiSection.
Único cuando no hay producción hoy: empty state con "Sin producción registrada hoy"

Diseño:
┌─────────────────────────────────────────────────────────────────┐
│ Producción de hoy — 15 de marzo                                 │
│                                                                  │
│ ┌──────────────────────────── ┬ ──────────────────────────────┐ │
│ │ Por cuadrilla               │ Por tipo de trabajo           │ │
│ │                             │                               │ │
│ │ Equipo Norte    ██████ 68m²│ Montaje        ██████████ 95m² │ │
│ │ Equipo Sur      ████── 45m²│ Panel SIP      ████──── 53m²  │ │
│ │ Equipo Centro   ███─── 32m²│ Instalación    ██────── 32m²  │ │
│ │                             │ Revestimiento  █─────── 15m²  │ │
│ │ Total       145 m²         │ Total       145 m²            │ │
│ └─────────────────────────────┴───────────────────────────────┘ │
│                                                                  │
│ 23 componentes registrados en 3 proyectos                        │
└─────────────────────────────────────────────────────────────────┘

Estilo:
- Card con bg-white, rounded-xl, border border-gray-200/50
- Barras proporcionales estilo RankingCard (ancho relativo al máximo)
- Dos columnas en md:, stack en mobile
- text-sm font-medium para labels, text-2xl font-medium para totales
- Si no hay producción hoy → empty state compacto:
  "Sin producción registrada hoy" (text-sm text-gray-400, sin ícono grande)
```

**Data source:**
```typescript
// En useDashboardData o hook propio
const todayEntries = rawProdEntries.filter(e => e.date === todayStr);

// Por cuadrilla
const byCrew = groupBy(todayEntries, "crewId");
// m² = quantity × variable.m2 (del effectiveVariables map)

// Por tipo de trabajo  
const byWorkType = groupBy(todayEntries, "workTypeId");
// m² = quantity × variable.m2
```

---

## 10. �🔍 Mejoras adicionales detectadas

### 10.1 Sin validación de datos duplicados a nivel global

**Problema:** Production entries tienen ID determinístico `${projectId}_${variableId}_${crewId}_${workTypeId}_${date}` que previene duplicados exactos. Pero dispatch entries usan `auto-id` — se pueden crear despachos duplicados si el usuario hace doble click.

**Solución:** Debounce en el frontend + ID determinístico en dispatch: `${projectId}_${variableId}_${date}_${timestamp}` o check server-side de duplicados recientes (mismos campos, mismo minuto).

### 10.2 Sin límite de registros por día

**Problema:** Un usuario puede registrar 1.000 production entries para el mismo día (error de UI o script). No hay rate-limit.

**Solución:** Cloud Function valida: máximo N entries por `(projectId, date, userId)` por hora. Ejemplo: 50 entries/hora máximo. Protege contra errores y uso malicioso.

### 10.3 Fechas futuras permitidas

**Problema:** Se puede registrar producción para una fecha en el futuro (2027-01-01). No hay validación.

**Solución:** Backend valida `entry.date <= today`. Excepción: planificación futura si se implementa.

### 10.4 Sin notificaciones al admin sobre anomalías

**Problema:** Si el stock se acerca a 0, si hay facturas vencidas, si un respaldo falla — nadie se entera.

**Solución futura:** Sistema de alertas:
- Stock por debajo de umbral → email al admin
- Factura sin pagar > 30 días → alerta en dashboard
- Backup fallido → email + log en Firestore
- Cambio de precio > 20% → confirmación extra

### 10.5 Sin idempotencia en Cloud Functions

**Problema:** Si una Cloud Function falla a mitad de una cascada (ej: borró 3 de 5 subcollections y la función crasheó), la data queda en estado inconsistente.

**Solución:** Usar Firestore Batched Writes (ya se usa parcialmente) con rollback strategy. Para operaciones grandes, usar una "state machine" en el documento: `deletionState: "pending" | "in-progress" | "completed" | "failed"`, con un cleanup job que retoma operaciones fallidas.

### 10.6 `updatedBy` ausente en todas las entidades

**Problema:** Solo se guarda `createdBy`. Si un usuario edita un registro, no queda rastro de quién lo modificó.

**Solución:** Agregar `updatedBy: string` y `updatedAt: Timestamp` en TODAS las update functions.

---

## 11. 📋 Checklist de Mejoras — Priorizado (actualizado)

### 🔴 Crítico (hacer ya)

| # | Mejora | Sección | Esfuerzo | Estado |
|---|--------|---------|----------|--------|
| 1 | Fix `AuthContext` dependency `[user]` → `[]` | §1 | 5 min | ✅ Hecho |
| 2 | Fix `loadAllData` stale closure + doble disparo | §1 | 1 hora | ✅ Hecho |
| 3 | `dataLoading` iniciar en `true` | §1 | 5 min | ✅ Hecho |
| 4 | Fix borrado de cuadrilla → archivar si tiene historial | §3.1 | 2 horas | 🔲 Backend |
| 5 | Fix cascada product/variable → bloquear si tiene facturas/billing | §3.2-3.3 | 2 horas | 🔲 Backend |
| 6 | Fix borrado de proyecto → bloquear si tiene facturas unpaid | §3.8 | 1 hora | 🔲 Backend |
| 7 | Fix borrado de work type → verificar variables con workTypeIds | §3.9 | 1 hora | 🔲 Backend |
| 8 | 🆕 Fix creación de materiales (schema + frontend payload) | §8.1 | 2 horas | ✅ Hecho |
| 9 | 🆕 Fix creación inline de work types (duplicados + input ancho) | §8.2 | 1 hora | ✅ Hecho |
| 10 | 🆕 Fix filtros de /cuadrillas que no actualizan data | §8.3 | 1 hora | ✅ Hecho |

### 🟡 Alto (próximo sprint)

| # | Mejora | Sección | Esfuerzo | Estado |
|---|--------|---------|----------|--------|
| 11 | Cloud Function agregada `getDashboardData` (elimina N+1) | §5 | 4 horas | 🔲 Backend |
| 12 | Snapshot `unitPrice` + `totalValue` en DispatchEntry | §3.4 | 3 horas | 🔲 Backend |
| 13 | Snapshot `m2Snapshot` en ProductionEntry | §3.5 | 2 horas | 🔲 Backend |
| 14 | Migración backfill de snapshots en entries existentes | §4 | 2 horas | 🔲 Backend |
| 15 | Separar store slices para `/dash` vs `/dash/produccion` | §1 | 3 horas | ✅ Hecho |
| 16 | Transactions en stock operations (dispatch/prod) | §3.7 | 3 horas | 🔲 Backend |
| 17 | Sistema de respaldo semanal (Cloud Function + Storage) | §6 | 6 horas | 🔲 Backend |
| 18 | Página `/dash/respaldos` (UI + descarga ZIP) | §6 | 4 horas | 🔲 Backend + Frontend |
| 19 | Soft-delete en todas las entidades principales | §3 | 8 horas | 🔲 Backend |
| 20 | 🆕 Cloud Function bulk `bulkCreateVariables` | §7.1 | 3 horas | 🔲 Backend |
| 21 | 🆕 Drawer tipología más ancho (30.5rem → 36rem) | §7.3 | 1 hora | ✅ Hecho |
| 22 | 🆕 Cliente obligatorio al crear proyecto | §9.1 | 30 min | ✅ Hecho |
| 23 | 🆕 Guía de despacho → Drawer con detalle componentes | §9.2 | 4 horas | ✅ Hecho |
| 24 | 🆕 Rediseño pago cuadrilla por mes (no por proyecto) | §9.3 | 8 horas | ✅ Hecho |
| 25 | 🆕 KPIs Ranking tooltips → portal (fix overflow) | §9.4 | 1 hora | ✅ Hecho |
| 26 | 🆕 Resumen producción del día en Inicio | §9.5 | 3 horas | ✅ Hecho |
| 27 | 🆕 Rediseño completo /cuadrillas (tabla + drawer detalle) | §8.4 | 6 horas | ✅ Hecho |

### 🟢 Mejora (backlog)

| # | Mejora | Sección | Esfuerzo | Estado |
|---|--------|---------|----------|--------|
| 28 | Audit log (quién borró/editó qué) | §10 | 6 horas | 🔲 Backend |
| 29 | Price history con `effectiveFrom` dates | §4 | 6 horas | 🔲 Backend |
| 30 | Paginación server-side en entries | §5 | 4 horas | 🔲 Backend |
| 31 | React Query / SWR para cache + deduplicación | §5 | 8 horas | 🔲 Pendiente |
| 32 | `updatedBy` + `updatedAt` en todas las entidades | §10.6 | 2 horas | 🔲 Backend |
| 33 | Rate-limit de entries por usuario/hora | §10.2 | 2 horas | 🔲 Backend |
| 34 | Validación de fechas futuras en backend | §10.3 | 30 min | 🔲 Backend |
| 35 | Debounce + dedup en dispatch creation | §10.1 | 1 hora | ✅ Hecho |
| 36 | Alertas de anomalías (stock bajo, facturas vencidas, backup fallido) | §10.4 | 8 horas | 🔲 Backend |
| 37 | Idempotencia en cascada de borrado (state machine) | §10.5 | 4 horas | 🔲 Backend |
| 38 | 🆕 Cloud Function `duplicateProduct` server-side | §7.2 | 2 horas | 🔲 Backend |
| 39 | 🆕 Refactor facturación: extraer hooks + components (627→280 líneas) | §9.2 | 3 horas | ✅ Hecho |
| 40 | 🆕 Refactor pagos: extraer hooks + components (531→290 líneas) | §9.3 | 3 horas | ✅ Hecho |
| 41 | 🆕 Refactor despachos: extraer hooks + components (514→260 líneas) | §9.2 | 3 horas | ✅ Hecho |
| 42 | 🆕 Refactor producción: extraer hooks + components (603→250 líneas) | §9.2 | 3 horas | ✅ Hecho |
| 43 | 🆕 Eliminar CrewAnalytics.tsx huérfano (477 líneas) | §8.4 | 5 min | ✅ Hecho |

---

## 12. Resumen de riesgos actuales

```
╔═══════════════════════════════════════════════════════════════════════════╗
║  RIESGO                          │  PROBABILIDAD  │  IMPACTO            ║
╠═══════════════════════════════════════════════════════════════════════════╣
║  Sitio congelado                 │  ✅ Resuelto   │  (stale closure fix)║
║  Stock negativo (crew del)       │  Media         │  Data corrupta      ║
║  Stock negativo (race cond)      │  Baja          │  Data corrupta      ║
║  Precio retroactivo              │  Alta          │  KPIs incorrectos   ║
║  Borrado sin undo                │  Media         │  Pérdida irrevers.  ║
║  Facturas huérfanas              │  Media         │  Reportes rotos     ║
║  Proyecto borrado con $$         │  Baja          │  Pérdida financiera ║
║  Sin auditoría                   │  Constante     │  No trazabilidad    ║
║  Sin respaldos                   │  Constante     │  Riesgo catastrófico║
║  N+1 queries                     │  Constante     │  Lentitud escalable ║
║  Entries duplicados (disp)       │  Baja          │  Data inflada       ║
║  Fechas futuras                  │  Baja          │  Data inconsistente ║
║  🆕 Materiales no se crean       │  ✅ Resuelto   │  (schema+payload)   ║
║  🆕 Work types duplicados        │  ✅ Resuelto   │  (frontend check)   ║
║  🆕 Filtros cuadrillas rotos     │  ✅ Resuelto   │  (filteredProd)     ║
║  🆕 Tooltip cortado KPIs         │  ✅ Resuelto   │  (createPortal)     ║
║  🆕 Pagos no escalan multi-proy  │  ✅ Resuelto   │  (crew+month model) ║
║  🆕 Sin producción diaria Inicio │  ✅ Resuelto   │  (DailyProdSummary) ║
║  🆕 Pages >500 líneas sin split  │  ✅ Resuelto   │  (hooks+components) ║
╚═══════════════════════════════════════════════════════════════════════════╝
```
