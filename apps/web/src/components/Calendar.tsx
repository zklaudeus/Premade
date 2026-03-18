"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@premade/ui/components/tooltip";
import { cn } from "@premade/ui/lib/utils";
import {
  IconBuildingFactory2,
  IconChevronLeft,
  IconChevronRight,
  IconPlus,
  IconTruckDelivery,
} from "@tabler/icons-react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isSameDay,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { es } from "date-fns/locale";

import { useState } from "react";

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export interface DayActivity {
  production: number;
  dispatch: number;
}

interface CalendarProps {
  onDayClick?: (date: Date, originRect: DOMRect) => void;
  /** Dates that have activity (production/dispatch) — shown as dots */
  activityDates?: Set<string>;
  /** Per-day production/dispatch counts for icon display */
  dayActivityMap?: Map<string, DayActivity>;
  /** Quick-register button click (opens wizard for today) */
  onRegister?: () => void;
}

export function Calendar({
  onDayClick,
  activityDates: _activityDates,
  dayActivityMap,
  onRegister,
}: CalendarProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  function handlePrev() {
    setCurrentMonth(subMonths(currentMonth, 1));
  }

  function handleNext() {
    setCurrentMonth(addMonths(currentMonth, 1));
  }

  function handleToday() {
    setCurrentMonth(new Date());
    setSelectedDate(new Date());
  }

  const todayStart = startOfDay(new Date());

  function handleDayClick(day: Date, e: React.MouseEvent<HTMLButtonElement>) {
    if (isAfter(startOfDay(day), todayStart)) return;
    setSelectedDate(day);
    const rect = e.currentTarget.getBoundingClientRect();
    onDayClick?.(day, rect);
  }

  const monthLabel = format(currentMonth, "MMMM yyyy", { locale: es });
  // Capitalize first letter
  const monthLabelFormatted = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);

  return (
    <div className="w-full mx-auto p-14 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-2xl font-bold">{monthLabelFormatted}</h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Mes anterior"
            className="size-8 flex items-center justify-center rounded-lg hover:bg-gris transition-colors cursor-pointer"
          >
            <IconChevronLeft className="size-4 text-gray-500" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Mes siguiente"
            className="size-8 flex items-center justify-center rounded-lg hover:bg-gris transition-colors cursor-pointer"
          >
            <IconChevronRight className="size-4 text-gray-500" />
          </button>
          <button
            type="button"
            onClick={handleToday}
            className="ml-1 px-3 py-1 text-xs font-medium rounded-lg border border-gray-200 hover:bg-gris transition-colors cursor-pointer"
          >
            Hoy
          </button>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onRegister}
                  className="ml-1 flex items-center justify-center size-8 rounded-full bg-black text-white hover:bg-gray-800 transition-colors cursor-pointer"
                >
                  <IconPlus className="size-4" strokeWidth={2.5} />
                </button>
              </TooltipTrigger>
              <TooltipContent>Registrar hoy</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Grid */}
      <div className="border border-gray-200 rounded-xl overflow-hidden">
        {/* Weekday headers */}
        <div className="grid grid-cols-7 bg-gris">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2 text-center text-xs font-medium text-gray-500">
              {day}
            </div>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7">
          {days.map((day) => {
            const inMonth = isSameMonth(day, currentMonth);
            const today = isToday(day);
            const selected = selectedDate && isSameDay(day, selectedDate);
            const dateKey = format(day, "yyyy-MM-dd");
            const dayAct = dayActivityMap?.get(dateKey);
            const isFutureDay = isAfter(startOfDay(day), todayStart);

            return (
              <button
                key={dateKey}
                type="button"
                disabled={isFutureDay}
                onClick={(e) => handleDayClick(day, e)}
                className={cn(
                  "relative h-16 md:h-20 border-t border-r border-gray-100 p-1.5 transition-colors",
                  isFutureDay
                    ? "cursor-not-allowed opacity-40"
                    : "cursor-pointer hover:bg-blue-50/50",
                  !inMonth && "bg-gray-50/50",
                  selected && !isFutureDay && "bg-blue-50 ring-1 ring-inset ring-blue-200",
                  "last:border-r-0 [&:nth-child(7n)]:border-r-0"
                )}
              >
                <div className="flex flex-col items-center justify-between h-full py-1">
                  {/* Icons row — fixed height so day number stays in same position */}
                  <div className="flex items-center justify-center gap-1 h-5">
                    {(dayAct?.production ?? 0) > 0 && (
                      <IconBuildingFactory2 className="size-4 text-purple-500" strokeWidth={1.8} />
                    )}
                    {(dayAct?.dispatch ?? 0) > 0 && (
                      <IconTruckDelivery className="size-4 text-sky-500" strokeWidth={1.8} />
                    )}
                  </div>
                  {/* Day number — always at the bottom */}
                  <span
                    className={cn(
                      "text-sm font-medium",
                      !inMonth && "text-gray-300",
                      inMonth && "text-gray-700",
                      today && "text-blue-600 font-bold",
                      selected && "text-blue-700"
                    )}
                  >
                    {format(day, "d")}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
