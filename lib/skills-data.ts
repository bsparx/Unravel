import type { User } from "@/lib/generated/prisma/client";
import { addDays, diffInDays, toISODate, todayLocal } from "@/lib/dates";
import { prisma } from "@/lib/db";
import {
  DEV_LANGUAGES,
  DEV_LANGUAGE_KEYS,
  findModule,
  isDevLanguage,
  languageProgress,
  nextModule,
  type DevLanguageKey,
} from "@/lib/dev-roadmaps";
import type { CookingView } from "@/lib/cooking-data";
import type { FrogView } from "@/lib/frogs-data";
import { practiceSchedule, schedulePredicate } from "@/lib/practice-schedule";
import type { SkillBoardTab, SkillToggles } from "@/lib/skill-tabs";
import { historySince, tend, type Tending } from "@/lib/tending";

/** The most notes the Development tab's journal shows. */
const JOURNAL_ROWS = 40;

/** One note, as the journal and the roadmap show it. */
export type DevNote = {
  id: string;
  dateISO: string;
  /** "Tue 17 Nov". */
  dateLabel: string;
  language: DevLanguageKey;
  moduleId: string | null;
  /** Null when there's no module, or it's left the roadmap. */
  moduleTitle: string | null;
  body: string;
};

export type DevLanguageSummary = {
  key: DevLanguageKey;
  done: number;
  total: number;
  notes: number;
  /** "Today", "Yesterday", "Tue 17 Nov", or null before the first note. */
  lastNote: string | null;
  /** Where to pick up: the first module with a topic still open. */
  next: { id: string; title: string } | null;
};

export type DevelopmentView = {
  /** The station: a part more for each day you learn something. */
  tending: Tending;
  todayISO: string;
  yesterdayISO: string;
  languages: DevLanguageSummary[];
  /** Newest first. */
  recent: DevNote[];
  /** What a day in the scene's strip held: "Python", "Python and Go", "3 notes". */
  dayNotes: Record<string, string>;
  /** The language last written about, which a new note opens on. */
  lastLanguage: DevLanguageKey | null;
  /** Every crossed-off topic id, for the note dialog's checklist. */
  checked: string[];
};

/** Everything /skills shows: enabled flags, schedule labels, and one view per skill tab. */
export type SkillsView = {
  enabled: SkillToggles;
  scheduleLabels: Record<SkillBoardTab, string>;
  development: DevelopmentView;
  frog: FrogView;
  cooking: CookingView;
};

export function skillsEnabled(user: User): SkillToggles {
  return {
    development: user.skillDevelopmentEnabled,
    frog: user.skillFrogEnabled,
    cooking: user.skillCookingEnabled,
  };
}

export type DevRoadmapView = {
  language: DevLanguageKey;
  checked: string[];
  /** Newest first. */
  notes: DevNote[];
  todayISO: string;
  yesterdayISO: string;
  /** Whether today already has a note, in any language. */
  today: boolean;
};

// `date` is a calendar day stored at UTC midnight, so it's labelled in UTC.
const dayLabel = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function relativeDay(date: Date, today: Date): string {
  const ago = diffInDays(today, date);
  if (ago <= 0) return "Today";
  if (ago === 1) return "Yesterday";
  return dayLabel.format(date);
}

type NoteRow = { id: string; date: Date; language: string; moduleId: string | null; body: string };

/** A stored row as a note, or null if its language has left the roadmaps. */
function toNote(row: NoteRow): DevNote | null {
  if (!isDevLanguage(row.language)) return null;
  const mod = row.moduleId ? findModule(row.language, row.moduleId) : null;
  return {
    id: row.id,
    dateISO: toISODate(row.date),
    dateLabel: dayLabel.format(row.date),
    language: row.language,
    moduleId: mod ? mod.id : null,
    moduleTitle: mod ? mod.title : null,
    body: row.body,
  };
}

/** What one day held, for the strip's tooltip. */
function dayNote(languages: DevLanguageKey[], count: number): string {
  const names = [...new Set(languages)].map((key) => DEV_LANGUAGES[key].name);
  if (names.length === 1) return count > 1 ? `${names[0]} · ${count} notes` : names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${count} notes`;
}

/** Everything the Development tab shows, in one round trip. */
export async function getDevelopment(user: User): Promise<DevelopmentView> {
  const today = todayLocal(user.timezone);
  const todayISO = toISODate(today);

  const [days, recentRows, checks] = await Promise.all([
    // Every note's day and language: the station is kept by every day since
    // the first (lib/tending.ts), and each language counts its own.
    prisma.devLog.findMany({
      where: { userId: user.id },
      select: { date: true, language: true },
    }),
    prisma.devLog.findMany({
      where: { userId: user.id },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: JOURNAL_ROWS,
      select: { id: true, date: true, language: true, moduleId: true, body: true },
    }),
    prisma.devTopicCheck.findMany({ where: { userId: user.id }, select: { topicId: true } }),
  ]);

  const checked = new Set(checks.map((row) => row.topicId));

  const byDay = new Map<string, DevLanguageKey[]>();
  const counts = new Map<DevLanguageKey, number>();
  const latest = new Map<DevLanguageKey, Date>();
  for (const row of days) {
    if (!isDevLanguage(row.language)) continue;
    const iso = toISODate(row.date);
    byDay.set(iso, [...(byDay.get(iso) ?? []), row.language]);
    counts.set(row.language, (counts.get(row.language) ?? 0) + 1);
    const seen = latest.get(row.language);
    if (!seen || row.date > seen) latest.set(row.language, row.date);
  }
  // The newest note says which language you're in at the moment.
  const newest = recentRows.map((row) => row.language).find(isDevLanguage) ?? null;

  const tending = tend(
    historySince(
      todayISO,
      byDay.keys(),
      (date) => dayLabel.format(date),
      schedulePredicate(practiceSchedule(user, "development")),
    ),
  );

  return {
    tending,
    todayISO,
    yesterdayISO: toISODate(addDays(today, -1)),
    languages: DEV_LANGUAGE_KEYS.map((key) => {
      const progress = languageProgress(key, checked);
      const next = nextModule(key, checked);
      const last = latest.get(key);
      return {
        key,
        done: progress.done,
        total: progress.total,
        notes: counts.get(key) ?? 0,
        lastNote: last ? relativeDay(last, today) : null,
        next: next ? { id: next.id, title: next.title } : null,
      };
    }),
    recent: recentRows.map(toNote).filter((note): note is DevNote => note !== null),
    dayNotes: Object.fromEntries([...byDay].map(([iso, languages]) => [iso, dayNote(languages, languages.length)])),
    lastLanguage: newest,
    checked: [...checked],
  };
}

/** One language's roadmap: what's crossed off, and every note written in it. */
export async function getDevRoadmap(user: User, language: DevLanguageKey): Promise<DevRoadmapView> {
  const today = todayLocal(user.timezone);

  const [checks, rows, todayCount] = await Promise.all([
    prisma.devTopicCheck.findMany({
      where: { userId: user.id, topicId: { startsWith: `${language}.` } },
      select: { topicId: true },
    }),
    prisma.devLog.findMany({
      where: { userId: user.id, language },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      select: { id: true, date: true, language: true, moduleId: true, body: true },
    }),
    prisma.devLog.count({ where: { userId: user.id, date: today } }),
  ]);

  return {
    language,
    checked: checks.map((row) => row.topicId),
    notes: rows.map(toNote).filter((note): note is DevNote => note !== null),
    todayISO: toISODate(today),
    yesterdayISO: toISODate(addDays(today, -1)),
    today: todayCount > 0,
  };
}
