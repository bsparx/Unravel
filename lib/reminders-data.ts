import "server-only";

import { todayLocal } from "@/lib/dates";
import { prisma } from "@/lib/db";
import type { ReminderType, User } from "@/lib/generated/prisma/client";
import {
  daysUntil,
  isRenewingSoon,
  monthlyCostCents,
  nextRenewal,
  type SubscriptionCycle,
} from "@/lib/subscriptions";

export type SubscriptionView = {
  amountCents: number;
  cycle: SubscriptionCycle;
  accountEmail: string | null;
  remindDaysBefore: number;
  note: string | null;
  /** Set when cancelled. The row stays, struck through, and never alerts. */
  cancelled: boolean;
};

export type ReminderView = {
  id: string;
  type: ReminderType;
  /** The task, or a subscription's name. */
  title: string;
  /** The day it's for. A subscription's is the renewal day its cycle counts from. */
  date: Date;
  /** The first day on or after today it applies. A plain reminder's is its date. */
  next: Date;
  daysUntil: number;
  /** How far out /day starts warning. A plain reminder's own, else its subscription's. */
  remindDaysBefore: number;
  /** Due now and not cancelled: inside its warning window. */
  due: boolean;
  /** A plain reminder whose day has gone. */
  past: boolean;
  subscription: SubscriptionView | null;
};

export type RemindersOverview = {
  /** Due and upcoming first, then past, then cancelled. */
  rows: ReminderView[];
  /** Active subscriptions normalised to a month, summed. */
  monthlyCents: number;
  activeSubscriptionCount: number;
  today: Date;
};

export async function getReminders(user: User): Promise<RemindersOverview> {
  const today = todayLocal(user.timezone);
  const rows = await prisma.reminder.findMany({
    where: { userId: user.id },
    include: { subscription: true },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });

  const views: ReminderView[] = rows.map((row) => {
    const sub = row.subscription;
    const next = sub ? nextRenewal(row.date, sub.cycle, today) : row.date;
    const days = daysUntil(next, today);
    const cancelled = sub !== null && sub.cancelledAt !== null;
    const lead = sub ? sub.remindDaysBefore : row.remindDaysBefore;
    return {
      id: row.id,
      type: row.type,
      title: row.title,
      date: row.date,
      next,
      daysUntil: days,
      remindDaysBefore: lead,
      due: !cancelled && isRenewingSoon(next, today, lead),
      past: !sub && days < 0,
      subscription: sub
        ? {
            amountCents: sub.amountCents,
            cycle: sub.cycle,
            accountEmail: sub.accountEmail,
            remindDaysBefore: sub.remindDaysBefore,
            note: sub.note,
            cancelled,
          }
        : null,
    };
  });

  const rank = (view: ReminderView) =>
    view.subscription?.cancelled ? 2 : view.past ? 1 : 0;
  views.sort(
    (a, b) => rank(a) - rank(b) || a.next.getTime() - b.next.getTime(),
  );

  const activeSubs = views.flatMap((view) =>
    view.subscription && !view.subscription.cancelled
      ? [view.subscription]
      : [],
  );
  return {
    rows: views,
    monthlyCents: activeSubs.reduce(
      (total, sub) => total + monthlyCostCents(sub.amountCents, sub.cycle),
      0,
    ),
    activeSubscriptionCount: activeSubs.length,
    today,
  };
}

/** What /day warns about: reminders due now. */
export async function getDueReminders(
  user: User,
): Promise<{ rows: ReminderView[]; today: Date }> {
  const overview = await getReminders(user);
  return {
    rows: overview.rows.filter((view) => view.due),
    today: overview.today,
  };
}
