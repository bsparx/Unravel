"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { todayLocal } from "@/lib/dates";
import { prisma } from "@/lib/db";
import {
  type ActionState,
  cuid,
  fieldErrorsFrom,
  formValues,
  mindJournalSchema,
} from "@/lib/validation";

/** Create a new Mind journal entry, or edit an existing one. */
export async function saveMindJournalEntry(
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = mindJournalSchema.safeParse(formValues(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Some of that didn't look right.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }

  const { id, title, body, prompt, minutes } = parsed.data;

  if (id) {
    const { count } = await prisma.mindJournalEntry.updateMany({
      where: { id, userId: user.id },
      data: {
        title: title ?? null,
        body,
        prompt: prompt ?? null,
        minutes: minutes ?? null,
      },
    });
    if (count === 0) {
      return { status: "error", message: "That entry no longer exists." };
    }
  } else {
    const date = todayLocal(user.timezone);
    await prisma.mindJournalEntry.create({
      data: {
        userId: user.id,
        date,
        title: title ?? null,
        body,
        prompt: prompt ?? null,
        minutes: minutes ?? null,
      },
    });
  }

  revalidatePath("/mind");
  revalidatePath("/stats");
  return { status: "success" };
}

/** Star or unstar a journal entry (your personal "Savings Bank" of insights). */
export async function toggleMindJournalStar(
  id: string,
): Promise<{ ok: boolean; starred?: boolean }> {
  const user = await requireUser();
  const parsed = cuid.safeParse(id);
  if (!parsed.success) return { ok: false };

  const existing = await prisma.mindJournalEntry.findFirst({
    where: { id: parsed.data, userId: user.id },
    select: { id: true, starred: true },
  });
  if (!existing) return { ok: false };

  const next = !existing.starred;
  await prisma.mindJournalEntry.update({
    where: { id: existing.id },
    data: { starred: next },
  });

  revalidatePath("/mind");
  return { ok: true, starred: next };
}

export async function deleteMindJournalEntry(id: string): Promise<void> {
  const user = await requireUser();
  const parsed = cuid.safeParse(id);
  if (!parsed.success) return;

  await prisma.mindJournalEntry.deleteMany({
    where: { id: parsed.data, userId: user.id },
  });

  revalidatePath("/mind");
  revalidatePath("/stats");
}
