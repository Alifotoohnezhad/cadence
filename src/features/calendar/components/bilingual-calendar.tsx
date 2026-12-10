"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import {
  addMonths as addGregorianMonths,
  eachDayOfInterval,
  endOfMonth as endOfGregorianMonth,
  endOfWeek as endOfGregorianWeek,
  format as formatGregorian,
  isSameDay,
  isSameMonth as isSameGregorianMonth,
  startOfMonth as startOfGregorianMonth,
  startOfWeek as startOfGregorianWeek,
  subMonths as subGregorianMonths,
} from "date-fns";
import {
  addMonths as addJalaliMonths,
  endOfMonth as endOfJalaliMonth,
  endOfWeek as endOfJalaliWeek,
  format as formatJalali,
  isSameMonth as isSameJalaliMonth,
  startOfMonth as startOfJalaliMonth,
  startOfWeek as startOfJalaliWeek,
  subMonths as subJalaliMonths,
} from "date-fns-jalali";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import type { TaskPriority, TaskStatus } from "@/types/domain";

export interface CalendarTaskEvent {
  id: string;
  projectId: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
}

interface BilingualCalendarProps {
  workspaceSlug: string;
  events: CalendarTaskEvent[];
}

const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_FA = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

export function BilingualCalendar({ workspaceSlug, events }: BilingualCalendarProps) {
  const locale = useLocale();
  const isFa = locale === "fa";
  const [cursor, setCursor] = useState(() => new Date());

  const today = useMemo(() => new Date(), []);

  const days = useMemo(() => {
    if (isFa) {
      const start = startOfJalaliWeek(startOfJalaliMonth(cursor), { weekStartsOn: 6 });
      const end = endOfJalaliWeek(endOfJalaliMonth(cursor), { weekStartsOn: 6 });
      return eachDayOfInterval({ start, end });
    }
    const start = startOfGregorianWeek(startOfGregorianMonth(cursor), { weekStartsOn: 0 });
    const end = endOfGregorianWeek(endOfGregorianMonth(cursor), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [cursor, isFa]);

  const monthHeading = isFa
    ? formatJalali(cursor, "MMMM yyyy")
    : formatGregorian(cursor, "MMMM yyyy");

  const goPrev = () => setCursor((d) => (isFa ? subJalaliMonths(d, 1) : subGregorianMonths(d, 1)));
  const goNext = () => setCursor((d) => (isFa ? addJalaliMonths(d, 1) : addGregorianMonths(d, 1)));

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {isFa ? "تقویم شمسی پروژه" : "Team Calendar"}
            </h1>
            <Badge variant="amethyst">
              <CalendarDays className="h-3.5 w-3.5" />
              <span>{isFa ? "تقویم جلالی (RTL)" : "Gregorian (LTR)"}</span>
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {isFa
              ? "نمایش خودکار ددلاین‌های تسک‌ها بر اساس تقویم شمسی با شروع هفته از شنبه."
              : "Track project deadlines and overdue milestones synchronized with your workspace language."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="glass" size="sm" onClick={() => setCursor(new Date())}>
            {isFa ? "امروز" : "Today"}
          </Button>
          <Button variant="glass" size="icon" aria-label="Previous month" onClick={goPrev}>
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          </Button>
          <span className="min-w-[140px] text-center text-sm font-bold text-foreground">
            {monthHeading}
          </span>
          <Button variant="glass" size="icon" aria-label="Next month" onClick={goNext}>
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          </Button>
        </div>
      </div>

      <GlassCard elevated className="overflow-x-auto p-4 sm:p-5">
        <div className="min-w-[680px]">
          <div className="mb-2 grid grid-cols-7 gap-2">
            {(isFa ? WEEKDAYS_FA : WEEKDAYS_EN).map((dayName) => (
              <div
                key={dayName}
                className="py-2 text-center text-xs font-bold text-muted-foreground"
              >
                {dayName}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {days.map((day) => {
              const inCurrentMonth = isFa
                ? isSameJalaliMonth(day, cursor)
                : isSameGregorianMonth(day, cursor);
              const isToday = isSameDay(day, today);
              const dayNumber = isFa ? formatJalali(day, "d") : formatGregorian(day, "d");
              const dayEvents = events.filter((ev) => isSameDay(new Date(ev.dueDate), day));

              return (
                <div
                  key={day.toISOString()}
                  className={`min-h-[104px] rounded-xl border p-2 transition-colors ${
                    isToday
                      ? "border-amethyst-400 bg-amethyst-600/20 shadow-amethyst-glow"
                      : inCurrentMonth
                        ? "border-border/35 bg-white/45 dark:bg-amethyst-900/50"
                        : "border-border/15 bg-white/15 opacity-45 dark:bg-amethyst-950/30"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span
                      className={`text-xs font-bold ${
                        isToday ? "text-amethyst-300" : "text-foreground"
                      }`}
                    >
                      {dayNumber}
                    </span>
                    {dayEvents.length > 0 ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-amethyst-400" />
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <Link
                        key={ev.id}
                        href={`/app/${workspaceSlug}/projects/${ev.projectId}?task=${ev.id}`}
                        className={`block truncate rounded-md px-1.5 py-1 text-[10px] font-semibold transition-opacity hover:opacity-85 ${
                          ev.status === "done"
                            ? "bg-emerald-500/20 text-emerald-400"
                            : ev.priority === "urgent"
                              ? "bg-red-500/20 text-red-400"
                              : ev.priority === "high"
                                ? "bg-amber-500/20 text-amber-400"
                                : "bg-amethyst-600/25 text-amethyst-200"
                        }`}
                      >
                        {ev.title}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
