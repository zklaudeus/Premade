# Análisis Profundo — Data, Backend y Lógica

## Resumen Ejecutivo

Se detectaron **5 problemas críticos**, **6 problemas altos** y múltiples mejoras en cuatro áreas: estabilidad del frontend, integridad de datos, manejo de precios/tarifas, y respaldo de información. Este documento cubre cada escenario de error que puede dañar la data y su solución, más un sistema completo de respaldos semanales.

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

## 7. 🔍 Mejoras adicionales detectadas

### 7.1 Sin validación de datos duplicados a nivel global

**Problema:** Production entries tienen ID determinístico `${projectId}_${variableId}_${crewId}_${workTypeId}_${date}` que previene duplicados exactos. Pero dispatch entries usan `auto-id` — se pueden crear despachos duplicados si el usuario hace doble click.

**Solución:** Debounce en el frontend + ID determinístico en dispatch: `${projectId}_${variableId}_${date}_${timestamp}` o check server-side de duplicados recientes (mismos campos, mismo minuto).

### 7.2 Sin límite de registros por día

**Problema:** Un usuario puede registrar 1.000 production entries para el mismo día (error de UI o script). No hay rate-limit.

**Solución:** Cloud Function valida: máximo N entries por `(projectId, date, userId)` por hora. Ejemplo: 50 entries/hora máximo. Protege contra errores y uso malicioso.

### 7.3 Fechas futuras permitidas

**Problema:** Se puede registrar producción para una fecha en el futuro (2027-01-01). No hay validación.

**Solución:** Backend valida `entry.date <= today`. Excepción: planificación futura si se implementa.

### 7.4 Sin notificaciones al admin sobre anomalías

**Problema:** Si el stock se acerca a 0, si hay facturas vencidas, si un respaldo falla — nadie se entera.

**Solución futura:** Sistema de alertas:
- Stock por debajo de umbral → email al admin
- Factura sin pagar > 30 días → alerta en dashboard
- Backup fallido → email + log en Firestore
- Cambio de precio > 20% → confirmación extra

### 7.5 Sin idempotencia en Cloud Functions

**Problema:** Si una Cloud Function falla a mitad de una cascada (ej: borró 3 de 5 subcollections y la función crasheó), la data queda en estado inconsistente.

**Solución:** Usar Firestore Batched Writes (ya se usa parcialmente) con rollback strategy. Para operaciones grandes, usar una "state machine" en el documento: `deletionState: "pending" | "in-progress" | "completed" | "failed"`, con un cleanup job que retoma operaciones fallidas.

### 7.6 `updatedBy` ausente en todas las entidades

**Problema:** Solo se guarda `createdBy`. Si un usuario edita un registro, no queda rastro de quién lo modificó.

**Solución:** Agregar `updatedBy: string` y `updatedAt: Timestamp` en TODAS las update functions.

---

## 8. 📋 Checklist de Mejoras — Priorizado (actualizado)

### 🔴 Crítico (hacer ya)

| # | Mejora | Esfuerzo |
|---|--------|----------|
| 1 | Fix `AuthContext` dependency `[user]` → `[]` | 5 min |
| 2 | Fix `loadAllData` stale closure + doble disparo | 1 hora |
| 3 | `dataLoading` iniciar en `true` | 5 min |
| 4 | Fix borrado de cuadrilla → archivar si tiene historial, bloquear hard-delete | 2 horas |
| 5 | Fix cascada product/variable → bloquear si tiene facturas/billing, ofrecer archivar | 2 horas |
| 6 | Fix borrado de proyecto → bloquear si tiene facturas unpaid, ofrecer archivar | 1 hora |
| 7 | Fix borrado de work type → verificar variables con workTypeIds, admin-only | 1 hora |

### 🟡 Alto (próximo sprint)

| # | Mejora | Esfuerzo |
|---|--------|----------|
| 8 | Cloud Function agregada `getDashboardData` (elimina N+1) | 4 horas |
| 9 | Snapshot `unitPrice` + `totalValue` en DispatchEntry | 3 horas |
| 10 | Snapshot `m2Snapshot` en ProductionEntry | 2 horas |
| 11 | Migración backfill de snapshots en entries existentes | 2 horas |
| 12 | Separar store slices para `/dash` vs `/dash/produccion` | 3 horas |
| 13 | Transactions en stock operations (dispatch create/delete, prod delete) | 3 horas |
| 14 | Sistema de respaldo semanal (Cloud Function + Storage) | 6 horas |
| 15 | Página `/dash/respaldos` (UI + descarga ZIP) | 4 horas |
| 16 | Soft-delete en todas las entidades principales | 8 horas |

### 🟢 Mejora (backlog)

| # | Mejora | Esfuerzo |
|---|--------|----------|
| 17 | Audit log (quién borró/editó qué) | 6 horas |
| 18 | Price history con `effectiveFrom` dates | 6 horas |
| 19 | Paginación server-side en entries | 4 horas |
| 20 | React Query / SWR para cache + deduplicación | 8 horas |
| 21 | `updatedBy` + `updatedAt` en todas las entidades | 2 horas |
| 22 | Rate-limit de entries por usuario/hora | 2 horas |
| 23 | Validación de fechas futuras en backend | 30 min |
| 24 | Debounce + dedup en dispatch creation | 1 hora |
| 25 | Alertas de anomalías (stock bajo, facturas vencidas, backup fallido) | 8 horas |
| 26 | Idempotencia en cascada de borrado (state machine) | 4 horas |

---

## 9. Resumen de riesgos actuales

```
╔══════════════════════════════════════════════════════════════════════╗
║  RIESGO                    │  PROBABILIDAD  │  IMPACTO              ║
╠══════════════════════════════════════════════════════════════════════╣
║  Sitio congelado           │  Alta          │  UX inutilizable      ║
║  Stock negativo (crew del) │  Media         │  Data corrupta         ║
║  Stock negativo (race cond)│  Baja          │  Data corrupta         ║
║  Precio retroactivo        │  Alta          │  KPIs incorrectos      ║
║  Borrado sin undo          │  Media         │  Pérdida irreversible  ║
║  Facturas huérfanas        │  Media         │  Reportes rotos        ║
║  Proyecto borrado con $$   │  Baja          │  Pérdida financiera    ║
║  Sin auditoría             │  Constante     │  No trazabilidad       ║
║  Sin respaldos             │  Constante     │  Riesgo catastrófico   ║
║  N+1 queries               │  Constante     │  Lentitud escalable    ║
║  Entries duplicados (disp) │  Baja          │  Data inflada          ║
║  Fechas futuras            │  Baja          │  Data inconsistente    ║
╚══════════════════════════════════════════════════════════════════════╝
```
