import { cache } from "react";

import type { User } from "@/lib/generated/prisma/client";
import { toISODate, todayLocal } from "@/lib/dates";
import { prisma } from "@/lib/db";
import {
  CUSTOM_MANTRA_PREFIX,
  findMantra,
  readMantraSet,
  type MantraItem,
} from "@/lib/mantras";
import {
  isScheduledOn,
  practiceSchedule,
  schedulePredicate,
} from "@/lib/practice-schedule";
import { historySince, tend, type Tending } from "@/lib/tending";

export type CustomMantraRow = {
  id: string;
  text: string;
};

export type MantraView = {
  /** The dawn lighthouse: a stage up for each day you type your mantras. */
  tending: Tending;
  todayISO: string;
  /** The stored set of 1..5 keys, cleaned. */
  set: string[];
  /** The resolved sentences, in order, ready to display and type. */
  items: MantraItem[];
  /** Your own custom mantras, live (unarchived) only. */
  customs: CustomMantraRow[];
};

export type MantraPrompt = {
  todayISO: string;
  items: MantraItem[];
};

function resolveItems(set: readonly string[], customs: readonly CustomMantraRow[]): MantraItem[] {
  const customById = new Map(customs.map((row) => [row.id, row]));
  return set.flatMap<MantraItem>((key) => {
    if (key.startsWith(CUSTOM_MANTRA_PREFIX)) {
      const row = customById.get(key.slice(CUSTOM_MANTRA_PREFIX.length));
      return row ? [{ key, text: row.text, custom: true }] : [];
    }
    const found = findMantra(key);
    return found
      ? [{ key: found.id, text: found.text, custom: false, group: found.group, ref: found.ref }]
      : [];
  });
}

/**
 * Lean check for `AuthedProviders`: returns the user's daily mantras if Mantra
 * is enabled and today's session hasn't been done yet; null otherwise.
 * Request-cached so layout + page never query twice.
 */
export const getMantraPrompt = cache(async (user: User): Promise<MantraPrompt | null> => {
  if (!user.mindMantraEnabled) return null;

  const today = todayLocal(user.timezone);
  // A break day never interrupts: the once-on-open prompt is for scheduled
  // days only. Mantra stays open on /mind to type anyway.
  if (!isScheduledOn(practiceSchedule(user, "mantra"), today)) return null;
  const [doneToday, customs] = await Promise.all([
    prisma.mantraLog.findUnique({
      where: { userId_date: { userId: user.id, date: today } },
      select: { id: true },
    }),
    prisma.customMantra.findMany({
      where: { userId: user.id, archivedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true, text: true },
    }),
  ]);

  if (doneToday) return null;

  const set = readMantraSet(user.mantraSet, new Set(customs.map((row) => row.id)));
  const items = resolveItems(set, customs);
  if (items.length === 0) return null;

  return {
    todayISO: toISODate(today),
    items,
  };
});

/** Everything `/mind?tab=mantra` needs. */
export async function getMantraView(user: User): Promise<MantraView> {
  const today = todayLocal(user.timezone);
  const todayISO = toISODate(today);

  const [logs, customs] = await Promise.all([
    prisma.mantraLog.findMany({
      where: { userId: user.id },
      select: { date: true },
    }),
    prisma.customMantra.findMany({
      where: { userId: user.id, archivedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true, text: true },
    }),
  ]);

  const dayLabel = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  const set = readMantraSet(user.mantraSet, new Set(customs.map((row) => row.id)));
  const items = resolveItems(set, customs);

  return {
    tending: tend(
      historySince(
        todayISO,
        logs.map((row) => toISODate(row.date)),
        (date) => dayLabel.format(date),
        schedulePredicate(practiceSchedule(user, "mantra")),
      ),
    ),
    todayISO,
    set,
    items,
    customs,
  };
}
