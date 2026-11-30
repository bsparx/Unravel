"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { startRecoverySession } from "@/app/(app)/timer/actions";
import { requireUser } from "@/lib/auth";
import { closeStepHref, nextCloseStep } from "@/lib/close-ritual";
import { todayLocal } from "@/lib/dates";
import { markDayClosed } from "@/lib/day-log";
import { prisma } from "@/lib/db";
import {
  endingSummarySchema,
  formValues,
  journalSchema,
} from "@/lib/validation";
import { Prisma, type JournalKind } from "@/lib/generated/prisma/client";

/**
 * The close.
 *
 * Every step writes on advance rather than at the end. Bailing out halfway
 * keeps everything you already entered — there is no final submit holding the
 * ritual hostage, because a ritual you can only complete perfectly is a ritual
 * you stop doing.
 */

/** Optional Step 0 — end-of-day summary & reflections (when toggled on in Settings). */
export async function saveEndingSummary(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = endingSummarySchema.safeParse(formValues(formData));

  if (parsed.success) {
    const date = todayLocal(user.timezone);
    const data = parsed.data;
    const missedNotes =
      data.missedNotes.length > 0 ? data.missedNotes : Prisma.DbNull;

    await prisma.endingSummary.upsert({
      where: { userId_date: { userId: user.id, date } },
      create: {
        userId: user.id,
        date,
        keepDoing: data.keepDoing ?? null,
        tryTomorrow: data.tryTomorrow ?? null,
        avoid: data.avoid ?? null,
        missedNotes,
        habitsDone: data.habitsDone ?? null,
        habitsTotal: data.habitsTotal ?? null,
        productiveSeconds: data.productiveSeconds ?? null,
      },
      update: {
        keepDoing: data.keepDoing ?? null,
        tryTomorrow: data.tryTomorrow ?? null,
        avoid: data.avoid ?? null,
        missedNotes,
        habitsDone: data.habitsDone ?? null,
        habitsTotal: data.habitsTotal ?? null,
        productiveSeconds: data.productiveSeconds ?? null,
      },
    });

    revalidatePath("/");
    revalidatePath("/day");
    revalidatePath("/days");
    revalidatePath("/stats");
  }

  advance("summary", user);
}

/**
 * Save only missed-habit reasons (used inline when Ending Summary is toggled
 * off so users on `/close` can still document why an open habit slipped).
 */
export async function saveMissedNotes(
  formData: FormData,
): Promise<{ ok: boolean }> {
  const user = await requireUser();
  const parsed = endingSummarySchema.safeParse({
    missedNotes: formData.get("missedNotes") ?? "[]",
  });
  if (!parsed.success) return { ok: false };

  const date = todayLocal(user.timezone);
  const notes = parsed.data.missedNotes;

  if (notes.length === 0) {
    await prisma.endingSummary.updateMany({
      where: { userId: user.id, date },
      data: { missedNotes: Prisma.DbNull },
    });
  } else {
    await prisma.endingSummary.upsert({
      where: { userId_date: { userId: user.id, date } },
      create: { userId: user.id, date, missedNotes: notes },
      update: { missedNotes: notes },
    });
  }

  revalidatePath("/stats");
  revalidatePath("/close");
  return { ok: true };
}

/**
 * Step 1 — tomorrow's frogs. They're saved by the chooser as they're set
 * (app/actions/frogs.ts), so moving on is all that's left.
 */
export async function nextFromFrogs(): Promise<void> {
  const user = await requireUser();
  advance("one-thing", user);
}

/** Step 2 — the worry dump. */
export async function saveWorry(formData: FormData): Promise<void> {
  const user = await requireUser();
  await saveJournal(user, formData, "WORRY");
  advance("worry", user);
}

/**
 * Step 3 — the hand-off.
 *
 * Marks the day closed and starts recovery *server-side*, so the last thing
 * that happens is the timer already running rather than another button.
 */
export async function handOff(): Promise<void> {
  const user = await requireUser();

  // Independent: stamping the day closed and starting the rest.
  await Promise.all([
    markDayClosed(user.id, todayLocal(user.timezone)),
    startRecoverySession(),
  ]);

  revalidatePath("/");
  redirect("/timer");
}

/** Leave without finishing. Everything entered so far is already saved. */
export async function bailOut(): Promise<void> {
  redirect("/");
}

// ---------------------------------------------------------------- internals

function advance(
  from: Parameters<typeof nextCloseStep>[0],
  user: { endingSummaryEnabled: boolean; frogAtClose: boolean },
) {
  const next = nextCloseStep(from, user.endingSummaryEnabled, user.frogAtClose);
  revalidatePath("/close");
  redirect(next ? closeStepHref(next) : "/");
}

async function saveJournal(
  user: Awaited<ReturnType<typeof requireUser>>,
  formData: FormData,
  kind: JournalKind,
): Promise<void> {
  const parsed = journalSchema.safeParse({ body: formData.get("body") ?? "" });
  if (!parsed.success) return;

  const date = todayLocal(user.timezone);
  const body = parsed.data.body;

  // An empty answer is a real answer — "nothing is worrying me tonight". It
  // removes the row rather than storing a blank one.
  if (body.length === 0) {
    await prisma.journalEntry.deleteMany({
      where: { userId: user.id, date, kind },
    });
    return;
  }

  await prisma.journalEntry.upsert({
    where: { userId_date_kind: { userId: user.id, date, kind } },
    create: { userId: user.id, date, kind, body },
    update: { body },
  });
}
