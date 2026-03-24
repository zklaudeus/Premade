import type { FilterDef } from "@/components/FilterDropdown";
import { FilterDropdown, FilterTags } from "@/components/FilterDropdown";
import { KpiCard } from "@/components/KpiCard";
import { type AnalyticsPeriod, PeriodFilter } from "@/components/PeriodFilter";
import { formatCLP } from "@/lib/format";
import type { Product, Variable } from "@premade/types";
import { Label } from "@premade/ui/components/label";
import { Switch } from "@premade/ui/components/switch";
import { TooltipProvider } from "@premade/ui/components/tooltip";

interface EstadisticasProps {
  period: AnalyticsPeriod;
  onPeriodChange: (p: AnalyticsPeriod) => void;
  showComparison: boolean;
  onShowComparisonChange: (v: boolean) => void;
  statsProductFilter: string;
  statsVariableFilter: string;
  onStatsProductChange: (v: string) => void;
  onStatsVariableChange: (v: string) => void;
  statsProductOptions: { id: string; label: string }[];
  statsVariableOptions: { id: string; label: string }[];
  kpis: {
    totalProducido: number;
    totalDespachado: number;
    stock: number;
    totalInvoicedValue: number;
    produccionValorizada: number;
    saldoDespachado: number;
    saldoPorProducir: number;
    saldoPorFacturar: number;
    saldoEnStock: number;
  };
  changeProd: number | null;
  changeDisp: number | null;
  changeStock: number | null;
  effectiveProducts: Product[];
  effectiveVars: Variable[];
  effectiveVarsByProduct: Map<string, Variable[]>;
  totalCasasFab: number;
  totalCasasObj: number;
}

export function Estadisticas({
  period,
  onPeriodChange,
  showComparison,
  onShowComparisonChange,
  statsProductFilter,
  statsVariableFilter,
  onStatsProductChange,
  onStatsVariableChange,
  statsProductOptions,
  statsVariableOptions,
  kpis,
  changeProd,
  changeDisp,
  changeStock,
  effectiveProducts,
  effectiveVars,
  effectiveVarsByProduct,
  totalCasasFab,
  totalCasasObj,
}: EstadisticasProps) {
  const filters: FilterDef[] = [
    {
      key: "product",
      value: statsProductFilter,
      onChange: onStatsProductChange,
      placeholder: "Tipología",
      allLabel: "Todas las tipologías",
      options: statsProductOptions,
    },
    {
      key: "variable",
      value: statsVariableFilter,
      onChange: onStatsVariableChange,
      placeholder: "Componente",
      allLabel: "Todos los componentes",
      options: statsVariableOptions,
    },
  ];

  return (
    <>
      <h2 className="text-base font-semibold mt-2 mb-2">Estadísticas</h2>
      <div className="flex justify-between max-w-80 items-center gap-2 mb-3">
        <PeriodFilter period={period} onPeriodChange={onPeriodChange} />
        <div className="flex items-center gap-3">
          {period !== "all" && (
            <div className="flex items-center gap-2">
              <Switch
                id="compare-stats"
                checked={showComparison}
                onCheckedChange={onShowComparisonChange}
              />
              <Label
                htmlFor="compare-stats"
                className="text-[10px] font-medium text-gray-500 cursor-pointer"
              >
                Comparar
              </Label>
            </div>
          )}
          <FilterDropdown filters={filters} />
        </div>
      </div>

      <FilterTags filters={filters} />

      <TooltipProvider delayDuration={200}>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
          <KpiCard
            label="Fabricados"
            value={kpis.totalProducido}
            tooltip="Total de componentes producidos en el periodo"
            change={changeProd}
            showChange={showComparison}
          />
          <KpiCard
            label="Despachados"
            value={kpis.totalDespachado}
            tooltip="Total de componentes despachados en el periodo"
            change={changeDisp}
            showChange={showComparison}
          />
          <KpiCard
            label="Stock"
            value={kpis.stock}
            tooltip="Fabricados − Despachados"
            change={changeStock}
            showChange={showComparison}
          />
          {statsProductFilter === "all" && statsVariableFilter === "all" && (
            <KpiCard
              label="Tipologías"
              value={effectiveProducts.length}
              tooltip="Cantidad de tipologías en este proyecto"
            />
          )}
          {statsVariableFilter === "all" && totalCasasObj > 0 && (
            <KpiCard
              label="Tip. producidas"
              value={totalCasasFab}
              tooltip={`${totalCasasFab} tipologías equivalentes fabricadas de ${totalCasasObj} objetivo`}
            />
          )}
          {statsVariableFilter === "all" && totalCasasObj > 0 && (
            <KpiCard
              label="Avance tipologías"
              value={`${totalCasasFab} / ${totalCasasObj}`}
              tooltip="Tipologías equivalentes fabricadas vs objetivo total"
            />
          )}
          {statsVariableFilter === "all" && totalCasasObj > 0 && (
            <KpiCard
              label="% Completitud"
              value={`${Math.round((totalCasasFab / totalCasasObj) * 100)}%`}
              tooltip="Porcentaje de avance global del proyecto"
            />
          )}
          {statsVariableFilter !== "all" &&
            (() => {
              const selectedVar = effectiveVars.find((v) => v.id === statsVariableFilter);
              if (!selectedVar) return null;
              const parentProduct =
                effectiveProducts.find((p) => p.id === statsProductFilter) ??
                effectiveProducts.find((p) =>
                  effectiveVarsByProduct.get(p.id)?.some((v) => v.id === statsVariableFilter)
                );
              const objective = parentProduct
                ? selectedVar.requiredPerUnit * parentProduct.quantity
                : 0;
              const pct = objective > 0 ? Math.round((kpis.totalProducido / objective) * 100) : 0;
              return (
                <>
                  <KpiCard
                    label="Objetivo"
                    value={objective}
                    tooltip={`${selectedVar.requiredPerUnit} requeridos/unidad × ${parentProduct?.quantity ?? 0} unidades`}
                  />
                  <KpiCard
                    label="% Avance"
                    value={`${Math.min(pct, 100)}%`}
                    tooltip={`${kpis.totalProducido} fabricados de ${objective} requeridos`}
                  />
                </>
              );
            })()}
          <KpiCard
            label="Producción valorizada"
            value={formatCLP(kpis.produccionValorizada)}
            tooltip="Valor total de lo producido (cantidad × precio)"
          />
          <KpiCard
            label="Saldo despachado"
            value={formatCLP(kpis.saldoDespachado)}
            tooltip="Valor total de lo despachado"
          />
          <KpiCard
            label="Saldo por producir"
            value={formatCLP(kpis.saldoPorProducir)}
            tooltip="Valor de lo que falta por producir vs requerimiento"
          />
          <KpiCard
            label="Facturado"
            value={formatCLP(kpis.totalInvoicedValue)}
            tooltip="Valor total de despachos facturados"
          />
          <KpiCard
            label="Saldo por facturar"
            value={formatCLP(kpis.saldoPorFacturar)}
            tooltip="Valor de lo despachado que aún no se factura"
          />
          <KpiCard
            label="Saldo en stock"
            value={formatCLP(kpis.saldoEnStock)}
            tooltip="Valor de lo producido que no se ha despachado"
          />
        </div>
      </TooltipProvider>
    </>
  );
}
