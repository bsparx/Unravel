"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { parseLocalDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { MAX_AMOUNT_CENTS, parseMoneyToCents } from "@/lib/money";
import {
  fieldErrorsFrom,
  formValues,
  reminderIdSchema,
  reminderSchema,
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
      id?: string;
      data: {
        name: string;
        amountCents: number;
        cycle: "WEEKLY" | "MONTHLY" | "YEARLY";
        renewsOn: Date;
        accountEmail: string | null;
        remindDaysBefore: number;
        note: string | null;
      };
    }
  | { ok: false; state: ActionState };

/** Shared by create and update: the schema, then the amount and date. */
function parseReminder(formData: FormData): ParsedReminder {
  const parsed = reminderSchema.safeParse(formValues(formData));
  if (!parsed.success) {
    return {
      ok: false,
      state: {
        status: "error",
        message: "Some of that didn't look right.",
        fieldErrors: fieldErrorsFrom(parsed.error),
      },
    };
  }

  const amountCents = parseMoneyToCents(parsed.data.amount)!;
  if (amountCents < 1 || amountCents > MAX_AMOUNT_CENTS) {
    return {
      ok: false,
      state: { status: "error", message: "That amount is out of range." },
    };
  }

  const renewsOn = parseLocalDate(parsed.data.renewsOn);
  if (!renewsOn) {
    return {
      ok: false,
      state: { status: "error", message: "That date didn't parse." },
    };
  }

  return {
    ok: true,
    id: parsed.data.id,
    data: {
      name: parsed.data.name,
      amountCents,
      cycle: parsed.data.cycle,
      renewsOn,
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
  const parsed = parseReminder(formData);
  if (!parsed.ok) return parsed.state;

  await prisma.reminder.create({
    data: { userId: user.id, type: "SUBSCRIPTION", ...parsed.data },
  });

  revalidateReminderViews();
  return { status: "success", message: `${parsed.data.name} added.` };
}

export async function updateReminder(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = parseReminder(formData);
  if (!parsed.ok) return parsed.state;
  if (!parsed.id) {
    return { status: "error", message: "Which reminder was that?" };
  }

  const { count } = await prisma.reminder.updateMany({
    where: { id: parsed.id, userId: user.id },
    data: parsed.data,
  });
  if (count === 0) {
    return { status: "error", message: "That reminder is gone." };
  }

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

  const existing = await prisma.reminder.findFirst({
    where: { id: parsed.data.id, userId: user.id },
    select: { cancelledAt: true },
  });
  if (!existing) return;

  await prisma.reminder.updateMany({
    where: { id: parsed.data.id, userId: user.id },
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
