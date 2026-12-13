"use client";

import { useMemo, useState } from "react";

import { WEEKDAYS } from "@/lib/dates";
import {
  WEEKDAYS_MON_FIRST,
  choiceToSchedule,
  describeSchedule,
  nextScheduledDays,
  scheduleToChoice,
  type PracticeSchedule,
  type ScheduleChoice,
} from "@/lib/practice-schedule";
import { cn } from "@/lib/utils";

/**
 * Pick when a practice is scheduled: on chosen weekdays (Mon–Sun; the count
 * of days a week is the count of buttons pressed), or every other day —
 * one day on, one day off — starting today or tomorrow.
 *
 * Unscheduled days are breaks: the practice's scene holds steady and the day
 * leaves Statistics, but the practice stays open to do anyway. This picker
 * only ever holds a `ScheduleChoice` (mode + days + today/tomorrow); the
 * server action anchors an alternating run in the user's own today, so the
 * choice crosses the wire as JSON in a hidden field and nothing here ever
 * needs a clock of its own — `todayISO` arrives from the server.
 */
export function PracticeSchedulePicker({
  value,
  todayISO,
  label,
  onChange,
}: {
  /** The stored schedule; the initial choice is derived from it once. */
  value: PracticeSchedule;
  /** The user's local today (YYYY-MM-DD), for the alternating preview. */
  todayISO: string;
  /** Accessible group name, e.g. "Meditation schedule". */
  label: string;
  /** Fires with the choice as it changes — the form keeps it in a hidden field. */
  onChange?: (choice: ScheduleChoice) => void;
}) {
  const [choice, setChoice] = useState<ScheduleChoice>(() => scheduleToChoice(value, todayISO));

  const apply = (next: ScheduleChoice) => {
    setChoice(next);
    onChange?.(next);
  };

  const toggleDay = (day: number) => {
    const days = choice.daysOfWeek.includes(day)
      ? choice.daysOfWeek.filter((d) => d !== day)
      : [...choice.daysOfWeek, day].sort((a, b) => a - b);
    if (days.length === 0) return; // at least one day a week, always
    apply({ ...choice, mode: "weekdays", daysOfWeek: days });
  };

  const schedule = useMemo(
    () => choiceToSchedule(choice, todayISO),
    [choice, todayISO],
  );
  const upcoming = useMemo(
    () => (choice.mode === "alternating" ? nextScheduledDays(schedule, todayISO, 4) : []),
    [choice.mode, schedule, todayISO],
  );

  const weekdayName = (iso: string) => {
    const date = new Date(`${iso}T00:00:00.000Z`);
    return WEEKDAYS[date.getUTCDay()]?.short ?? iso;
  };

  return (
    <div className="space-y-3">
      {/* Mode: picked weekdays, or every other day. */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`${label} pattern`}>
        <ModeButton
          active={choice.mode === "weekdays"}
          onClick={() => apply({ ...choice, mode: "weekdays" })}
        >
          Certain days
        </ModeButton>
        <ModeButton
          active={choice.mode === "alternating"}
          onClick={() => apply({ ...choice, mode: "alternating" })}
        >
          Every other day
        </ModeButton>
      </div>

      {choice.mode === "weekdays" ? (
        <div className="space-y-2">
          <div
            role="group"
            aria-label={`${label} days of the week`}
            className="grid grid-cols-7 gap-1.5"
          >
            {WEEKDAYS_MON_FIRST.map((day) => {
              const active = choice.daysOfWeek.includes(day.value);
              return (
                <button
                  key={day.value}
                  type="button"
                  aria-pressed={active}
                  aria-label={day.long}
                  onClick={() => toggleDay(day.value)}
                  className={cn(
                    "focus-visible:ring-ring flex min-h-10 flex-col items-center justify-center rounded-xl border text-micro font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border bg-background/60 text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <span>{day.short}</span>
                </button>
              );
            })}
          </div>
          <p className="text-muted-foreground text-micro">
            {choice.daysOfWeek.length === 7
              ? "Every day of the week."
              : `${choice.daysOfWeek.length} ${choice.daysOfWeek.length === 1 ? "day" : "days"} a week — ${describeSchedule(schedule).toLowerCase()}.`}
            {" "}Off days are breaks: your streak holds and Statistics skips them.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`${label} start`}>
            <ModeButton
              active={choice.startOffset === 0}
              onClick={() => apply({ ...choice, startOffset: 0 })}
            >
              Starts today
            </ModeButton>
            <ModeButton
              active={choice.startOffset === 1}
              onClick={() => apply({ ...choice, startOffset: 1 })}
            >
              Starts tomorrow
            </ModeButton>
          </div>
          <p className="text-muted-foreground text-micro">
            One day on, one day off
            {upcoming.length > 0 &&
              ` — next up: ${upcoming.map(weekdayName).join(", ")}`}
            . Break days hold your streak and stay out of Statistics.
          </p>
        </div>
      )}
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "focus-visible:ring-ring rounded-full border px-3 py-1 text-micro font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
        active
          ? "border-primary bg-accent text-accent-foreground"
          : "border-border text-muted-foreground hover:bg-muted/60 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
