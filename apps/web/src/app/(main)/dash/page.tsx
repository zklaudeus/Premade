"use client";

import { Calendar } from "@/components/Calendar";
import { DayDetailDialog } from "@/components/DayDetailDialog";
import { EntryWizardDialog } from "@/components/EntryWizardDialog";
import { Separator } from "@premade/ui/components/separator";
import { format } from "date-fns";
import { useState } from "react";
import { AnalyticsDrawer, type AnalyticsView } from "./_components/AnalyticsDrawer";
import { KpiSection } from "./_components/KpiSection";
import { UniversalChart } from "./_components/UniversalChart";
import { useDashboardData } from "./_hooks/useDashboardData";

export default function DashPage() {
  const {
    dataLoading,
    effectiveProjects, effectiveProd, effectiveDisp,
    effectiveProducts, effectiveVariables, flatProducts,
    crewMap, projectMap, productMap, variableMap, workTypeMap,
    activityDates, dayActivityMap,
    periodKpi, setPeriodKpi,
    activeProjects, totalProd, totalDisp, totalObjective,
    totalFabCost,
    totalInvoicedQty, totalInvoicedValue, totalDispValue,
    totalCasasFabricadas, totalCasasObjetivo,
    fetchProdEntries, fetchDispEntries,
  } = useDashboardData();

  // ─── UI state ─────────────────────────────────────────────
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardDate, setWizardDate] = useState<Date>(new Date());
  const [dayDetailOpen, setDayDetailOpen] = useState(false);
  const [originRect, setOriginRect] = useState<DOMRect | null>(null);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [analyticsView, setAnalyticsView] = useState<AnalyticsView>("production");

  // ─── Handlers ─────────────────────────────────────────────
  function handleDayClick(date: Date, rect: DOMRect) {
    setWizardDate(date);
    setOriginRect(rect);
    if (activityDates.has(format(date, "yyyy-MM-dd"))) setDayDetailOpen(true);
    else setWizardOpen(true);
  }

  function handleRefreshEntries() {
    fetchProdEntries();
    fetchDispEntries();
  }

  function openAnalytics(view: AnalyticsView) {
    setAnalyticsView(view);
    setAnalyticsOpen(true);
  }

  // ─── Render ───────────────────────────────────────────────
  return (
    <div className="space-y-8">
      {/* Narrow content zone */}
      <div className="max-w-4xl">
        <Calendar onDayClick={handleDayClick} activityDates={activityDates} dayActivityMap={dayActivityMap} />
      </div>

      {/* Chart section */}
      <UniversalChart
        prodEntries={effectiveProd} dispEntries={effectiveDisp}
        loading={dataLoading}
        projectMap={projectMap} productMap={productMap}
        variableMap={variableMap} crewMap={crewMap} workTypeMap={workTypeMap} />


      {/* Narrow content zone */}
      <div className="max-w-4xl space-y-4 mt-14">
        <h2 className="text-3xl font-bold tracking-tight">Indicadores clave (KPIs)</h2>

        <KpiSection period={periodKpi} onPeriodChange={setPeriodKpi} loading={dataLoading}
          projectCount={effectiveProjects.length} activeProjectCount={activeProjects.length}
          totalProd={totalProd} totalDisp={totalDisp}
          typologyCount={flatProducts.length} totalObjective={totalObjective}
          totalFabCost={totalFabCost}
          totalInvoicedValue={totalInvoicedValue} totalInvoicedQty={totalInvoicedQty}
          totalDispValue={totalDispValue}
          totalCasasFab={totalCasasFabricadas} totalCasasObj={totalCasasObjetivo}
          onAnalytics={openAnalytics}
          rawProdEntries={effectiveProd} rawDispEntries={effectiveDisp} />
      </div>

      {/* Dialogs */}
      <DayDetailDialog open={dayDetailOpen} onOpenChange={setDayDetailOpen} date={wizardDate}
        prodEntries={effectiveProd} dispEntries={effectiveDisp}
        projectMap={projectMap} productMap={productMap} variableMap={variableMap} crewMap={crewMap}
        onAddEntry={() => { setDayDetailOpen(false); setWizardOpen(true); }}
        onEntriesChanged={handleRefreshEntries} originRect={originRect} />
      <EntryWizardDialog open={wizardOpen} onOpenChange={setWizardOpen}
        defaultDate={wizardDate} onSuccess={handleRefreshEntries} originRect={originRect} />
      <AnalyticsDrawer open={analyticsOpen} onOpenChange={setAnalyticsOpen} view={analyticsView}
        projects={effectiveProjects} allProducts={effectiveProducts} allVariables={effectiveVariables}
        prodEntries={effectiveProd} projectMap={projectMap} />
    </div>
  );
}
