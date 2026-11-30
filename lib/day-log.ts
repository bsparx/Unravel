/**
 * The day log — one row per user per local day.
 *
 * What's left of it is the evening: when the day was closed. The morning's
 * "one thing" moved to the day's frogs (lib/frogs.ts, the Frog table); the
 * old selections were copied there and `selectedTaskId` is kept only as
 * history. Created lazily, like TaskOccurrence: a day nobody closed has no
 * row.
 */

import { prisma } from "@/lib/db";

export async function markDayClosed(
  userId: string,
  date: Date,
): Promise<void> {
  await prisma.dayLog.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, closedAt: new Date() },
    update: { closedAt: new Date() },
  });
}
