# Cambio: Repartir m² entre los miembros de la cuadrilla

## ¿Qué pasaba antes?

Imagina que una cuadrilla de **3 trabajadores** hace 90 m² en un día.

Antes, el sistema le decía a **cada uno** que hizo 90 m².
O sea, Juan: 90 m², Pedro: 90 m², María: 90 m².

Eso no tiene sentido, ¿verdad? Entre los tres hicieron 90 m², no 270 m².

---

## ¿Qué tiene que pasar ahora?

Ahora hay que **repartir** los 90 m² entre los 3.
Juan: 30 m², Pedro: 30 m², María: 30 m².

La fórmula es simple:
```
m² del trabajador = m² totales de la cuadrilla ÷ número de miembros activos ese día
```

---

## ¿Qué hay que cambiar en el código?

Hay **5 lugares** que tocar. Algunos son fáciles, uno es más difícil.

---

### 1. Ranking de trabajadores en la página de KPIs
📄 `apps/web/src/app/(main)/dash/kpis/_hooks/useKpisData.ts`

🟢 **Fácil — 2 líneas**

Hay una línea que dice:
> "dale a cada trabajador el total completo"

Hay que cambiarla por:
> "divide el total entre cuántos miembros había ese día y dale esa parte"

---

### 2. Generación del informe de pago por trabajador
📄 `apps/firebase/src/functions/billing/handlers.ts`

🔴 **Difícil**

Este es el más complicado. Cuando se genera el recibo de pago de un trabajador, el sistema busca toda la producción de su cuadrilla en el mes y se la anota completa.

Ahora hay que hacer esto por cada registro de producción:
1. Ver qué día fue ese registro
2. Contar cuántos miembros de la cuadrilla estaban activos **ese día específico**
3. Dividir la cantidad entre ese número
4. Recién ahí anotarlo en el recibo del trabajador

El truco está en que hay que hacer ese conteo **por cada día**, porque los miembros pueden entrar y salir de la cuadrilla en distintas fechas.

---

### 3. Texto del reporte PDF de KPIs
📄 `apps/web/src/lib/print-kpis.ts`

🟢 **Fácil — 1 línea de texto**

Un texto en el PDF dice:
> "Los m² se atribuyen completos a cada miembro de la cuadrilla."

Hay que cambiarlo a:
> "Los m² se distribuyen entre los miembros activos de la cuadrilla en cada fecha."

---

### 4. Este documento de reglas
📄 `AGENTS.md`

🟢 **Fácil — cambiar el texto de la regla**

Hay una regla escrita que dice "NO se divide entre los miembros". Hay que cambiarla para decir lo contrario.

---

### 5. Pruebas automáticas
📄 `apps/web/src/__tests__/kpi-calculations.test.ts`
📄 `apps/web/src/__tests__/pagos.test.ts`

🟡 **Medio**

Hay pruebas que verifican que el sistema funciona bien. Algunas de esas pruebas probablemente dicen:
> "Si la cuadrilla hizo 90 m², el trabajador debe tener 90 m²."

Ahora hay que cambiarlas para que digan:
> "Si la cuadrilla de 3 personas hizo 90 m², el trabajador debe tener 30 m²."

---

## Decisiones tomadas ✅

### ✅ ¿Qué pasa con los pagos que ya están guardados?
**Fácil de regenerar.** En la pantalla de Pagos, se elimina el informe viejo y se hace clic en "Generar informe" otra vez. El sistema bloquea duplicados, así que primero hay que borrar el viejo. No se requiere ninguna migración de base de datos.

### ✅ ¿Qué hacemos con los decimales?
**Redondeamos hacia arriba** (`Math.ceil`). Si la cuadrilla hizo 100 m² y hay 3 personas, cada uno recibe 34 m² (no 33). Así nadie queda con menos de lo que le corresponde.

### ✅ ¿Aplica este cambio al recibo de la cuadrilla también?
**No.** El recibo de la cuadrilla completa sigue mostrando el total del equipo. Solo cambia el recibo individual de cada trabajador.

### ✅ Si la cuadrilla tiene solo 1 miembro, ¿cambia algo?
No. 90 m² ÷ 1 = 90 m². Igual que antes.

---

## Resumen rápido

| # | Archivo | Qué tan difícil |
|---|---------|----------------|
| 1 | Ranking de trabajadores (KPIs) | 🟢 Fácil |
| 2 | Generación de recibo de pago | 🔴 Difícil |
| 3 | Texto del PDF | 🟢 Fácil |
| 4 | Documento de reglas | 🟢 Fácil |
| 5 | Pruebas automáticas | 🟡 Medio |
