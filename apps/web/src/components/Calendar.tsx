"use client";

import { cn } from "@premade/ui/lib/utils";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { es } from "date-fns/locale";
import Image from "next/image";
import { useState } from "react";

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export interface DayActivity {
  production: number;
  dispatch: number;
}

interface CalendarProps {
  onDayClick?: (date: Date) => void;
  /** Dates that have activity (production/dispatch) — shown as dots */
  activityDates?: Set<string>;
  /** Per-day production/dispatch counts for icon display */
  dayActivityMap?: Map<string, DayActivity>;
}

export function Calendar({ onDayClick, activityDates, dayActivityMap }: CalendarProps) {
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

  function handleDayClick(day: Date) {
    setSelectedDate(day);
    onDayClick?.(day);
  }

  const monthLabel = format(currentMonth, "MMMM yyyy", { locale: es });
  // Capitalize first letter
  const monthLabelFormatted = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);

  return (
    <div className="w-full mx-auto p-14">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">{monthLabelFormatted}</h3>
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
            className="ml-1 px-3 py-1 text-xs font-semibold rounded-lg border border-gray-200 hover:bg-gris transition-colors cursor-pointer"
          >
            Hoy
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="border border-gray-200 rounded-xl overflow-hidden">
        {/* Weekday headers */}
        <div className="grid grid-cols-7 bg-gris">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2 text-center text-xs font-semibold text-gray-500">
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
            const hasActivity = activityDates?.has(dateKey);
            const dayAct = dayActivityMap?.get(dateKey);

            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => handleDayClick(day)}
                className={cn(
                  "relative h-16 md:h-20 border-t border-r border-gray-100 p-1.5 text-right transition-colors cursor-pointer",
                  "hover:bg-blue-50/50",
                  !inMonth && "bg-gray-50/50",
                  selected && "bg-blue-50 ring-1 ring-inset ring-blue-200",
                  "last:border-r-0 [&:nth-child(7n)]:border-r-0"
                )}
              >
                <span
                  className={cn(
                    "text-sm font-semibold",
                    !inMonth && "text-gray-300",
                    inMonth && "text-gray-700",
                    today && "text-blue-600 font-bold",
                    selected && "text-blue-700"
                  )}
                >
                  {format(day, "d")}
                </span>
                {hasActivity && inMonth && dayAct && (
                  <div className="absolute bottom-2 left-2 flex flex-col items-center justify-center gap-1.5">
                    {dayAct.production > 0 && (
                      <div className="flex items-center gap-0.5">
                        <Image
                          src="/produccion.png"
                          alt="Producción"
                          width={16}
                          height={16}
                          className="shrink-0"
                        />
                        <span className="text-[10px] font-semibold text-gray-500">
                          {dayAct.production}
                        </span>
                      </div>
                    )}
                    {dayAct.dispatch > 0 && (
                      <div className="flex items-center gap-0.5">
                        <Image
                          src="/despacho.png"
                          alt="Despacho"
                          width={16}
                          height={16}
                          className="shrink-0"
                        />
                        <span className="text-[10px] font-semibold text-gray-500">
                          {dayAct.dispatch}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
