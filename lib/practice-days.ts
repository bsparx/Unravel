/**
 * Which days a practice was done, for practice frogs (lib/frogs.ts).
 *
 * The same "done" each practice's own scene keeps (lib/mind-data.ts,
 * lib/heart-data.ts, lib/body-data.ts, lib/reading-data.ts,
 * lib/skills-data.ts), read lean: dates only, only for the practices asked
 * about, and only from `from` on. A frog that's a sitting is eaten on the
 * days the garden counts, and nowhere else.
 */

import { addDays, toISODate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { fastDoneDays } from "@/lib/fasting";
import type { FrogPractice } from "@/lib/frogs";
import type { User } from "@/lib/generated/prisma/client";
import { fullPrayerDays } from "@/lib/prayer-math";

type DaySet = Set<string>;

/**
 * For each practice asked about, the ISO days on or after `from` it was done.
 * `from` is a local calendar day at UTC midnight.
 */
export async function practiceDoneDays(
  user: Pick<User, "id" | "timezone">,
  practices: readonly FrogPractice[],
  from: Date,
  now: Date = new Date(),
): Promise<Map<FrogPractice, DaySet>> {
  const wanted = new Set(practices);
  const out = new Map<FrogPractice, DaySet>();
  if (wanted.size === 0) return out;

  // Instants (a sitting, a disputation, a fast) are bucketed into the user's
  // own days, so the query reaches a day further back than `from`.
  const since = addDays(from, -1);
  const localISO = new Intl.DateTimeFormat("en-CA", {
    timeZone: user.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const days = (rows: readonly { date: Date }[]) => rows.map((row) => toISODate(row.date));
  const userId = user.id;
  const dated = { userId, date: { gte: from } };

  const reads: Record<FrogPractice, () => Promise<string[]>> = {
    prayer: async () =>
      fullPrayerDays(
        await prisma.prayerCheck.findMany({ where: dated, select: { date: true, prayer: true } }),
      ),
    gratitude: async () =>
      days(await prisma.journalEntry.findMany({ where: { ...dated, kind: "GRATITUDE" }, select: { date: true } })),
    dua: async () =>
      days(await prisma.journalEntry.findMany({ where: { ...dated, kind: "DUA" }, select: { date: true } })),
    recitation: async () =>
      days(await prisma.recitationLog.findMany({ where: dated, select: { date: true } })),
    braindump: async () =>
      days(await prisma.brainDump.findMany({ where: dated, select: { date: true } })),
    journal: async () =>
      days(await prisma.mindJournalEntry.findMany({ where: dated, distinct: ["date"], select: { date: true } })),
    meditate: async () =>
      (
        await prisma.meditationSession.findMany({
          where: { userId, seconds: { gt: 0 }, startedAt: { gte: since } },
          select: { startedAt: true },
        })
      ).map((row) => localISO.format(row.startedAt)),
    reading: async () =>
      days(await prisma.readingLog.findMany({ where: dated, distinct: ["date"], select: { date: true } })),
    wishes: async () =>
      days(await prisma.wishRehearsal.findMany({ where: dated, select: { date: true } })),
    disputations: async () => {
      const [written, revisited] = await Promise.all([
        prisma.disputation.findMany({ where: { userId, createdAt: { gte: since } }, select: { createdAt: true } }),
        prisma.disputationRevisit.findMany({ where: dated, select: { date: true } }),
      ]);
      return [...written.map((row) => localISO.format(row.createdAt)), ...days(revisited)];
    },
    mantra: async () =>
      days(await prisma.mantraLog.findMany({ where: dated, select: { date: true } })),
    exercises: async () =>
      days(await prisma.exerciseCheckoff.findMany({ where: dated, select: { date: true } })),
    fasting: async () =>
      fastDoneDays(
        await prisma.fast.findMany({
          // A fast that ended on `from` may have started two days before it.
          where: { userId, OR: [{ endedAt: null }, { endedAt: { gte: addDays(from, -1) } }] },
          select: { id: true, startedAt: true, endedAt: true, targetMinutes: true },
        }),
        user.timezone,
        now,
      ),
    development: async () =>
      days(await prisma.devLog.findMany({ where: dated, select: { date: true } })),
  };

  const fromISO = toISODate(from);
  await Promise.all(
    [...wanted].map(async (practice) => {
      const list = await reads[practice]();
      out.set(practice, new Set(list.filter((iso) => iso >= fromISO)));
    }),
  );
  return out;
}
