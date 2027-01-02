"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { addDays, parseLocalDate } from "@/lib/dates";
import type { PrayerKind } from "@/lib/generated/prisma/client";
import { KAZA_DAYS } from "@/lib/prayer-math";
import { PRAYERS, currentPrayerDay } from "@/lib/prayers";

/**
 * Check or uncheck one prayer of one day. Which kind of mark it is, the
 * server decides from the day, never the client:
 *
 * - The day still open (today, or yesterday until its Isha closes): an
 *   ordinary check, toggled. The UI only offers it once the prayer's window
 *   has begun; this trusts that gate. A mis-tap shouldn't be permanent, and
 *   the unique constraint makes the create side idempotent.
 * - A closed day in the last three (KAZA_DAYS), on or after the first day
 *   anything was marked: a kaza, the prayer made up. It counts for its day,
 *   so a missed day can be won back within that window. Tapping a kaza again
 *   takes it back; a prayer kept on its own day is the record of that day and
 *   stays as it is.
 * - A day not yet begun, before you began, or older than the tracked days:
 *   nothing.
 *
 * After every write the rows older than the tracked days are pruned, so the
 * database never holds more than four days including today.
 *
 * Every write is scoped by userId, the same rule as every other action.
 */
export async function togglePrayer(formData: FormData): Promise<void> {
  const user = await requireUser();

  const prayer = formData.get("prayer")?.toString();
  const date = parseLocalDate(formData.get("date")?.toString() ?? "");
  if (!prayer || !PRAYERS.includes(prayer as PrayerKind) || !date) return;

  const where = {
    userId: user.id,
    date,
    prayer: prayer as PrayerKind,
  };

  const open = await currentPrayerDay(user);
  if (date.getTime() > open.getTime()) return;

  const oldest = addDays(open, -KAZA_DAYS);
  if (date.getTime() < oldest.getTime()) return;

  if (date.getTime() === open.getTime()) {
    // Delete first: un-checking is then one write, and only a check that
    // wasn't there needs the second. `skipDuplicates` keeps a double tap from
    // tripping the unique constraint.
    const { count } = await prisma.prayerCheck.deleteMany({ where });
    if (count === 0) {
      await prisma.prayerCheck.createMany({ data: [where], skipDuplicates: true });
    }
  } else {
    const [first, existing] = await Promise.all([
      prisma.prayerCheck.findFirst({
        where: { userId: user.id },
        orderBy: { date: "asc" },
        select: { date: true },
      }),
      prisma.prayerCheck.findUnique({
        where: { userId_date_prayer: where },
        select: { kaza: true },
      }),
    ]);
    if (!first || date.getTime() < first.date.getTime()) return;

    if (existing) {
      if (existing.kaza) await prisma.prayerCheck.deleteMany({ where: { ...where, kaza: true } });
    } else {
      await prisma.prayerCheck.createMany({ data: [{ ...where, kaza: true }], skipDuplicates: true });
    }
  }

  // Keep the table to the tracked days: today plus the last three closed days.
  await prisma.prayerCheck.deleteMany({
    where: { userId: user.id, date: { lt: oldest } },
  });

  revalidatePath("/heart");
  revalidatePath("/calendar");
  revalidatePath("/stats");
  revalidatePath("/close");
}
