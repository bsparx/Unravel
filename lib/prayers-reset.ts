/**
 * The daily prayer housekeeping, run by the 4 AM Asia/Karachi cron.
 *
 * Prayer checks are kept for four tracked days only — today (or yesterday
 * until Fajr) plus the last three closed days (PRAYER_TRACK_DAYS) — so kaza
 * can never build a backlog. Rows older than that are pruned here, and the
 * app also prunes on every write. PrayerDayTimes rows older than a week are
 * pruned too, so a date is refetched from Aladhan (and so reflects the city's
 * current schedule) on the next visit, while staying around long enough to
 * serve as the offline fallback.
 */

import { prisma } from "@/lib/db";
import { addDays, todayLocal } from "@/lib/dates";
import { PRAYER_TRACK_DAYS } from "@/lib/prayer-math";

/**
 * Hobby plan: one cron run a day can only hit one zone's 4 AM. The zones list
 * is fixed here the same way `lib/habit-steps-reset.ts` fixes its midnight
 * zones; extend it when the plan can afford hourly runs.
 */
export const PRAYER_RESET_TIMEZONES = ["Asia/Karachi"] as const;

export type PrayerResetResult = {
  timezone: string;
  checksPruned: number;
  cachePruned: number;
};

export async function resetPrayers(): Promise<PrayerResetResult[]> {
  const results: PrayerResetResult[] = [];

  for (const timezone of PRAYER_RESET_TIMEZONES) {
    const today = todayLocal(timezone);

    // At 04:00 the prayer day is still yesterday, so the tracked days are
    // today-4 through today-1: keep dates >= today - PRAYER_TRACK_DAYS.
    const [{ count: checksPruned }, { count: cachePruned }] = await Promise.all([
      prisma.prayerCheck.deleteMany({
        where: {
          date: { lt: addDays(today, -PRAYER_TRACK_DAYS) },
        },
      }),
      prisma.prayerDayTimes.deleteMany({
        where: {
          date: { lt: addDays(today, -7) },
        },
      }),
    ]);

    results.push({ timezone, checksPruned, cachePruned });
  }

  return results;
}
