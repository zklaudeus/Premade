# Despacho Multi-Proyecto — Análisis y Propuesta

## 🧒 Explicación Simple

**Hoy:**
Un camión sale con una guía. Esa guía solo puede llevar componentes de **UN** proyecto y **UNA** tipología.
Si el camión lleva paneles de "Proyecto Casas" tipología "Casa A" Y de tipología "Casa B", hay que crear **dos despachos separados** con la misma guía, eligiendo producto cada vez.

**El problema:**
En la realidad, el camión sale con UNA guía que lleva de todo: paneles de Casa A, paneles de Casa B, materiales, incluso de proyectos distintos. Hacer varios despachos separados es lento y confuso.

**Lo que queremos:**
Un solo flujo donde bajo **una guía** se pueda agregar cualquier combinación de componentes y materiales, de cualquier proyecto y tipología.

---

## 📊 Situación Actual

### Modelo de datos actual
```
dispatchEntries/{id}
  ├── projectId      ← UN proyecto
  ├── productId      ← UNA tipología
  ├── variableId     ← UN componente/material
  ├── quantity
  ├── date
  ├── guideNumber    ← el Nº de guía (string opcional)
  ├── invoiced       ← boolean
  └── ...
```
Cada `DispatchEntry` es **1 línea**: un componente específico, de una tipología, de un proyecto.

### Flujo UI actual (EntryWizardDialog)
```
Paso 1: Elegir "Despacho"
Paso 2: Elegir modo ("Kit completo" o "Desglosado")
Paso 3: Elegir Proyecto → Tipología    ← AQUÍ está la limitación
Paso 4: Ingresar cantidades de esa tipología
Paso 5: N° de guía (opcional)
Paso 6: Guardar
```
Para despachar de otra tipología u otro proyecto → repetir todo el wizard con la misma guía manualmente.

### Lo que YA funciona bien
- **GuideDetailDrawer** ya agrupa por `productId` al mostrar una guía → funciona con multi-tipología
- **print-guide.ts** ya agrupa por producto → funciona con multi-tipología
- **Facturación** agrupa guías por `guideNumber` desde entries → funciona con multi-proyecto
- **DispatchEntry** individual NO necesita cambiar → cada entry sigue siendo 1 línea

---

## ✅ Buena noticia: el modelo de datos NO necesita cambiar

Cada `DispatchEntry` ya tiene `projectId + productId + variableId` independientes.
Si dos entries tienen el mismo `guideNumber`, ya se agrupan correctamente en:
- GuideDetailDrawer ✅
- print-guide ✅  
- Facturación ✅

**Lo único que hay que cambiar es el WIZARD de ingreso (UI).**

---

## 🎨 Wireframe del Nuevo Wizard

### Flujo propuesto

```
┌─────────────────────────────────────────────┐
│  ¿Qué quieres registrar?                   │
│  ┌──────────┐  ┌──────────┐                 │
│  │Producción│  │ Despacho │  ← igual        │
│  └──────────┘  └──────────┘                 │
└─────────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────┐
│  Tipo de despacho                           │
│  ┌──────────┐  ┌──────────┐                 │
│  │   Kit    │  │Desglosado│  ← igual        │
│  │ completo │  │          │                 │
│  └──────────┘  └──────────┘                 │
└─────────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────┐
│  Despacho — Guía de despacho        25/03   │
│                                             │
│  N° de guía                                 │
│  ┌─────────────────────────────────┐        │
│  │ Ej: 001234                      │        │
│  └─────────────────────────────────┘        │
│                                    NUEVO    │
│  ─── Líneas de despacho ───────────         │
│                                             │
│  ┌─ Proyecto Casas Valpo ──────────────┐    │
│  │  Tipología: Casa A                  │    │
│  │  ┌──────────────────────────────┐   │    │
│  │  │ Panel Lateral    Stock:42 [8]│   │    │
│  │  │ Panel Frontal    Stock:30 [4]│   │    │
│  │  │ Viga Principal   Stock:20 [0]│   │    │
│  │  └──────────────────────────────┘   │    │
│  └─────────────────────────────────────┘    │
│                                             │
│  ┌─ Proyecto Casas Valpo ──────────────┐    │
│  │  Tipología: Casa B                  │    │
│  │  ┌──────────────────────────────┐   │    │
│  │  │ Panel Piso      Stock:15 [6]│    │    │
│  │  └──────────────────────────────┘   │    │
│  └─────────────────────────────────────┘    │
│                                             │
│  ┌──────────────────────────────────────┐   │
│  │  + Agregar otra tipología             │   │
│  └──────────────────────────────────────┘   │
│                                             │
│  ┌──────────────────────────────────────┐   │
│  │           Guardar despacho           │   │
│  └──────────────────────────────────────┘   │
└─────────────────────────────────────────────┘
```

### Paso a paso del nuevo flujo

1. **Tipo** → "Despacho" (igual)
2. **Modo** → "Kit completo" o "Desglosado" (igual)
3. **NUEVO — Guía primero**: Se pide N° de guía al inicio (antes era al final)
4. **Agregar tipología**: Seleccionar Proyecto → Tipología → aparecen sus componentes/materiales
5. **Ingresar cantidades** para esa tipología
6. **"+ Agregar otra tipología"**: Botón que permite agregar otra combinación proyecto+tipología a la misma guía
7. **Guardar**: Crea N `DispatchEntry` (uno por cada componente con cantidad > 0), todos con el mismo `guideNumber`

### Para modo "Kit completo" multi-tipología:
Cada bloque de tipología tiene su propio campo "Cantidad de tipologías" y muestra el preview de componentes calculados.

---

## 🔧 Qué Cambia Técnicamente

### Puntos de entrada al wizard (reutilización)
El `EntryWizardDialog` se usa en **2 páginas**:

| Página | Archivo | Prop |
|--------|---------|------|
| **Dashboard** | `dash/page.tsx` | Sin `defaultEntryType` (elige producción o despacho) |
| **Despachos** | `dash/despachos/page.tsx` | `defaultEntryType="despacho"` (salta paso 1) |

Ambas usan **el mismo componente** → refactoreando `EntryWizardDialog` una vez, las dos páginas se benefician automáticamente. No hay formularios duplicados.

### Frontend (EntryWizardDialog)

| Aspecto | Antes | Después |
|---------|-------|---------|
| Proyecto + Tipología | Se elige 1 vez | Se puede agregar N veces |
| N° de guía | Se pide al final | Se pide al inicio (paso 3) |
| Estado interno | `projectId`, `productId` (singulares) | `blocks[]` — array de `{ projectId, productId, rows[], housesCount? }` |
| Submit | 1 llamada a `bulkCreateDispatch` | N llamadas (1 por bloque) con mismo `guideNumber` |

**Componentes internos reutilizados (no se duplican):**
- `ProjectSelect`, `ProductSelect` → se reutilizan dentro de cada bloque
- `ComponentSearch` → se reutiliza dentro de cada bloque para filtrar componentes
- `QuantityRow` / input de cantidades → misma lógica, repetida por bloque
- `stockMap` → se calcula una vez con todas las entries del proyecto, compartido entre bloques del mismo proyecto

### Backend (Cloud Functions)
**NO cambia nada.** Cada bloque genera una llamada independiente a `bulkCreateDispatch` con el mismo `guideNumber`. El backend ya acepta esto.

### Modelo de datos (Firestore)
**NO cambia nada.** Cada `DispatchEntry` sigue siendo una línea individual. El `guideNumber` es el pegamento que las agrupa.

### Componentes de visualización
**NO cambian.** `GuideDetailDrawer`, `print-guide.ts`, y facturación ya agrupan por `guideNumber` → `productId` → variables.

### Lo que SÍ necesita ajuste menor
- **GuideDetailDrawer**: Actualmente agrupa por `productId` pero no muestra el nombre del proyecto. Con multi-proyecto, debería agrupar: **Proyecto → Tipología → Componentes**. Es un ajuste cosmético menor.
- **print-guide.ts**: Mismo ajuste — agregar nivel de agrupación por proyecto.

---

## 📐 Estado Interno del Nuevo Wizard

```typescript
interface DispatchBlock {
  id: string;           // uuid para key
  projectId: string;
  productId: string;
  mode: "complete" | "panels";
  housesCount: string;  // solo para modo "complete"
  rows: QuantityRow[];  // componentes + materiales con cantidades
}

// El wizard mantiene:
const [blocks, setBlocks] = useState<DispatchBlock[]>([]);
const [guideNumber, setGuideNumber] = useState("");

// Submit itera blocks y llama bulkCreateDispatch para cada uno
```

---

## ⚠️ Consideraciones de UX

1. **No sobrecomplicar**: Si solo despachan 1 tipología (caso común), el flujo es casi igual al actual — solo se movió el N° de guía arriba.
2. **"+ Agregar" es opcional**: El botón aparece discreto. El 80% de las veces no lo necesitan.
3. **Cada bloque es colapsable**: Para que no sea abrumador con muchos bloques.
4. **Validación de stock por bloque**: Se valida independientemente para cada tipología.
5. **Eliminar bloque**: Botón X para quitar un bloque si se agregó por error.

---

## 📋 Resumen de Impacto

| Capa | ¿Cambia? | Esfuerzo |
|------|----------|----------|
| Firestore schema | ❌ No | — |
| Cloud Functions | ❌ No | — |
| Tipos (`@premade/types`) | ❌ No | — |
| `dispatch-store.ts` | ❌ No | — |
| `EntryWizardDialog.tsx` | ✅ Sí | Alto (refactor wizard steps + state) |
| → `dash/page.tsx` (dashboard) | ❌ No | Se beneficia automático (usa el mismo wizard) |
| → `dash/despachos/page.tsx` | ❌ No | Se beneficia automático (usa el mismo wizard) |
| `ProjectSelect`, `ProductSelect`, `ComponentSearch` | ❌ No | Se reutilizan tal cual dentro del wizard |
| `GuideDetailDrawer.tsx` | ✅ Menor | Bajo (agregar agrupación por proyecto) |
| `print-guide.ts` | ✅ Menor | Bajo (agregar nivel proyecto) |
| Página despachos | ❌ No | — |
| KPIs / estadísticas | ❌ No | — |
| Facturación | ❌ No | — |
| Tests existentes | ❌ No | — |

**Conclusión**: Es 95% un cambio de UI en el wizard. El modelo de datos y backend están preparados.
