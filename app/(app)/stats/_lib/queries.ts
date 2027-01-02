import "server-only";

import { prisma } from "@/lib/db";
import {
  addDays,
  dayOfWeek,
  diffInDays,
  formatDuration,
  toISODate,
  toLocalDate,
  todayLocal,
} from "@/lib/dates";
import type { User } from "@/lib/generated/prisma/client";
import { DEV_LANGUAGES, isDevLanguage, type DevLanguageKey } from "@/lib/dev-roadmaps";
import { countEndingSummaryNotes, parseMissedNotes } from "@/lib/ending-summary";
import { PRACTICE_INFO, frogDayKept, isFrogPractice } from "@/lib/frogs";
import { heartEnabled } from "@/lib/heart-data";
import { enabledHeartTabs } from "@/lib/heart-tabs";
import { mindEnabled } from "@/lib/mind-data";
import { MIND_TABS } from "@/lib/mind-tabs";
import { practiceDoneDays } from "@/lib/practice-days";
import { enabledSkillTabs } from "@/lib/skill-tabs";
import { skillsEnabled } from "@/lib/skills-data";
import {
  ENDING_SUMMARY_SECONDS,
  ENDING_SUMMARY_TIME_HINT,
  HEART_TIME_HINTS,
  MIND_TIME_HINTS,
  brainDumpDaySeconds,
  disputationPracticeSeconds,
  journalPracticeDuration,
  mantraPracticeSeconds,
  meditationPracticeSeconds,
  mindJournalDayDuration,
  prayerPracticeSeconds,
  readingDayDuration,
  recitationPracticeSeconds,
  woopPracticeSeconds,
} from "@/lib/practice-time";
import {
  describeSchedule,
  exercisesSchedule,
  isScheduledOn,
  practiceSchedule,
} from "@/lib/practice-schedule";
import { pagesRead } from "@/lib/reading";
import { describeRecurrence, isDueOn } from "@/lib/recurrence";
import {
  BODY_EXERCISES_ITEM_ID,
  ENDING_SUMMARY_ITEM_ID,
  HEART_PRACTICE_LABELS,
  MIND_PRACTICE_LABELS,
  SKILL_PRACTICE_LABELS,
  heartItemId,
  indexStatsPrayerChecks,
  mindItemId,
  skillItemId,
  normalizeStatsWindowDays,
  resolveStatsWindow,
  statsPrayerSourceDate,
  type DayItemEntry,
  type DaySessionEntry,
  type EndingSummaryReport,
  type StatsDayRecord,
  type StatsOverview,
  type TrackableItem,
} from "@/lib/stats-summary";
import type { TimerMode } from "@/lib/timer-math";

/**
 * Shared statistics read over any inclusive `[from, to]` local-date range.
 * Powers `/stats` (configurable window, 7 days by default), the desktop stats
 * API (14 days), and `/close` Ending Summary (56-day lookback for monthly and
 * weekday averages) so every surface uses identical logic.
 */
export async function getStatsRange(
  user: User,
  from: Date,
  to: Date,
): Promise<{
  today: Date;
  todayISO: string;
  items: TrackableItem[];
  days: StatsDayRecord[];
}> {
  const today = todayLocal(user.timezone);
  const todayISO = toISODate(today);
  const yesterdayISO = toISODate(addDays(today, -1));
  const dayCount = Math.max(1, diffInDays(to, from) + 1);

  // 1-day cushion on both ends when querying UTC timestamps so timezone offsets
  // near midnight never drop an entry belonging to `from` or `to`.
  const instantFrom = addDays(from, -1);
  const instantTo = addDays(to, 2);

  // Five-time prayers in Statistics count the previous day's prayers so today
  // is immediately actionable via kaza rather than waiting on upcoming windows.
  const prayerFrom = statsPrayerSourceDate(from);
  const prayerTo = statsPrayerSourceDate(to);

  const mind = mindEnabled(user);
  const heart = heartEnabled(user);
  const bodyExercises = user.bodyExercisesEnabled;
  const skills = skillsEnabled(user);
  const enabledMind = MIND_TABS.filter((tab) => mind[tab]);
  const enabledHeart = enabledHeartTabs(heart);
  const enabledSkills = enabledSkillTabs(skills);

  const journalKinds: ("GRATITUDE" | "DUA")[] = [];
  if (heart.gratitude) journalKinds.push("GRATITUDE");
  if (heart.dua) journalKinds.push("DUA");

  const [
    habits,
    occurrences,
    sessions,
    brainDumps,
    mindJournals,
    meditations,
    readings,
    wishRehearsals,
    disputations,
    disputationRevisits,
    mantraLogs,
    journalEntries,
    recitationLogs,
    prayerChecks,
    devLogs,
    frogRows,
    endingSummaries,
    exerciseRoutine,
    exerciseCheckoffs,
  ] = await Promise.all([
    prisma.task.findMany({
      where: { userId: user.id, type: "HABIT", archivedAt: null },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        title: true,
        recurrence: {
          select: {
            daysOfWeek: true,
            startDate: true,
            endDate: true,
            minimalTask: true,
            unit: true,
          },
        },
      },
    }),

    prisma.taskOccurrence.findMany({
      where: {
        userId: user.id,
        date: { gte: from, lte: to },
      },
      select: {
        taskId: true,
        date: true,
        status: true,
        minimalTaskDone: true,
        progress: true,
        loggedSeconds: true,
        completedAt: true,
        createdAt: true,
        task: { select: { id: true, title: true, type: true } },
      },
    }),

    prisma.focusSession.findMany({
      where: {
        userId: user.id,
        status: "COMPLETED",
        localDate: { gte: from, lte: to },
      },
      orderBy: { startedAt: "asc" },
      select: {
        id: true,
        mode: true,
        localDate: true,
        startedAt: true,
        elapsedSeconds: true,
        overtimeSeconds: true,
        occurrenceId: true,
        taskId: true,
        task: { select: { id: true, title: true } },
      },
    }),

    mind.braindump
      ? prisma.brainDump.findMany({
          where: { userId: user.id, date: { gte: from, lte: to } },
          select: { date: true, paper: true, seconds: true, createdAt: true },
        })
      : Promise.resolve([]),

    mind.journal
      ? prisma.mindJournalEntry.findMany({
          where: { userId: user.id, date: { gte: from, lte: to } },
          select: { date: true, minutes: true, createdAt: true },
        })
      : Promise.resolve([]),

    mind.meditate
      ? prisma.meditationSession.findMany({
          where: {
            userId: user.id,
            seconds: { gt: 0 },
            startedAt: { gte: instantFrom, lt: instantTo },
          },
          select: { startedAt: true, seconds: true },
        })
      : Promise.resolve([]),

    mind.reading
      ? prisma.readingLog.findMany({
          where: { userId: user.id, date: { gte: from, lte: to } },
          select: {
            date: true,
            fromPage: true,
            toPage: true,
            minutes: true,
            createdAt: true,
            book: { select: { title: true, unit: true } },
          },
        })
      : Promise.resolve([]),

    mind.wishes
      ? prisma.wishRehearsal.findMany({
          where: { userId: user.id, date: { gte: from, lte: to } },
          select: { date: true, createdAt: true },
        })
      : Promise.resolve([]),

    mind.disputations
      ? prisma.disputation.findMany({
          where: {
            userId: user.id,
            createdAt: { gte: instantFrom, lt: instantTo },
          },
          select: { createdAt: true },
        })
      : Promise.resolve([]),

    mind.disputations
      ? prisma.disputationRevisit.findMany({
          where: { userId: user.id, date: { gte: from, lte: to } },
          select: { date: true, createdAt: true },
        })
      : Promise.resolve([]),

    mind.mantra
      ? prisma.mantraLog.findMany({
          where: { userId: user.id, date: { gte: from, lte: to } },
          select: { date: true, createdAt: true },
        })
      : Promise.resolve([]),

    journalKinds.length > 0
      ? prisma.journalEntry.findMany({
          where: {
            userId: user.id,
            kind: { in: journalKinds },
            date: { gte: from, lte: to },
          },
          select: {
            date: true,
            kind: true,
            template: true,
            items: true,
            createdAt: true,
          },
        })
      : Promise.resolve([]),

    heart.recitation
      ? prisma.recitationLog.findMany({
          where: { userId: user.id, date: { gte: from, lte: to } },
          select: { date: true, createdAt: true },
        })
      : Promise.resolve([]),

    heart.prayer
      ? prisma.prayerCheck.findMany({
          where: { userId: user.id, date: { gte: prayerFrom, lte: prayerTo } },
          select: { date: true, prayer: true, kaza: true, checkedAt: true },
        })
      : Promise.resolve([]),

    skills.development
      ? prisma.devLog.findMany({
          where: { userId: user.id, date: { gte: from, lte: to } },
          select: { date: true, language: true, createdAt: true },
        })
      : Promise.resolve([]),

    skills.frog
      ? prisma.frog.findMany({
          where: { userId: user.id, date: { gte: from, lte: to } },
          orderBy: [{ date: "asc" }, { position: "asc" }],
          select: {
            date: true,
            taskId: true,
            practice: true,
            task: { select: { type: true, title: true, completedAt: true } },
          },
        })
      : Promise.resolve([]),

    prisma.endingSummary.findMany({
      where: { userId: user.id, date: { gte: from, lte: to } },
      select: {
        date: true,
        keepDoing: true,
        tryTomorrow: true,
        avoid: true,
        missedNotes: true,
        habitsDone: true,
        habitsTotal: true,
        productiveSeconds: true,
        createdAt: true,
      },
    }),

    bodyExercises
      ? prisma.exerciseRoutine.findFirst({
          where: { userId: user.id },
          select: { daysOfWeek: true },
        })
      : Promise.resolve(null),

    bodyExercises
      ? prisma.exerciseCheckoff.findMany({
          where: {
            userId: user.id,
            date: { gte: from, lte: to },
          },
          select: { date: true, createdAt: true },
        })
      : Promise.resolve([]),
  ]);

  // ---- formatters ----------------------------------------------------------

  const localISO = new Intl.DateTimeFormat("en-CA", {
    timeZone: user.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const localTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: user.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  const shortDateFmt = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  const fullDateFmt = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

  const monthShortFmt = new Intl.DateTimeFormat("en-GB", {
    month: "short",
    timeZone: "UTC",
  });

  // ---- catalog of trackable items -----------------------------------------

  const activeHabits = habits.filter((h) => h.recurrence !== null);
  const bodySchedule = exercisesSchedule(
    user,
    exerciseRoutine?.daysOfWeek ?? [],
  );

  const items: TrackableItem[] = [
    ...activeHabits.map((h) => ({
      id: h.id,
      group: "habit" as const,
      title: h.title,
      scheduleLabel: describeRecurrence(h.recurrence!.daysOfWeek),
      minimalTask: h.recurrence!.minimalTask || null,
    })),
    ...(user.endingSummaryEnabled
      ? [
          {
            id: ENDING_SUMMARY_ITEM_ID,
            group: "habit" as const,
            title: "Ending summary",
            scheduleLabel: "Every evening",
            minimalTask: "Review your day on Close the day",
            timeHint: ENDING_SUMMARY_TIME_HINT,
          },
        ]
      : []),
    ...enabledMind.map((tab) => ({
      id: mindItemId(tab),
      group: "mind" as const,
      title: MIND_PRACTICE_LABELS[tab],
      scheduleLabel: describeSchedule(practiceSchedule(user, tab)),
      timeHint: MIND_TIME_HINTS[tab],
    })),
    ...enabledHeart.map((tab) => ({
      id: heartItemId(tab),
      group: "heart" as const,
      title: HEART_PRACTICE_LABELS[tab],
      // The five prayers are daily by nature; the other three carry schedules.
      scheduleLabel:
        tab === "prayer"
          ? "Every day"
          : describeSchedule(practiceSchedule(user, tab)),
      timeHint: HEART_TIME_HINTS[tab],
    })),
    ...(bodyExercises
      ? [
          {
            id: BODY_EXERCISES_ITEM_ID,
            group: "body" as const,
            title: "Exercises",
            scheduleLabel:
              user.bodyExercisesScheduleMode !== "alternating" &&
              (exerciseRoutine?.daysOfWeek.length ?? 0) === 0
                ? "Routine days"
                : describeSchedule(bodySchedule),
          },
        ]
      : []),
    ...enabledSkills.map((tab) => ({
      id: skillItemId(tab),
      group: "skills" as const,
      title: SKILL_PRACTICE_LABELS[tab],
      scheduleLabel: describeSchedule(practiceSchedule(user, tab)),
    })),
  ];

  // If any frog in this window points at a practice, read those practices'
  // done days via the same helper the pond itself uses.
  const frogPractices = [...new Set(frogRows.map((row) => row.practice).filter(isFrogPractice))];
  const frogPracticeDone =
    frogPractices.length > 0
      ? await practiceDoneDays(user, frogPractices, from)
      : new Map();

  /** Keep the earliest timestamp recorded on the same local calendar day. */
  const pickEarliest = (
    current: Date | null,
    candidate: Date | null,
    iso: string,
  ): Date | null => {
    if (!candidate) return current;
    if (localISO.format(candidate) !== iso) return current;
    if (!current || candidate.getTime() < current.getTime()) return candidate;
    return current;
  };

  const timeFields = (
    at: Date | null,
  ): { completedAtMs: number | null; completedTime: string | null } =>
    at
      ? { completedAtMs: at.getTime(), completedTime: localTime.format(at) }
      : { completedAtMs: null, completedTime: null };

  // ---- index habit occurrences by (taskId, iso) ---------------------------

  const habitOccByKey = new Map<
    string,
    {
      status: string;
      progress: number;
      loggedSeconds: number;
      completedAt: Date | null;
    }
  >();
  for (const occ of occurrences) {
    if (occ.task.type === "HABIT") {
      const iso = toISODate(occ.date);
      const stamp = occ.status === "DONE" ? (occ.completedAt ?? occ.createdAt) : null;
      habitOccByKey.set(`${occ.taskId}:${iso}`, {
        status: occ.status,
        progress: occ.progress,
        loggedSeconds: occ.loggedSeconds,
        completedAt: pickEarliest(null, stamp, iso),
      });
    }
  }

  // ---- index Skills completions by day ------------------------------------

  const devLogByDay = new Map<
    string,
    { languages: DevLanguageKey[]; count: number; firstAt: Date | null }
  >();
  for (const row of devLogs) {
    const iso = toISODate(row.date);
    const cur = devLogByDay.get(iso) ?? { languages: [], count: 0, firstAt: null };
    if (isDevLanguage(row.language)) cur.languages.push(row.language);
    cur.count += 1;
    cur.firstAt = pickEarliest(cur.firstAt, row.createdAt, iso);
    devLogByDay.set(iso, cur);
  }

  const frogsByDay = new Map<string, { title: string; eaten: boolean }[]>();
  for (const row of frogRows) {
    const iso = toISODate(row.date);
    let frog: { title: string; eaten: boolean } | null = null;
    if (row.task) {
      frog = {
        title: row.task.title,
        eaten:
          row.task.type === "HABIT"
            ? habitOccByKey.get(`${row.taskId}:${iso}`)?.status === "DONE"
            : row.task.completedAt !== null &&
              toISODate(toLocalDate(row.task.completedAt, user.timezone)) <= iso,
      };
    } else if (isFrogPractice(row.practice)) {
      frog = {
        title: PRACTICE_INFO[row.practice].label,
        eaten: frogPracticeDone.get(row.practice)?.has(iso) ?? false,
      };
    }
    if (frog) frogsByDay.set(iso, [...(frogsByDay.get(iso) ?? []), frog]);
  }

  const exercisesByDay = new Map<
    string,
    { count: number; firstAt: Date | null }
  >();
  for (const row of exerciseCheckoffs) {
    const iso = toISODate(row.date);
    const cur = exercisesByDay.get(iso) ?? { count: 0, firstAt: null };
    cur.count += 1;
    cur.firstAt = pickEarliest(cur.firstAt, row.createdAt, iso);
    exercisesByDay.set(iso, cur);
  }

  // ---- index Mind & Heart completions by day ------------------------------

  const brainDumpByDay = new Map<
    string,
    {
      count: number;
      paper: number;
      entries: { seconds: number; paper: boolean }[];
      firstAt: Date | null;
    }
  >();
  for (const row of brainDumps) {
    const iso = toISODate(row.date);
    const cur = brainDumpByDay.get(iso) ?? {
      count: 0,
      paper: 0,
      entries: [],
      firstAt: null,
    };
    cur.count += 1;
    cur.paper += row.paper ? 1 : 0;
    cur.entries.push({ seconds: row.seconds, paper: row.paper });
    cur.firstAt = pickEarliest(cur.firstAt, row.createdAt, iso);
    brainDumpByDay.set(iso, cur);
  }

  const meditationByDay = new Map<
    string,
    { seconds: number; count: number; firstAt: Date | null }
  >();
  for (const row of meditations) {
    const iso = localISO.format(row.startedAt);
    const cur = meditationByDay.get(iso) ?? { seconds: 0, count: 0, firstAt: null };
    cur.seconds += row.seconds;
    cur.count += 1;
    cur.firstAt = pickEarliest(cur.firstAt, row.startedAt, iso);
    meditationByDay.set(iso, cur);
  }

  const readingByDay = new Map<
    string,
    {
      pages: number;
      percent: number;
      logs: number;
      durations: { minutes: number | null }[];
      bookTitle: string | null;
      firstAt: Date | null;
    }
  >();
  for (const row of readings) {
    const iso = toISODate(row.date);
    const cur = readingByDay.get(iso) ?? {
      pages: 0,
      percent: 0,
      logs: 0,
      durations: [],
      bookTitle: null,
      firstAt: null,
    };
    cur.logs += 1;
    cur.durations.push({ minutes: row.minutes });
    if (row.book.unit === "PERCENT") cur.percent += pagesRead(row);
    else cur.pages += pagesRead(row);
    cur.bookTitle ??= row.book.title;
    cur.firstAt = pickEarliest(cur.firstAt, row.createdAt, iso);
    readingByDay.set(iso, cur);
  }

  const wishByDay = new Map<string, { count: number; firstAt: Date | null }>();
  for (const row of wishRehearsals) {
    const iso = toISODate(row.date);
    const cur = wishByDay.get(iso) ?? { count: 0, firstAt: null };
    cur.count += 1;
    cur.firstAt = pickEarliest(cur.firstAt, row.createdAt, iso);
    wishByDay.set(iso, cur);
  }

  const disputationByDay = new Map<
    string,
    { count: number; firstAt: Date | null }
  >();
  for (const row of disputations) {
    const iso = localISO.format(row.createdAt);
    const cur = disputationByDay.get(iso) ?? { count: 0, firstAt: null };
    cur.count += 1;
    cur.firstAt = pickEarliest(cur.firstAt, row.createdAt, iso);
    disputationByDay.set(iso, cur);
  }
  for (const row of disputationRevisits) {
    const iso = toISODate(row.date);
    const cur = disputationByDay.get(iso) ?? { count: 0, firstAt: null };
    cur.count += 1;
    cur.firstAt = pickEarliest(cur.firstAt, row.createdAt, iso);
    disputationByDay.set(iso, cur);
  }

  const mantraByDay = new Map<string, Date | null>();
  for (const row of mantraLogs) {
    const iso = toISODate(row.date);
    mantraByDay.set(iso, pickEarliest(mantraByDay.get(iso) ?? null, row.createdAt, iso));
  }

  const mindJournalByDay = new Map<
    string,
    { count: number; durations: { minutes: number | null }[]; firstAt: Date | null }
  >();
  for (const row of mindJournals) {
    const iso = toISODate(row.date);
    const cur = mindJournalByDay.get(iso) ?? { count: 0, durations: [], firstAt: null };
    cur.count += 1;
    cur.durations.push({ minutes: row.minutes });
    cur.firstAt = pickEarliest(cur.firstAt, row.createdAt, iso);
    mindJournalByDay.set(iso, cur);
  }

  const gratitudeByDay = new Map<
    string,
    { firstAt: Date | null; label: string; seconds: number }
  >();
  const duaByDay = new Map<
    string,
    { firstAt: Date | null; label: string; seconds: number }
  >();
  for (const row of journalEntries) {
    const iso = toISODate(row.date);
    if (row.kind === "GRATITUDE") {
      const info = journalPracticeDuration("gratitude", row.template, row.items);
      const prev = gratitudeByDay.get(iso);
      gratitudeByDay.set(iso, {
        firstAt: pickEarliest(prev?.firstAt ?? null, row.createdAt, iso),
        label: info.label,
        seconds: info.seconds,
      });
    }
    if (row.kind === "DUA") {
      const info = journalPracticeDuration("dua", row.template, row.items);
      const prev = duaByDay.get(iso);
      duaByDay.set(iso, {
        firstAt: pickEarliest(prev?.firstAt ?? null, row.createdAt, iso),
        label: info.label,
        seconds: info.seconds,
      });
    }
  }

  const recitationByDay = new Map<string, Date | null>();
  for (const row of recitationLogs) {
    const iso = toISODate(row.date);
    recitationByDay.set(
      iso,
      pickEarliest(recitationByDay.get(iso) ?? null, row.createdAt, iso),
    );
  }

  // The five prayers: keyed by statistics day (`row.date + 1`), so each day D
  // evaluates yesterday's (D - 1's) five prayers.
  const prayersByDay = indexStatsPrayerChecks(prayerChecks, user.timezone);

  const endingSummaryByDay = new Map<
    string,
    { report: EndingSummaryReport; createdAt: Date | null }
  >();
  for (const row of endingSummaries) {
    const iso = toISODate(row.date);
    const stamp = pickEarliest(null, row.createdAt, iso);
    endingSummaryByDay.set(iso, {
      createdAt: stamp,
      report: {
        dateISO: iso,
        dateLabel: fullDateFmt.format(row.date),
        keepDoing: row.keepDoing,
        tryTomorrow: row.tryTomorrow,
        avoid: row.avoid,
        missedNotes: parseMissedNotes(row.missedNotes),
        habitsDone: row.habitsDone,
        habitsTotal: row.habitsTotal,
        productiveSeconds: row.productiveSeconds,
        completedTime: stamp ? localTime.format(stamp) : null,
      },
    });
  }

  // ---- index productive sessions & manual logged time by day --------------

  const workSecondsByDay = new Map<string, number>();
  const recoverySecondsByDay = new Map<string, number>();
  const sessionsByDay = new Map<string, DaySessionEntry[]>();
  const attachedTaskSecondsByDay = new Map<string, number>();

  for (const session of sessions) {
    const iso = toISODate(session.localDate);
    if (session.mode === "RECOVERY") {
      recoverySecondsByDay.set(
        iso,
        (recoverySecondsByDay.get(iso) ?? 0) + session.elapsedSeconds,
      );
      continue;
    }

    workSecondsByDay.set(
      iso,
      (workSecondsByDay.get(iso) ?? 0) + session.elapsedSeconds,
    );

    if (session.occurrenceId && session.taskId) {
      const key = `${iso}:${session.taskId}`;
      attachedTaskSecondsByDay.set(
        key,
        (attachedTaskSecondsByDay.get(key) ?? 0) + session.elapsedSeconds,
      );
    }

    if (session.elapsedSeconds > 0) {
      const list = sessionsByDay.get(iso) ?? [];
      list.push({
        id: session.id,
        title: session.task?.title ?? "Open focus",
        mode: session.mode as TimerMode,
        seconds: session.elapsedSeconds,
        overtimeSeconds: session.overtimeSeconds,
        timeLabel: localTime.format(session.startedAt),
      });
      sessionsByDay.set(iso, list);
    }
  }

  for (const occ of occurrences) {
    if (occ.loggedSeconds <= 0) continue;
    const iso = toISODate(occ.date);
    const attached = attachedTaskSecondsByDay.get(`${iso}:${occ.taskId}`) ?? 0;
    const manualSeconds = Math.max(0, occ.loggedSeconds - attached);
    if (manualSeconds <= 0) continue;

    workSecondsByDay.set(
      iso,
      (workSecondsByDay.get(iso) ?? 0) + manualSeconds,
    );

    const list = sessionsByDay.get(iso) ?? [];
    list.push({
      id: `manual:${iso}:${occ.taskId}`,
      title: occ.task.title,
      mode: "MANUAL",
      seconds: manualSeconds,
      overtimeSeconds: 0,
      timeLabel: null,
    });
    sessionsByDay.set(iso, list);
  }

  // ---- assemble dense day records -----------------------------------------

  const days: StatsDayRecord[] = Array.from({ length: dayCount }, (_, offset) => {
    const date = addDays(from, offset);
    const iso = toISODate(date);
    const isToday = iso === todayISO;
    const isYesterday = iso === yesterdayISO;

    const dayItems: Record<string, DayItemEntry> = {};

    // 1. Habits — strictly check `isDueOn` so inactive days are never deducted.
    for (const habit of activeHabits) {
      const rule = {
        daysOfWeek: habit.recurrence!.daysOfWeek,
        startDate: habit.recurrence!.startDate,
        endDate: habit.recurrence!.endDate,
      };
      const due = isDueOn(rule, date);
      const occ = habitOccByKey.get(`${habit.id}:${iso}`);

      let detail: string | null = null;
      if (occ?.status === "DONE") {
        if (occ.loggedSeconds >= 60) {
          detail = formatDuration(occ.loggedSeconds);
        } else if (occ.progress > 0) {
          detail =
            habit.recurrence!.unit === "MINUTES"
              ? `${occ.progress}m`
              : `${occ.progress} logged`;
        }
      }

      const times = timeFields(occ?.completedAt ?? null);

      if (!due) {
        dayItems[habit.id] = {
          itemId: habit.id,
          status: occ?.status === "DONE" ? "bonus" : "inactive",
          detail,
          ...(occ?.status === "DONE" ? times : {}),
        };
      } else if (occ?.status === "DONE") {
        dayItems[habit.id] = {
          itemId: habit.id,
          status: "done",
          detail,
          ...times,
        };
      } else if (occ?.status === "SKIPPED") {
        dayItems[habit.id] = { itemId: habit.id, status: "skipped", detail: null };
      } else {
        dayItems[habit.id] = {
          itemId: habit.id,
          status: isToday ? "open" : "missed",
          detail: null,
        };
      }
    }

    // 2. Mind practices (Settings-enabled only). Break days — weekdays the
    // practice isn't scheduled on, or the off day of an alternating run —
    // count as inactive, exactly like a habit's off-day: never deducted,
    // and practicing anyway reads as a bonus.
    for (const tab of enabledMind) {
      const id = mindItemId(tab);
      const scheduled = isScheduledOn(practiceSchedule(user, tab), date);
      let done = false;
      let detail: string | null = null;
      let firstAt: Date | null = null;
      let practiceSeconds = 0;
      let practiceTimeAssumed = false;

      if (tab === "braindump") {
        const entry = brainDumpByDay.get(iso);
        if (entry && entry.count > 0) {
          done = true;
          firstAt = entry.firstAt;
          practiceSeconds = brainDumpDaySeconds(entry.entries);
          detail =
            entry.count > 1
              ? `${entry.count} dumps`
              : entry.paper > 0
                ? "On paper"
                : "Written";
        }
      } else if (tab === "journal") {
        const entry = mindJournalByDay.get(iso);
        if (entry && entry.count > 0) {
          done = true;
          firstAt = entry.firstAt;
          const dur = mindJournalDayDuration(entry.durations);
          practiceSeconds = dur.seconds;
          practiceTimeAssumed = dur.allAssumed;
          detail = entry.count > 1 ? `${entry.count} entries` : "Written";
        }
      } else if (tab === "meditate") {
        const entry = meditationByDay.get(iso);
        if (entry && entry.seconds > 0) {
          done = true;
          firstAt = entry.firstAt;
          practiceSeconds = meditationPracticeSeconds(entry.seconds);
          detail =
            entry.count > 1 ? `${entry.count} sittings` : "Meditated";
        }
      } else if (tab === "reading") {
        const entry = readingByDay.get(iso);
        if (entry && entry.logs > 0) {
          done = true;
          firstAt = entry.firstAt;
          const dur = readingDayDuration(entry.durations);
          practiceSeconds = dur.seconds;
          practiceTimeAssumed = dur.allAssumed;
          if (entry.pages > 0) {
            detail = `${entry.pages} ${entry.pages === 1 ? "page" : "pages"}`;
          } else if (entry.percent > 0) {
            detail = `+${entry.percent}%`;
          } else if (entry.bookTitle) {
            detail = entry.bookTitle;
          }
        }
      } else if (tab === "wishes") {
        const entry = wishByDay.get(iso);
        if (entry && entry.count > 0) {
          done = true;
          firstAt = entry.firstAt;
          practiceSeconds = woopPracticeSeconds(entry.count);
          detail = entry.count > 1 ? `${entry.count} rehearsed` : "Rehearsed";
        }
      } else if (tab === "disputations") {
        const entry = disputationByDay.get(iso);
        if (entry && entry.count > 0) {
          done = true;
          firstAt = entry.firstAt;
          practiceSeconds = disputationPracticeSeconds(entry.count);
          detail = entry.count > 1 ? `${entry.count} entries` : "Practiced";
        }
      } else if (tab === "mantra") {
        if (mantraByDay.has(iso)) {
          done = true;
          firstAt = mantraByDay.get(iso) ?? null;
          practiceSeconds = mantraPracticeSeconds(true);
          detail = "Typed";
        }
      }

      dayItems[id] = {
        itemId: id,
        status: !scheduled
          ? done
            ? "bonus"
            : "inactive"
          : done
            ? "done"
            : isToday
              ? "open"
              : "missed",
        detail,
        ...(done
          ? {
              ...timeFields(firstAt),
              practiceSeconds,
              ...(practiceTimeAssumed ? { practiceTimeAssumed: true } : {}),
            }
          : {}),
      };
    }

    // 3. Heart practices (Settings-enabled only). Prayer is daily; gratitude,
    // du'a and recitation carry schedules, with the same break-day rule.
    for (const tab of enabledHeart) {
      const id = heartItemId(tab);
      const scheduled =
        tab === "prayer" ? true : isScheduledOn(practiceSchedule(user, tab), date);
      let done = false;
      let detail: string | null = null;
      let firstAt: Date | null = null;
      let practiceSeconds = 0;

      if (tab === "prayer") {
        const entry = prayersByDay.get(iso);
        const prayed = entry?.prayed.size ?? 0;
        // Kept once all five are marked; fewer still says how many.
        if (prayed > 0) detail = `${prayed} of 5`;
        if (prayed >= 5) {
          done = true;
          firstAt = entry?.firstAt ?? null;
          practiceSeconds = prayerPracticeSeconds(prayed);
        }
      } else if (tab === "gratitude") {
        const entry = gratitudeByDay.get(iso);
        if (entry) {
          done = true;
          firstAt = entry.firstAt;
          detail = entry.label;
          practiceSeconds = entry.seconds;
        }
      } else if (tab === "dua") {
        const entry = duaByDay.get(iso);
        if (entry) {
          done = true;
          firstAt = entry.firstAt;
          detail = entry.label;
          practiceSeconds = entry.seconds;
        }
      } else {
        if (recitationByDay.has(iso)) {
          done = true;
          firstAt = recitationByDay.get(iso) ?? null;
          detail = "Set completed";
          practiceSeconds = recitationPracticeSeconds(true);
        }
      }

      dayItems[id] = {
        itemId: id,
        status: !scheduled
          ? done
            ? "bonus"
            : "inactive"
          : done
            ? "done"
            : isToday
              ? "open"
              : "missed",
        detail,
        ...(done ? { ...timeFields(firstAt), practiceSeconds } : {}),
      };
    }

    // 4. Skills (Settings-enabled only). Development and Eating the Frog carry
    // schedules with the exact same break-day rule as Mind and Heart.
    for (const tab of enabledSkills) {
      const id = skillItemId(tab);
      const scheduled = isScheduledOn(practiceSchedule(user, tab), date);
      let done = false;
      let detail: string | null = null;
      let firstAt: Date | null = null;

      if (tab === "development") {
        const entry = devLogByDay.get(iso);
        if (entry && entry.count > 0) {
          done = true;
          firstAt = entry.firstAt;
          const names = [...new Set(entry.languages)].map(
            (key) => DEV_LANGUAGES[key].name,
          );
          if (names.length === 1) {
            detail = entry.count > 1 ? `${names[0]} · ${entry.count} notes` : names[0];
          } else if (names.length === 2) {
            detail = `${names[0]} and ${names[1]}`;
          } else {
            detail = `${entry.count} ${entry.count === 1 ? "note" : "notes"}`;
          }
        }
      } else {
        const dayFrogs = frogsByDay.get(iso) ?? [];
        if (dayFrogs.length > 0) {
          const eaten = dayFrogs.filter((f) => f.eaten).length;
          if (frogDayKept(dayFrogs)) {
            done = true;
            detail =
              dayFrogs.length === 1
                ? dayFrogs[0].title
                : `${dayFrogs.length} frogs eaten`;
          } else if (eaten > 0) {
            detail = `${eaten} of ${dayFrogs.length} eaten`;
          }
        }
      }

      dayItems[id] = {
        itemId: id,
        status: !scheduled
          ? done
            ? "bonus"
            : "inactive"
          : done
            ? "done"
            : isToday
              ? "open"
              : "missed",
        detail,
        ...(done ? timeFields(firstAt) : {}),
      };
    }

    // 5. Body exercises (Settings-enabled only). The routine's selected days —
    // or the alternating run — decide what's owed; checking off at least one
    // exercise marks the day done, matching /body.
    if (bodyExercises) {
      const id = BODY_EXERCISES_ITEM_ID;
      const scheduled = isScheduledOn(bodySchedule, date);
      const entry = exercisesByDay.get(iso);
      const count = entry?.count ?? 0;
      const done = count > 0;

      dayItems[id] = {
        itemId: id,
        status: !scheduled
          ? done
            ? "bonus"
            : "inactive"
          : done
            ? "done"
            : isToday
              ? "open"
              : "missed",
        detail: done
          ? `${count} ${count === 1 ? "exercise" : "exercises"}`
          : null,
        ...(done ? timeFields(entry?.firstAt ?? null) : {}),
      };
    }

    // 6. Ending summary habit (when toggled on in Settings)
    const summaryEntry = endingSummaryByDay.get(iso);
    if (user.endingSummaryEnabled) {
      if (summaryEntry) {
        const noteCount = countEndingSummaryNotes(summaryEntry.report);
        dayItems[ENDING_SUMMARY_ITEM_ID] = {
          itemId: ENDING_SUMMARY_ITEM_ID,
          status: "done",
          detail:
            noteCount > 0
              ? `${noteCount} ${noteCount === 1 ? "note" : "notes"}`
              : "Day reviewed",
          ...timeFields(summaryEntry.createdAt),
          practiceSeconds: ENDING_SUMMARY_SECONDS,
        };
      } else {
        dayItems[ENDING_SUMMARY_ITEM_ID] = {
          itemId: ENDING_SUMMARY_ITEM_ID,
          status: isToday ? "open" : "missed",
          detail: null,
        };
      }
    }

    return {
      iso,
      shortLabel: shortDateFmt.format(date),
      fullLabel: fullDateFmt.format(date),
      dayNumber: date.getUTCDate(),
      monthShort: monthShortFmt.format(date),
      weekday: dayOfWeek(date),
      isToday,
      isYesterday,
      productiveSeconds: workSecondsByDay.get(iso) ?? 0,
      recoverySeconds: recoverySecondsByDay.get(iso) ?? 0,
      items: dayItems,
      sessions: sessionsByDay.get(iso) ?? [],
      endingSummary: summaryEntry?.report ?? null,
    };
  });

  return { today, todayISO, items, days };
}

/**
 * Everything /stats needs for one rolling window, in one round trip.
 * Uses `user.statsWindowDays` on the web app (default 7 days / 1 week), or an
 * explicit `windowDaysOverride` (e.g. 14 days for the Ubuntu desktop app).
 */
export async function getStatsOverview(
  user: User,
  endParam?: string | null,
  windowDaysOverride?: number,
): Promise<StatsOverview> {
  const today = todayLocal(user.timezone);
  const windowDays =
    windowDaysOverride ?? normalizeStatsWindowDays(user.statsWindowDays);
  const win = resolveStatsWindow(today, endParam, windowDays);
  const { items, days, todayISO } = await getStatsRange(user, win.from, win.to);

  const dayMonthFmt = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  const sameYear =
    win.from.getUTCFullYear() === today.getUTCFullYear() &&
    win.to.getUTCFullYear() === today.getUTCFullYear();
  const windowLabel = sameYear
    ? `${dayMonthFmt.format(win.from)} – ${dayMonthFmt.format(win.to)}`
    : `${dayMonthFmt.format(win.from)} ${win.from.getUTCFullYear()} – ${dayMonthFmt.format(win.to)} ${win.to.getUTCFullYear()}`;

  return {
    endISO: win.endISO,
    windowDays: win.windowDays,
    windowLabel,
    isLatest: win.isLatest,
    prevEndISO: win.prevEndISO,
    nextEndISO: win.nextEndISO,
    weekStart: user.weekStart,
    todayISO,
    endingSummaryEnabled: user.endingSummaryEnabled,
    items,
    days,
  };
}
