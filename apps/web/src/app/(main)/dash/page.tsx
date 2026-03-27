"use client";

import { Calendar } from "@/components/Calendar";
import { DayDetailDialog } from "@/components/DayDetailDialog";
import { EntryWizardDialog } from "@/components/EntryWizardDialog";
import { PageSkeleton } from "@/components/PageSkeleton";
import { format } from "date-fns";
import { useMemo, useState } from "react";
import { KpiSection } from "./_components/KpiSection";
import { UniversalChart } from "./_components/UniversalChart";
import { useDashboardData } from "./_hooks/useDashboardData";

export default function DashPage() {
  const {
    dataLoading,
    effectiveProjects,
    effectiveProd,
    effectiveDisp,
    effectiveVariables,
    crewMap,
    projectMap,
    productMap,
    variableMap,
    variableCodeMap,
    workTypeMap,
    activityDates,
    dayActivityMap,
    fetchProdEntries,
    fetchDispEntries,
  } = useDashboardData();

  // Material variable IDs for component/material breakdown in charts
  const materialVarIds = useMemo(
    () => new Set(effectiveVariables.filter((v) => v.kind === "material").map((v) => v.id)),
    [effectiveVariables]
  );

  // ─── UI state ─────────────────────────────────────────────
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardDate, setWizardDate] = useState<Date>(new Date());
  const [dayDetailOpen, setDayDetailOpen] = useState(false);
  const [originRect, setOriginRect] = useState<DOMRect | null>(null);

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

  // ─── Render ───────────────────────────────────────────────
  if (dataLoading) return <PageSkeleton showTitle kpiCount={4} />;

  return (
    <div className="space-y-8">
      {/* Narrow content zone */}
      <div className="max-w-4xl">
        <Calendar
          onDayClick={handleDayClick}
          activityDates={activityDates}
          dayActivityMap={dayActivityMap}
          onRegister={() => {
            setWizardDate(new Date());
            setOriginRect(null);
            setWizardOpen(true);
          }}
        />
      </div>

      <div className="max-w-4xl space-y-4 mt-14">
        <KpiSection
          loading={dataLoading}
          rawProdEntries={effectiveProd}
          rawDispEntries={effectiveDisp}
          projects={effectiveProjects}
          effectiveVariables={effectiveVariables}
          crewMap={crewMap}
          workTypeMap={workTypeMap}
        />
      </div>

      {/* Chart section */}
      <UniversalChart
        prodEntries={effectiveProd}
        dispEntries={effectiveDisp}
        loading={dataLoading}
        projectMap={projectMap}
        productMap={productMap}
        variableMap={variableMap}
        variableCodeMap={variableCodeMap}
        crewMap={crewMap}
        workTypeMap={workTypeMap}
        materialVarIds={materialVarIds}
      />

      {/* Dialogs */}
      <DayDetailDialog
        open={dayDetailOpen}
        onOpenChange={setDayDetailOpen}
        date={wizardDate}
        prodEntries={effectiveProd}
        dispEntries={effectiveDisp}
        projectMap={projectMap}
        productMap={productMap}
        variableMap={variableMap}
        variableCodeMap={variableCodeMap}
        crewMap={crewMap}
        workTypeMap={workTypeMap}
        onAddEntry={() => {
          setDayDetailOpen(false);
          setWizardOpen(true);
        }}
        onEntriesChanged={handleRefreshEntries}
        originRect={originRect}
      />
      <EntryWizardDialog
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        defaultDate={wizardDate}
        onSuccess={handleRefreshEntries}
        originRect={originRect}
      />
    </div>
  );
}
