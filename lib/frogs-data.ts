/**
 * Eating the Frog: everything the frog surfaces read (Skills, the home
 * screen, the close of the day), in as few round trips as the rule allows.
 *
 * Eaten is read from the thing, never stored (lib/frogs.ts):
 *   - a to-do is eaten on its day once it's completed (on that day, or the
 *     night before: eating it early still counts),
 *   - a habit once its day is DONE,
 *   - a practice once it's done that day, by the same rule its scene keeps
 *     (lib/practice-days.ts).
 */

import { bodyEnabled } from "@/lib/body-data";
import { addDays, formatMinutes, toISODate, toLocalDate, todayLocal } from "@/lib/dates";
import { prisma } from "@/lib/db";
import {
  FROG_PRACTICES,
  PRACTICE_INFO,
  frogDayKept,
  frogKey,
  isFrogPractice,
  type FrogPractice,
  type PracticeSection,
} from "@/lib/frogs";
import type { Priority, TimerMode, User } from "@/lib/generated/prisma/client";
import { heartEnabled } from "@/lib/heart-data";
import { mindEnabled } from "@/lib/mind-data";
import { practiceDoneDays } from "@/lib/practice-days";
import {
  exercisesSchedule,
  isScheduledOn,
  practiceSchedule,
  schedulePredicate,
} from "@/lib/practice-schedule";
import { describeRecurrence, isDueOn } from "@/lib/recurrence";
import { historySince, tend, type Tending } from "@/lib/tending";
import { buildTimerHref } from "@/lib/timer-url";

export type FrogKind = "todo" | "habit" | "practice";

/** A chosen frog, as every frog list shows it. */
export type FrogItem = {
  /** "task:<id>" or "practice:<key>". */
  key: string;
  kind: FrogKind;
  /** The task's id, or the practice's key. */
  id: string;
  title: string;
  /** One quiet line under the title: "Due today · 25 min", "Mind". */
  detail: string | null;
  eaten: boolean;
  /** Where you go to eat it: the timer for a task, the practice's own tab. */
  href: string;
  /** What that link says. */
  hrefLabel: string;
  /** A task's first open step, so starting isn't a decision. */
  firstStep: string | null;
  /** To-dos and habits tick from a frog list; practices (and habits that
   * want a written note) are eaten where they're done. */
  tickable: boolean;
  section: PracticeSection | null;
};

export type CandidateGroup = "habits" | "practices" | "due" | "overdue" | "later";

/** Something that could be a frog, in the chooser. */
export type FrogCandidate = {
  key: string;
  kind: FrogKind;
  id: string;
  title: string;
  detail: string | null;
  group: CandidateGroup;
  /** Already done that day: still offered, but quieter. */
  done: boolean;
  section: PracticeSection | null;
};

/** One day's frogs, and what could join them. */
export type FrogDay = {
  dateISO: string;
  /** "Today", "Tomorrow". */
  name: string;
  /** "Mon 30 Nov". */
  label: string;
  frogs: FrogItem[];
  candidates: FrogCandidate[];
};

export type FrogView = {
  /** The pond: a stage more for every day each frog was eaten. */
  tending: Tending;
  /** Whether the close of the day asks for tomorrow's frogs. */
  atClose: boolean;
  today: FrogDay;
  tomorrow: FrogDay;
  /** What a kept day held, for the strip's tooltips. */
  dayNotes: Record<string, string>;
};

/** The most undated or later to-dos the chooser offers. */
const LATER_LIMIT = 40;

// `date` is a calendar day stored at UTC midnight, so it's labelled in UTC.
const dayLabel = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const PRIORITY_ORDER: Record<Priority, number> = { P1: 0, P2: 1, P3: 2, P4: 3 };

const taskDetailSelect = {
  id: true,
  type: true,
  title: true,
  completedAt: true,
  dueDate: true,
  priority: true,
  sortOrder: true,
  estimatedSeconds: true,
  defaultMode: true,
  plannedIntervals: true,
  requiresFeedback: true,
  recurrence: { select: { minimalTask: true, daysOfWeek: true, startDate: true, endDate: true } },
  steps: {
    where: { completedAt: null },
    orderBy: { position: "asc" },
    take: 1,
    select: { title: true },
  },
} as const;

type TaskDetail = {
  id: string;
  type: "TODO" | "HABIT";
  title: string;
  completedAt: Date | null;
  dueDate: Date | null;
  priority: Priority;
  sortOrder: number;
  estimatedSeconds: number | null;
  defaultMode: TimerMode;
  plannedIntervals: number | null;
  requiresFeedback: boolean;
  recurrence: { minimalTask: string; daysOfWeek: number[]; startDate: Date; endDate: Date | null } | null;
  steps: { title: string }[];
};

/** Every practice that's switched on in Settings, in the order the app lists them. */
export function enabledPractices(user: User): FrogPractice[] {
  const body = bodyEnabled(user);
  const on: Record<FrogPractice, boolean> = {
    ...mindEnabled(user),
    ...heartEnabled(user),
    exercises: body.exercises,
    fasting: body.fasting,
    development: user.skillDevelopmentEnabled,
  };
  return FROG_PRACTICES.filter((practice) => on[practice]);
}

/** "Due today", "2 days overdue", "Due Fri 4 Dec", "No date", with the estimate. */
function todoDetail(task: Pick<TaskDetail, "dueDate" | "estimatedSeconds">, day: Date, name: string): string {
  const parts: string[] = [];
  if (task.dueDate) {
    const days = Math.round((task.dueDate.getTime() - day.getTime()) / 86_400_000);
    if (days === 0) parts.push(`Due ${name.toLowerCase()}`);
    else if (days < 0) parts.push(days === -1 ? "A day overdue" : `${-days} days overdue`);
    else parts.push(`Due ${dayLabel.format(task.dueDate)}`);
  } else {
    parts.push("To-do");
  }
  if (task.estimatedSeconds) parts.push(formatMinutes(task.estimatedSeconds));
  return parts.join(" · ");
}

function habitDetail(task: Pick<TaskDetail, "recurrence">): string {
  const minimal = task.recurrence?.minimalTask.trim();
  if (minimal) return `Habit · ${minimal}`;
  return task.recurrence ? `Habit · ${describeRecurrence(task.recurrence.daysOfWeek)}` : "Habit";
}

function toItem(
  row: { taskId: string | null; practice: string | null; task: TaskDetail | null },
  eaten: boolean,
  day: Date,
  name: string,
): FrogItem | null {
  if (row.task) {
    const task = row.task;
    const habit = task.type === "HABIT";
    return {
      key: frogKey({ kind: "task", id: task.id }),
      kind: habit ? "habit" : "todo",
      id: task.id,
      title: task.title,
      detail: habit ? habitDetail(task) : todoDetail(task, day, name),
      eaten,
      href: buildTimerHref(task),
      hrefLabel: "Eat the frog",
      firstStep: task.steps[0]?.title ?? null,
      tickable: !(habit && task.requiresFeedback),
      section: null,
    };
  }
  if (isFrogPractice(row.practice)) {
    const info = PRACTICE_INFO[row.practice];
    return {
      key: frogKey({ kind: "practice", id: row.practice }),
      kind: "practice",
      id: row.practice,
      title: info.label,
      detail: info.section,
      eaten,
      href: info.href,
      hrefLabel: `Go to ${info.label}`,
      firstStep: null,
      tickable: false,
      section: info.section,
    };
  }
  return null;
}

/** Whether a to-do counts as eaten on `dayISO`: done that day or before it. */
function todoEaten(completedAt: Date | null, dayISO: string, timeZone: string): boolean {
  return completedAt !== null && toISODate(toLocalDate(completedAt, timeZone)) <= dayISO;
}

/**
 * The frogs and the chooser's candidates for each of `dates` (today, or
 * tomorrow, or both), in one round trip.
 */
export async function getFrogDays(user: User, dates: readonly Date[]): Promise<FrogDay[]> {
  if (dates.length === 0) return [];
  const today = todayLocal(user.timezone);
  const from = dates.reduce((min, date) => (date < min ? date : min), dates[0]);
  const to = dates.reduce((max, date) => (date > max ? date : max), dates[0]);
  const practices = enabledPractices(user);

  const [rows, habits, todos, occurrences, routine] = await Promise.all([
    prisma.frog.findMany({
      where: { userId: user.id, date: { in: [...dates] } },
      orderBy: [{ date: "asc" }, { position: "asc" }],
      select: { date: true, taskId: true, practice: true, task: { select: taskDetailSelect } },
    }),
    prisma.task.findMany({
      where: { userId: user.id, type: "HABIT", archivedAt: null, recurrence: { isNot: null } },
      select: taskDetailSelect,
    }),
    prisma.task.findMany({
      where: { userId: user.id, type: "TODO", archivedAt: null, completedAt: null },
      select: taskDetailSelect,
    }),
    prisma.taskOccurrence.findMany({
      where: { userId: user.id, date: { gte: from, lte: to }, status: "DONE" },
      select: { taskId: true, date: true },
    }),
    practices.includes("exercises")
      ? prisma.exerciseRoutine.findFirst({
          where: { userId: user.id },
          select: { daysOfWeek: true },
        })
      : Promise.resolve(null),
  ]);

  const isPracticeScheduledOn = (practice: FrogPractice, day: Date): boolean => {
    if (practice === "prayer") return true;
    if (practice === "exercises") {
      if (user.bodyExercisesScheduleMode !== "alternating" && !routine) return true;
      return isScheduledOn(exercisesSchedule(user, routine?.daysOfWeek ?? []), day);
    }
    return isScheduledOn(practiceSchedule(user, practice), day);
  };

  // Practices chosen as frogs on these days may since have been switched
  // off; they're still read, so an old frog still shows as eaten.
  const framed = rows.map((row) => row.practice).filter(isFrogPractice);
  const done = await practiceDoneDays(user, [...new Set([...practices, ...framed])], from);

  const habitDone = new Set(occurrences.map((row) => `${row.taskId}:${toISODate(row.date)}`));
  const todoOrder = (a: TaskDetail, b: TaskDetail) =>
    PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || a.sortOrder - b.sortOrder;
  const sortedTodos = [...todos].sort(todoOrder);

  return dates.map((day) => {
    const iso = toISODate(day);
    const ahead = Math.round((day.getTime() - today.getTime()) / 86_400_000);
    const name = ahead === 0 ? "Today" : ahead === 1 ? "Tomorrow" : ahead === -1 ? "Yesterday" : dayLabel.format(day);

    const eatenOn = (row: (typeof rows)[number]): boolean => {
      if (row.task) {
        return row.task.type === "HABIT"
          ? habitDone.has(`${row.task.id}:${iso}`)
          : todoEaten(row.task.completedAt, iso, user.timezone);
      }
      return isFrogPractice(row.practice) ? (done.get(row.practice)?.has(iso) ?? false) : false;
    };

    let later = 0;
    const frogs = rows
      .filter((row) => toISODate(row.date) === iso)
      .map((row) => toItem(row, eatenOn(row), day, name))
      .filter((item): item is FrogItem => item !== null);

    const candidates: FrogCandidate[] = [
      ...habits
        .filter((task) => task.recurrence && isDueOn(task.recurrence, day))
        .sort(todoOrder)
        .map((task) => ({
          key: frogKey({ kind: "task", id: task.id }),
          kind: "habit" as const,
          id: task.id,
          title: task.title,
          detail: habitDetail(task),
          group: "habits" as const,
          done: habitDone.has(`${task.id}:${iso}`),
          section: null,
        })),
      ...practices
        .filter((practice) => isPracticeScheduledOn(practice, day))
        .map((practice) => ({
          key: frogKey({ kind: "practice", id: practice }),
          kind: "practice" as const,
          id: practice,
          title: PRACTICE_INFO[practice].label,
          detail: PRACTICE_INFO[practice].section,
          group: "practices" as const,
          done: done.get(practice)?.has(iso) ?? false,
          section: PRACTICE_INFO[practice].section,
        })),
      ...sortedTodos
        .map((task): FrogCandidate => {
          const group: CandidateGroup = !task.dueDate
            ? "later"
            : task.dueDate.getTime() === day.getTime()
              ? "due"
              : task.dueDate < day
                ? "overdue"
                : "later";
          return {
            key: frogKey({ kind: "task", id: task.id }),
            kind: "todo",
            id: task.id,
            title: task.title,
            detail: todoDetail(task, day, name),
            group,
            done: false,
            section: null,
          };
        })
        // Due and overdue in full; the rest capped, so the list stays a choice.
        .filter((candidate) => candidate.group !== "later" || (later += 1) <= LATER_LIMIT),
    ];

    return { dateISO: iso, name, label: dayLabel.format(day), frogs, candidates };
  });
}

/** The pond: every day since the first frog, kept when each of its frogs was eaten. */
export async function getFrogTending(user: User): Promise<{ tending: Tending; dayNotes: Record<string, string> }> {
  const today = todayLocal(user.timezone);
  const todayISO = toISODate(today);

  const rows = await prisma.frog.findMany({
    where: { userId: user.id, date: { lte: today } },
    select: {
      date: true,
      taskId: true,
      practice: true,
      task: { select: { type: true, title: true, completedAt: true } },
    },
  });

  const habitIds = [...new Set(rows.filter((row) => row.task?.type === "HABIT").map((row) => row.taskId!))];
  const first = rows.reduce<Date | null>((min, row) => (!min || row.date < min ? row.date : min), null);
  const practices = [...new Set(rows.map((row) => row.practice).filter(isFrogPractice))];

  const [occurrences, done] = await Promise.all([
    habitIds.length > 0 && first
      ? prisma.taskOccurrence.findMany({
          where: { userId: user.id, taskId: { in: habitIds }, date: { gte: first }, status: "DONE" },
          select: { taskId: true, date: true },
        })
      : Promise.resolve([]),
    first ? practiceDoneDays(user, practices, first) : Promise.resolve(new Map<FrogPractice, Set<string>>()),
  ]);
  const habitDone = new Set(occurrences.map((row) => `${row.taskId}:${toISODate(row.date)}`));

  const byDay = new Map<string, { title: string; eaten: boolean }[]>();
  for (const row of rows) {
    const iso = toISODate(row.date);
    let frog: { title: string; eaten: boolean } | null = null;
    if (row.task) {
      frog = {
        title: row.task.title,
        eaten:
          row.task.type === "HABIT"
            ? habitDone.has(`${row.taskId}:${iso}`)
            : todoEaten(row.task.completedAt, iso, user.timezone),
      };
    } else if (isFrogPractice(row.practice)) {
      frog = { title: PRACTICE_INFO[row.practice].label, eaten: done.get(row.practice)?.has(iso) ?? false };
    }
    if (frog) byDay.set(iso, [...(byDay.get(iso) ?? []), frog]);
  }

  const kept = [...byDay].filter(([, frogs]) => frogDayKept(frogs)).map(([iso]) => iso);
  const tending = tend(
    historySince(
      todayISO,
      kept,
      (date) => dayLabel.format(date),
      schedulePredicate(practiceSchedule(user, "frog")),
    ),
  );

  const dayNotes = Object.fromEntries(
    [...byDay].map(([iso, frogs]) => {
      const eaten = frogs.filter((frog) => frog.eaten).length;
      const note =
        frogs.length === 1
          ? frogs[0].title
          : eaten === frogs.length
            ? `${frogs.length} frogs eaten`
            : `${eaten} of ${frogs.length} frogs eaten`;
      return [iso, note.length > 48 ? `${note.slice(0, 47)}…` : note];
    }),
  );

  return { tending, dayNotes };
}

/** Everything the Eating the Frog tab shows. */
export async function getFrogView(user: User): Promise<FrogView> {
  const today = todayLocal(user.timezone);
  const [[todayDay, tomorrowDay], pond] = await Promise.all([
    getFrogDays(user, [today, addDays(today, 1)]),
    getFrogTending(user),
  ]);
  return {
    tending: pond.tending,
    dayNotes: pond.dayNotes,
    atClose: user.frogAtClose,
    today: todayDay,
    tomorrow: tomorrowDay,
  };
}
