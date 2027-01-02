/**
 * When a Mind / Heart / Body practice is scheduled — and when it's on a break.
 *
 * Every practice can take one of two shapes:
 *
 *   - `weekdays`: practice on picked weekdays (Monday..Sunday in the picker,
 *     stored 0 = Sunday .. 6 = Saturday like everywhere else). "How many days
 *     a week" *is* the count of picked days, and picking a day is how you set
 *     it — there is no second number to keep in step with the days.
 *   - `alternating`: practice every other day — 1 day on, 1 day off, forever.
 *     Which parity you're on is pinned by an anchor date (the first "on" day):
 *     start today, or start tomorrow. From the anchor, parity is pure day
 *     arithmetic, so it never drifts and needs no stored counter.
 *
 * A day the practice isn't scheduled is a break day. Breaking is not missing:
 * it holds the practice's scene steady (`lib/tending.ts` `scheduled: false`)
 * and leaves the day out of Statistics entirely (`inactive`, or `bonus` when
 * the practice was done anyway). Doing it on a break day still counts as kept
 * — the schedule governs what's owed, never what's allowed.
 *
 * Stored on the `User` row as a small JSON blob per practice (see
 * `practiceSchedules` below). Null means the default: every day, as before.
 * The one exception is fasting, whose weekdays predate this file and live in
 * `User.fastDaysOfWeek`; its mode/anchor are plain columns beside them.
 */

import { WEEKDAYS, addDays, diffInDays, parseLocalDate, toISODate } from "@/lib/dates";
import type { User } from "@/lib/generated/prisma/client";

/** Any practice that can hold a schedule: Mind's seven, Heart's three movable
 *  ones (the five prayers are daily by nature), Body's two, and Skills' two. */
export type SchedulablePractice =
  | "braindump"
  | "journal"
  | "meditate"
  | "reading"
  | "wishes"
  | "disputations"
  | "mantra"
  | "gratitude"
  | "dua"
  | "recitation"
  | "exercises"
  | "fasting"
  | "development"
  | "frog";

/** The eleven practices whose schedule is a JSON column on `User`. Exercises
 *  schedules by its routine days and fasting by `fastDaysOfWeek`, so neither
 *  is in here. */
export type JsonSchedulablePractice = Exclude<SchedulablePractice, "exercises" | "fasting">;

export type PracticeSchedule =
  | { mode: "weekdays"; daysOfWeek: number[] }
  | { mode: "alternating"; anchor: string };

/** Every day of the week — the default, and what a practice with no schedule
 *  stored reads as. */
export const EVERY_DAY_SCHEDULE: PracticeSchedule = {
  mode: "weekdays",
  daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
};

/** The picker opens on Mon–Fri, the shape most people mean by "some days
 *  a week". A stored schedule always wins over this. */
export const DEFAULT_WEEKDAY_PICK: readonly number[] = [1, 2, 3, 4, 5];

/** Monday-first order for the picker (the user asked Mon..Sun). Values stay
 *  in the house 0 = Sunday .. 6 = Saturday convention. */
export const WEEKDAYS_MON_FIRST: readonly (typeof WEEKDAYS)[number][] = [
  WEEKDAYS[1],
  WEEKDAYS[2],
  WEEKDAYS[3],
  WEEKDAYS[4],
  WEEKDAYS[5],
  WEEKDAYS[6],
  WEEKDAYS[0],
];

const isWeekday = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 6;

/**
 * A stored schedule value (the `User` JSON columns) read defensively: anything
 * mangled — from a hand-written row, an older shape, a future one — falls
 * back to every day rather than quietly unscheduling a practice. A days list
 * that cleans up empty is the one exception: it reads as every day too,
 * because "no days" would make the practice permanently unowed, which is a
 * different feature (switching it off already exists).
 */
export function normalizeSchedule(raw: unknown): PracticeSchedule {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return EVERY_DAY_SCHEDULE;
  const value = raw as { mode?: unknown; daysOfWeek?: unknown; anchor?: unknown };

  if (value.mode === "alternating") {
    const anchor =
      typeof value.anchor === "string" && parseLocalDate(value.anchor) ? value.anchor : null;
    if (anchor) return { mode: "alternating", anchor };
    return EVERY_DAY_SCHEDULE;
  }

  if (value.mode === "weekdays" || value.mode === undefined) {
    const days = Array.isArray(value.daysOfWeek)
      ? [...new Set(value.daysOfWeek.filter(isWeekday))].sort((a, b) => a - b)
      : [];
    return days.length > 0 ? { mode: "weekdays", daysOfWeek: days } : EVERY_DAY_SCHEDULE;
  }

  return EVERY_DAY_SCHEDULE;
}

/** Is `date` (a UTC-midnight local date) a scheduled day for this schedule? */
export function isScheduledOn(schedule: PracticeSchedule, date: Date): boolean {
  if (schedule.mode === "weekdays") return schedule.daysOfWeek.includes(date.getUTCDay());
  const anchor = parseLocalDate(schedule.anchor);
  if (!anchor) return true;
  // Parity from the anchor: the anchor itself is day 0 (on), so even offsets
  // are on and odd offsets are the break. Before the anchor — history, or a
  // schedule that starts tomorrow — the same parity runs backwards, which is
  // what "start tomorrow, so today is a break" means. JS `%` keeps the sign,
  // so normalise into 0/1 before comparing.
  const offset = diffInDays(date, anchor);
  return ((offset % 2) + 2) % 2 === 0;
}

/** The same question for an ISO day string, matching how `historySince` asks. */
export function isScheduledOnISO(schedule: PracticeSchedule, dateISO: string): boolean {
  const date = parseLocalDate(dateISO);
  return date ? isScheduledOn(schedule, date) : true;
}

/** A `(date, dateISO) => boolean` predicate for `historySince` (lib/tending.ts). */
export function schedulePredicate(
  schedule: PracticeSchedule,
): (date: Date, dateISO: string) => boolean {
  return (_date, dateISO) => isScheduledOnISO(schedule, dateISO);
}

/** "Every day" / "Mon, Wed, Fri" / "Every other day". Weekday names are the
 *  same compact prose the habit recurrence uses. */
export function describeSchedule(schedule: PracticeSchedule): string {
  if (schedule.mode === "alternating") return "Every other day";
  const days = [...new Set(schedule.daysOfWeek.filter(isWeekday))].sort((a, b) => a - b);
  if (days.length === 0 || days.length === 7) return "Every day";
  if (days.length === 5 && days.every((d, i) => d === i + 1)) return "Weekdays";
  if (days.length === 2 && days[0] === 0 && days[1] === 6) return "Weekends";
  const names = days.map((d) => WEEKDAYS[d]?.short ?? "");
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return names.join(", ");
}

/** How many days a week the practice is scheduled, for the picker's count. */
export function daysPerWeek(schedule: PracticeSchedule): number {
  return schedule.mode === "alternating" ? 3.5 : schedule.daysOfWeek.length;
}

/** The weekdays a schedule carries, or every day for an alternating one —
 *  for callers that only ever want the day list. */
export function scheduleDaysOfWeek(schedule: PracticeSchedule): number[] {
  if (schedule.mode === "weekdays") return schedule.daysOfWeek;
  return [0, 1, 2, 3, 4, 5, 6];
}

// ---------------------------------------------------------------- the picker

/** What the settings picker holds: a mode, the picked weekdays, and for
 *  alternating which of today/tomorrow the run starts on. */
export type ScheduleChoice =
  | { mode: "weekdays"; daysOfWeek: number[]; startOffset: number }
  | { mode: "alternating"; daysOfWeek: number[]; startOffset: number };

/**
 * The choice a stored schedule opens the picker on, relative to `todayISO`
 * (the user's local today). An alternating anchor in the past opens on
 * whichever parity it implies — the choice is re-anchored to today/tomorrow
 * on save, which preserves parity exactly, whatever the original anchor was.
 */
export function scheduleToChoice(schedule: PracticeSchedule, todayISO: string): ScheduleChoice {
  if (schedule.mode === "alternating") {
    const today = parseLocalDate(todayISO);
    const anchor = parseLocalDate(schedule.anchor);
    const onToday =
      today && anchor ? ((diffInDays(today, anchor) % 2) + 2) % 2 === 0 : true;
    return {
      mode: "alternating",
      daysOfWeek: [...DEFAULT_WEEKDAY_PICK],
      startOffset: onToday ? 0 : 1,
    };
  }
  return { mode: "weekdays", daysOfWeek: [...schedule.daysOfWeek], startOffset: 0 };
}

/**
 * The stored schedule for a picker choice. Alternating anchors on
 * today + `startOffset`, as an ISO day in the user's own calendar — the
 * caller resolves "today" in `User.timezone`, so this stays pure.
 */
export function choiceToSchedule(choice: ScheduleChoice, todayISO: string): PracticeSchedule {
  if (choice.mode === "alternating") {
    const today = parseLocalDate(todayISO) ?? new Date(`${todayISO}T00:00:00.000Z`);
    return { mode: "alternating", anchor: toISODate(addDays(today, choice.startOffset)) };
  }
  const days = [...new Set(choice.daysOfWeek.filter(isWeekday))].sort((a, b) => a - b);
  const fallback: readonly number[] = [0, 1, 2, 3, 4, 5, 6];
  return { mode: "weekdays", daysOfWeek: days.length > 0 ? days : [...fallback] };
}

/** The next four practice days from `fromISO` (inclusive) — the picker's
 *  "Fri, Sun, Tue, Thu…" preview for an alternating run. Bounded so a mangled
 *  schedule can't loop forever. */
export function nextScheduledDays(schedule: PracticeSchedule, fromISO: string, count = 4): string[] {
  const from = parseLocalDate(fromISO);
  if (!from) return [];
  const out: string[] = [];
  for (let i = 0; i < 366 && out.length < count; i += 1) {
    const date = addDays(from, i);
    if (isScheduledOn(schedule, date)) out.push(toISODate(date));
  }
  return out;
}

// ---------------------------------------------------------------- from a User

/** The User column holding each JSON-scheduled practice's schedule. */
export const PRACTICE_SCHEDULE_COLUMNS = {
  braindump: "mindBrainDumpSchedule",
  journal: "mindJournalSchedule",
  meditate: "mindMeditationSchedule",
  reading: "mindReadingSchedule",
  wishes: "mindWoopSchedule",
  disputations: "mindDisputationSchedule",
  mantra: "mindMantraSchedule",
  gratitude: "mindGratitudeSchedule",
  dua: "mindDuaSchedule",
  recitation: "heartRecitationSchedule",
  development: "skillDevelopmentSchedule",
  frog: "skillFrogSchedule",
} as const satisfies Record<JsonSchedulablePractice, string>;

/** A practice's schedule off the User row. The JSON practices read their
 *  column; fasting folds its mode/anchor columns and `fastDaysOfWeek` into
 *  the same shape; exercises has no User columns of its own — its schedule
 *  is the routine's training days, which only /body knows, so callers build
 *  that one from the routine (see `weekdaysSchedule`). */
export function practiceSchedule(
  user: Pick<User, (typeof PRACTICE_SCHEDULE_COLUMNS)[JsonSchedulablePractice] | "fastScheduleMode" | "fastAlternatingAnchor" | "fastDaysOfWeek">,
  practice: JsonSchedulablePractice | "fasting",
): PracticeSchedule {
  if (practice === "fasting") {
    if (user.fastScheduleMode === "alternating" && user.fastAlternatingAnchor) {
      return { mode: "alternating", anchor: user.fastAlternatingAnchor };
    }
    const days = [...new Set((user.fastDaysOfWeek ?? []).filter(isWeekday))].sort((a, b) => a - b);
    return { mode: "weekdays", daysOfWeek: days.length > 0 ? days : [0, 1, 2, 3, 4, 5, 6] };
  }
  return normalizeSchedule(user[PRACTICE_SCHEDULE_COLUMNS[practice]]);
}

/** A weekdays schedule from a raw day list — the exercises routine's days,
 *  cleaned the same way. An empty list (no routine built yet) schedules
 *  nothing: with no training days chosen there is nothing owed, and the
 *  grove holds perfectly still. */
export function weekdaysSchedule(daysOfWeek: readonly number[]): PracticeSchedule {
  const days = [...new Set(daysOfWeek.filter(isWeekday))].sort((a, b) => a - b);
  return { mode: "weekdays", daysOfWeek: days };
}

/** Epoch-day threshold separating a pinned alternating anchor day (e.g. ~20800
 *  for 2026) from legacy 0/1 parity offsets stored in `bodyExercisesScheduleStartOffset`. */
const EPOCH_DAY_THRESHOLD = 10_000;
const DAY_MS = 86_400_000;

/**
 * Encode an alternating start choice (0 = today, 1 = tomorrow) as a fixed
 * epoch-day integer so it stays anchored in `User.bodyExercisesScheduleStartOffset`
 * instead of sliding forward every day.
 */
export function encodeExercisesAnchor(todayISO: string, startOffset: number): number {
  const today = parseLocalDate(todayISO) ?? new Date(`${todayISO}T00:00:00.000Z`);
  const anchor = addDays(today, startOffset === 1 ? 1 : 0);
  return Math.round(anchor.getTime() / DAY_MS);
}

/**
 * Exercises' schedule from the `User` columns and the routine's training days.
 * In `alternating` mode, a stored epoch day (>= 10_000) anchors the exact date;
 * legacy 0/1 values pin to 1970-01-01 / 1970-01-02 so parity stays stable
 * across days rather than drifting.
 */
export function exercisesSchedule(
  user: Pick<User, "bodyExercisesScheduleMode" | "bodyExercisesScheduleStartOffset">,
  routineDaysOfWeek: readonly number[],
): PracticeSchedule {
  if (user.bodyExercisesScheduleMode === "alternating") {
    const raw = user.bodyExercisesScheduleStartOffset ?? 0;
    const epochDay = raw >= EPOCH_DAY_THRESHOLD ? raw : ((raw % 2) + 2) % 2;
    return {
      mode: "alternating",
      anchor: toISODate(new Date(epochDay * DAY_MS)),
    };
  }
  return weekdaysSchedule(routineDaysOfWeek);
}

/**
 * Split a section's enabled tabs into those scheduled today and those on a
 * break today, and pick which tab to open given an optional `?tab=` param.
 *
 * A direct link to an enabled off-day tab (e.g. a book back-link to
 * `/mind?tab=reading` or a Frog link) is honoured so navigation never breaks;
 * visiting the bare page always lands on the first tab scheduled today (or
 * `null` when every enabled practice is on a rest day).
 */
export function resolveDayTabs<T extends string>(
  enabledTabs: readonly T[],
  isActiveToday: (tab: T) => boolean,
  requested?: string,
): {
  activeTabs: T[];
  offDayTabs: T[];
  initialTab: T | null;
} {
  const activeTabs: T[] = [];
  const offDayTabs: T[] = [];
  for (const tab of enabledTabs) {
    if (isActiveToday(tab)) activeTabs.push(tab);
    else offDayTabs.push(tab);
  }
  const matched =
    requested && enabledTabs.includes(requested as T) ? (requested as T) : null;
  const initialTab = matched ?? activeTabs[0] ?? null;
  return { activeTabs, offDayTabs, initialTab };
}
