# Mejoras de Diseño — Premade Producción

Documento vivo que describe las mejoras de UI/UX planificadas e implementadas.

---

## 1. Project Switcher en Header

### Estado: 🔄 En progreso

### Problema
La lista de proyectos vive en el body del dashboard como links grandes.
Ocupa espacio vertical valioso y no escala bien con muchos proyectos.

### Solución
Mover la navegación de proyectos al **header** como un dropdown elegante estilo Apple.

### Diseño

```
┌─────────────────────────────────────────────────────────────┐
│  [Logo]          ▾ Todos los proyectos         [Mock] [User]│
└─────────────────────────────────────────────────────────────┘
```

**Dropdown (al hacer click):**
```
┌────────────────────────────┐
│  ✓  Todos los proyectos    │
│     Casas Valparaíso       │
│     Edificio Santiago       │
│     Bodega Rancagua         │
│  ──────────────────────────│
│  +  Crear nuevo proyecto    │
└────────────────────────────┘
```

### Especificaciones

| Propiedad | Valor |
|-----------|-------|
| Trigger | Texto del proyecto activo + chevron ▾ (IconChevronDown) |
| Default | "Todos los proyectos" (vista global agregada) |
| Items | Todos los proyectos del store |
| Acción final | "Crear nuevo proyecto" abre CreateProjectDialog |
| Animación | `animate-in fade-in slide-in-from-top-2` (Radix default) |
| Ubicación | Header, centro-izquierda (después del logo) |
| Ancho dropdown | `w-72` con `max-h-80 overflow-y-auto` |

### Comportamiento
- **"Todos los proyectos"** → Dashboard muestra KPIs agregados (comportamiento actual)
- **Proyecto específico** → Dashboard filtra TODA la data a ese proyecto
- **"Crear nuevo proyecto"** → Abre `CreateProjectDialog` (ya existente)
- El proyecto seleccionado persiste en la URL o en estado global
- Cambiar proyecto re-filtra entries, KPIs, charts y tables

### Componente: `ProjectSwitcher.tsx`
Ubicación: `components/ProjectSwitcher.tsx` (compartido, usado en layout)

```tsx
// Estilo del trigger en header
<button className="flex items-center gap-2 text-sm font-medium cursor-pointer 
  hover:bg-gris rounded-lg px-3 py-1.5 transition-colors">
  <span>{selectedLabel}</span>
  <IconChevronDown className="size-4 text-gray-400" />
</button>
```

### Cambios requeridos
1. **Nuevo:** `components/ProjectSwitcher.tsx` — Dropdown con Popover/DropdownMenu
2. **Editar:** `dash/layout.tsx` — Agregar ProjectSwitcher en header
3. **Editar:** `dash/page.tsx` — Eliminar bloque de project list + botón "Crear nuevo proyecto"
4. **Editar:** `_hooks/useDashboardData.ts` — Recibir `selectedProjectId` para filtrar data
5. **Editar:** `dash/page.tsx` — Pasar `selectedProjectId` al hook

### Inspiración
Apple.com product nav, Notion workspace switcher, Linear project selector.
Dropdown minimalista: fondo blanco, sombra sutil, bordes redondeados, animación de entrada suave.

---

## Backlog de mejoras futuras

| # | Mejora | Prioridad |
|---|--------|-----------|
| 2 | Date picker component (Calendar Popover) | P2 |
| 3 | Sidebar mobile (hamburger) | P2 |
| 4 | Transiciones de página con View Transitions API | P3 |
| 5 | Skeleton shimmer animation mejorada | P3 |
