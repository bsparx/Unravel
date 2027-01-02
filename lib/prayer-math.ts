/**
 * Prayer windows — pure logic. No React, no Prisma.
 *
 * Timings come as "minutes since the city's midnight" and every window is:
 *
 *   Fajr    fajr → sunrise
 *   Zuhr    dhuhr → asr − 30
 *   Asr     asr → maghrib − 30
 *   Maghrib maghrib → isha − 30
 *   Isha    isha → fajr(D+1) − 30        (crosses midnight; endMin > 1440)
 *
 * The 30-minute cutoff is the grace each prayer gives the one before it — a
 * window ends when the next prayer's time *minus half an hour* arrives, so
 * the boundary is never mid-prayer.
 */

import { startOfLocalDay } from "@/lib/dates";
import type { PrayerKind } from "@/lib/generated/prisma/client";

export const PRAYERS = ["FAJR", "ZUHR", "ASR", "MAGHRIB", "ISHA"] as const;

export const PRAYER_LABELS: Record<PrayerKind, string> = {
  FAJR: "Fajr",
  ZUHR: "Zuhr",
  ASR: "Asr",
  MAGHRIB: "Maghrib",
  ISHA: "Isha",
};

/**
 * The days on which all five prayers were marked, as ISO dates, oldest first:
 * the days that keep the prayer scene (lib/tending.ts). A prayer marked late
 * still counts, and so does one made up on a later day (kaza): that is how
 * a missed day is won back. A day with four is a day missed.
 */
export function fullPrayerDays(checks: readonly { date: Date; prayer: PrayerKind }[]): string[] {
  const byDay = new Map<string, Set<PrayerKind>>();
  for (const check of checks) {
    const iso = check.date.toISOString().slice(0, 10);
    const set = byDay.get(iso) ?? new Set<PrayerKind>();
    set.add(check.prayer);
    byDay.set(iso, set);
  }
  return [...byDay]
    .filter(([, prayed]) => PRAYERS.every((prayer) => prayed.has(prayer)))
    .map(([iso]) => iso)
    .sort();
}

/**
 * How many days prayer history is kept at all: today (the day still open)
 * plus the three closed days before it. Older checks are pruned, so there is
 * no growing kaza backlog.
 */
export const PRAYER_TRACK_DAYS = 4;
/** How many closed days kaza shows and counts: the last three. */
export const KAZA_DAYS = PRAYER_TRACK_DAYS - 1;

/** How a past day's prayer stands: prayed on its day, made up later (kaza), or still owed. */
export type PrayerMark = "prayed" | "kaza" | "owed";

export type KazaDay = {
  dateISO: string;
  /** "Sat 28 Nov". */
  label: string;
  /** All five, Fajr to Isha. */
  marks: { prayer: PrayerKind; mark: PrayerMark }[];
  owed: number;
};

export type KazaLedger = {
  /** Prayers still owed in the last `recent` closed days. */
  owed: number;
  /** Newest first: the last `recent` closed days (never older). */
  days: KazaDay[];
};

const DAY_MS = 86_400_000;

/**
 * The last `recent` closed prayer days before `currentISO` (the day still
 * open, on the panel above), with each prayer's mark. Older days are neither
 * shown nor counted, so kaza never turns into a backlog. The days before you
 * began aren't owed either: the app wasn't there to keep them.
 */
export function kazaLedger(
  checks: readonly { date: Date; prayer: PrayerKind; kaza: boolean }[],
  currentISO: string,
  label: (date: Date) => string,
  recent = KAZA_DAYS,
): KazaLedger {
  const marks = new Map<string, Map<PrayerKind, PrayerMark>>();
  let first: string | null = null;
  for (const check of checks) {
    const iso = check.date.toISOString().slice(0, 10);
    if (iso >= currentISO) continue;
    const day = marks.get(iso) ?? new Map<PrayerKind, PrayerMark>();
    // A day can't hold two rows for one prayer (the unique key), but if it
    // ever did, the one prayed on its day is the truer record.
    if (day.get(check.prayer) !== "prayed") day.set(check.prayer, check.kaza ? "kaza" : "prayed");
    marks.set(iso, day);
    if (first === null || iso < first) first = iso;
  }
  if (first === null) return { owed: 0, days: [] };

  const current = Date.parse(`${currentISO}T00:00:00.000Z`);
  const span = Math.round((current - Date.parse(`${first}T00:00:00.000Z`)) / DAY_MS);
  const backDays = Math.min(span, recent);

  let owed = 0;
  const days: KazaDay[] = [];
  for (let back = 1; back <= backDays; back++) {
    const date = new Date(current - back * DAY_MS);
    const iso = date.toISOString().slice(0, 10);
    const day = marks.get(iso);
    const row = PRAYERS.map((prayer) => ({ prayer, mark: day?.get(prayer) ?? ("owed" as const) }));
    const dayOwed = row.filter((item) => item.mark === "owed").length;
    owed += dayOwed;
    days.push({ dateISO: iso, label: label(date), marks: row, owed: dayOwed });
  }
  return { owed, days };
}

export const MINUTES_PER_DAY = 1440;
/** Every window ends 30 minutes before the next prayer starts. */
export const CUTOFF_MINUTES = 30;

/**
 * Whether today's prayers have begun: the day turns over 30 minutes before
 * its Fajr, the moment yesterday's Isha closes. Before that, the day still
 * open is yesterday. `todayFajr` and `nowMin` are minutes since local midnight.
 */
export function prayerDayHasTurned(nowMin: number, todayFajr: number): boolean {
  return nowMin >= todayFajr - CUTOFF_MINUTES;
}
/** Aladhan reports timings in the city's own wall clock — Pakistan is UTC+5. */
export const CITY_ZONE = "Asia/Karachi";

export type PrayerTimings = {
  fajr: number;
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
};

export type PrayerWindow = {
  prayer: PrayerKind;
  /** Minutes since the owning day's midnight, in the user's timezone. */
  startMin: number;
  /** May exceed 1440 for Isha — it ends after midnight. */
  endMin: number;
};

function toMinutes(value: string): number | null {
  // Aladhan occasionally annotates a time with its zone: "04:36 (PKT)". The
  // clock itself is what matters — a suffix must not sink the whole payload.
  const match = /^(\d{1,2}):(\d{2})(?:\s+\([^)]*\))?$/.exec(value.trim());
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return minutes >= 0 && minutes < MINUTES_PER_DAY ? minutes : null;
}

/**
 * The timings object inside an Aladhan response: `{ timings: { Fajr,
 * Sunrise, ... } }`, keys as the API spells them. Rejects partial or
 * malformed payloads wholesale — a half-parsed schedule would put Fajr in the
 * middle of the night with no error anywhere.
 */
export function parseTimings(payload: unknown): PrayerTimings | null {
  const timings = (payload as { timings?: Record<string, unknown> } | null)
    ?.timings;
  if (!timings) return null;

  const read = (key: string): number | null => {
    const value = timings[key];
    return typeof value === "string" ? toMinutes(value) : null;
  };

  const fajr = read("Fajr");
  const sunrise = read("Sunrise");
  const dhuhr = read("Dhuhr");
  const asr = read("Asr");
  const maghrib = read("Maghrib");
  const isha = read("Isha");

  if (
    fajr === null ||
    sunrise === null ||
    dhuhr === null ||
    asr === null ||
    maghrib === null ||
    isha === null
  ) {
    return null;
  }

  return { fajr, sunrise, dhuhr, asr, maghrib, isha };
}

/** Minutes from UTC to wall clock in `timeZone` at `instant`. Positive east. */
export function offsetMinutes(timeZone: string, instant: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);

  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  const asUTC = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
  );

  return Math.round((asUTC - instant.getTime()) / 60_000);
}

/**
 * A timing given as "minutes since the city's midnight on `date`", re-expressed
 * as minutes since the user's local midnight. Identity when zones match, which
 * is the case this app actually serves (Asia/Karachi).
 */
export function shiftToZone(
  minutes: number,
  fromZone: string,
  toZone: string,
  date: Date,
): number {
  if (fromZone === toZone) return minutes;
  const naive = new Date(date.getTime() + minutes * 60_000);
  const instant = new Date(
    naive.getTime() - offsetMinutes(fromZone, naive) * 60_000,
  );
  const shifted =
    (instant.getTime() - startOfLocalDay(toZone, instant).getTime()) / 60_000;
  return Math.round(((shifted % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY);
}

/** The five windows of one day. `nextFajr` is the next day's fajr. */
export function prayerWindows(
  timings: PrayerTimings,
  nextFajr: number,
): PrayerWindow[] {
  return [
    { prayer: "FAJR", startMin: timings.fajr, endMin: timings.sunrise },
    {
      prayer: "ZUHR",
      startMin: timings.dhuhr,
      endMin: timings.asr - CUTOFF_MINUTES,
    },
    {
      prayer: "ASR",
      startMin: timings.asr,
      endMin: timings.maghrib - CUTOFF_MINUTES,
    },
    {
      prayer: "MAGHRIB",
      startMin: timings.maghrib,
      endMin: timings.isha - CUTOFF_MINUTES,
    },
    {
      prayer: "ISHA",
      startMin: timings.isha,
      endMin: MINUTES_PER_DAY + nextFajr - CUTOFF_MINUTES,
    },
  ];
}
