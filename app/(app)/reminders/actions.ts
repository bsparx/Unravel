"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { parseLocalDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import type { ReminderType } from "@/lib/generated/prisma/client";
import { MAX_AMOUNT_CENTS, parseMoneyToCents } from "@/lib/money";
import {
  fieldErrorsFrom,
  formValues,
  reminderIdSchema,
  reminderSchema,
  subscriptionSchema,
  type ActionState,
} from "@/lib/validation";

/** Every surface that reads reminders: the page, the /day alert, budget. */
function revalidateReminderViews() {
  revalidatePath("/reminders");
  revalidatePath("/day");
  revalidatePath("/days");
  revalidatePath("/budget");
}

type ParsedReminder =
  | {
      ok: true;
      title: string;
      date: Date;
      remindDaysBefore: number;
      subscription: {
        amountCents: number;
        cycle: "WEEKLY" | "MONTHLY" | "YEARLY";
        accountEmail: string | null;
        remindDaysBefore: number;
        note: string | null;
      } | null;
    }
  | { ok: false; state: ActionState };

const dateError: ParsedReminder = {
  ok: false,
  state: { status: "error", message: "That date didn't parse." },
};

function formError(fieldErrors: Record<string, string>): ParsedReminder {
  return {
    ok: false,
    state: {
      status: "error",
      message: "Some of that didn't look right.",
      fieldErrors,
    },
  };
}

/** Shared by create and update. A plain reminder is a task and a day; a subscription adds its money. */
function parseReminder(formData: FormData, type: ReminderType): ParsedReminder {
  if (type === "PLAIN") {
    const parsed = reminderSchema.safeParse(formValues(formData));
    if (!parsed.success) return formError(fieldErrorsFrom(parsed.error));

    const date = parseLocalDate(parsed.data.date);
    if (!date) return dateError;

    return {
      ok: true,
      title: parsed.data.title,
      date,
      remindDaysBefore: parsed.data.remindDaysBefore,
      subscription: null,
    };
  }

  const parsed = subscriptionSchema.safeParse(formValues(formData));
  if (!parsed.success) return formError(fieldErrorsFrom(parsed.error));

  const amountCents = parseMoneyToCents(parsed.data.amount)!;
  if (amountCents < 1 || amountCents > MAX_AMOUNT_CENTS) {
    return {
      ok: false,
      state: { status: "error", message: "That amount is out of range." },
    };
  }

  const date = parseLocalDate(parsed.data.date);
  if (!date) return dateError;

  return {
    ok: true,
    title: parsed.data.title,
    date,
    remindDaysBefore: parsed.data.remindDaysBefore,
    subscription: {
      amountCents,
      cycle: parsed.data.cycle,
      accountEmail: parsed.data.accountEmail ?? null,
      remindDaysBefore: parsed.data.remindDaysBefore,
      note: parsed.data.note || null,
    },
  };
}

export async function createReminder(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const type: ReminderType =
    formData.get("type") === "SUBSCRIPTION" ? "SUBSCRIPTION" : "PLAIN";
  const parsed = parseReminder(formData, type);
  if (!parsed.ok) return parsed.state;

  await prisma.reminder.create({
    data: {
      userId: user.id,
      type,
      title: parsed.title,
      date: parsed.date,
      remindDaysBefore: parsed.subscription
        ? undefined
        : parsed.remindDaysBefore,
      subscription: parsed.subscription
        ? { create: parsed.subscription }
        : undefined,
    },
  });

  revalidateReminderViews();
  return { status: "success", message: `${parsed.title} added.` };
}

export async function updateReminder(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const target = reminderIdSchema.safeParse(formValues(formData));
  if (!target.success) {
    return { status: "error", message: "Which reminder was that?" };
  }

  const owned = await prisma.reminder.findFirst({
    where: { id: target.data.id, userId: user.id },
    select: { type: true },
  });
  if (!owned) {
    return { status: "error", message: "That reminder is gone." };
  }

  const parsed = parseReminder(formData, owned.type);
  if (!parsed.ok) return parsed.state;

  await prisma.reminder.update({
    where: { id: target.data.id },
    data: {
      title: parsed.title,
      date: parsed.date,
      remindDaysBefore: parsed.subscription
        ? undefined
        : parsed.remindDaysBefore,
      subscription: parsed.subscription
        ? { update: parsed.subscription }
        : undefined,
    },
  });

  revalidateReminderViews();
  return { status: "success", message: "Saved." };
}

/**
 * Cancel, or bring back. A toggle so a mis-tap is undoable; the row stays
 * either way, because "what was I paying for in March" is worth keeping.
 */
export async function toggleReminderCancelled(
  formData: FormData,
): Promise<void> {
  const user = await requireUser();
  const parsed = reminderIdSchema.safeParse(formValues(formData));
  if (!parsed.success) return;

  const existing = await prisma.subscription.findFirst({
    where: { reminderId: parsed.data.id, reminder: { userId: user.id } },
    select: { cancelledAt: true },
  });
  if (!existing) return;

  await prisma.subscription.update({
    where: { reminderId: parsed.data.id },
    data: { cancelledAt: existing.cancelledAt ? null : new Date() },
  });
  revalidateReminderViews();
}

/** For a reminder that should never have been entered. */
export async function deleteReminder(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = reminderIdSchema.safeParse(formValues(formData));
  if (!parsed.success) return;

  await prisma.reminder.deleteMany({
    where: { id: parsed.data.id, userId: user.id },
  });
  revalidateReminderViews();
}
