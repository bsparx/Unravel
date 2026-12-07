"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { todayLocal } from "@/lib/dates";
import { prisma } from "@/lib/db";
import {
  CUSTOM_MANTRA_PREFIX,
  MANTRA_MAX_ITEMS,
  findMantra,
  readMantraSet,
} from "@/lib/mantras";
import {
  type ActionState,
  cuid,
  customMantraSchema,
  fieldErrorsFrom,
  formValues,
  mantraSetSchema,
} from "@/lib/validation";

const invalid = (error: Parameters<typeof fieldErrorsFrom>[0]): ActionState => ({
  status: "error",
  message: error.issues[0]?.message ?? "Some of that didn't look right.",
  fieldErrors: fieldErrorsFrom(error),
});

async function liveCustomMap(userId: string): Promise<Map<string, string>> {
  const rows = await prisma.customMantra.findMany({
    where: { userId, archivedAt: null },
    select: { id: true, text: true },
  });
  return new Map(rows.map((row) => [row.id, row.text]));
}

/**
 * Save the user's daily mantra set (1 to 5 ordered keys). Every key must be a
 * shared catalogue id or one of the user's own live custom mantras.
 */
export async function saveMantraSet(formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = mantraSetSchema.safeParse(formValues(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "That set didn't look right.",
    };
  }

  const customs = await liveCustomMap(user.id);
  const keys = parsed.data.set;
  const unknown = keys.find((key) =>
    key.startsWith(CUSTOM_MANTRA_PREFIX)
      ? !customs.has(key.slice(CUSTOM_MANTRA_PREFIX.length))
      : !findMantra(key),
  );
  if (unknown) return { status: "error", message: "One of those mantras isn't available any more." };
  if (new Set(keys).size !== keys.length) {
    return { status: "error", message: "Each mantra can only be in your set once." };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { mantraSet: keys },
  });

  revalidatePath("/", "layout");
  revalidatePath("/mind");
  return { status: "success" };
}

/**
 * Record today's completed mantra session. The set is read from the database
 * and snapshotted onto the day's row; completing again the same day is a no-op.
 */
export async function completeMantra(): Promise<ActionState> {
  const user = await requireUser();
  const customs = await liveCustomMap(user.id);
  const keys = readMantraSet(user.mantraSet, new Set(customs.keys()));
  const items = keys.flatMap((key) => {
    if (key.startsWith(CUSTOM_MANTRA_PREFIX)) {
      const text = customs.get(key.slice(CUSTOM_MANTRA_PREFIX.length));
      return text ? [{ key, text }] : [];
    }
    const found = findMantra(key);
    return found ? [{ key: found.id, text: found.text }] : [];
  });

  const date = todayLocal(user.timezone);
  await prisma.mantraLog.upsert({
    where: { userId_date: { userId: user.id, date } },
    create: { userId: user.id, date, items },
    update: {},
  });

  revalidatePath("/", "layout");
  revalidatePath("/mind");
  revalidatePath("/stats");
  return { status: "success" };
}

/** Take today back: for a day marked by mistake. */
export async function undoMantra(): Promise<void> {
  const user = await requireUser();
  await prisma.mantraLog.deleteMany({
    where: { userId: user.id, date: todayLocal(user.timezone) },
  });

  revalidatePath("/", "layout");
  revalidatePath("/mind");
  revalidatePath("/stats");
}

/**
 * Write a mantra of your own, or edit one. A new custom mantra joins the end
 * of the user's set automatically while there is room (under 5).
 */
export async function saveCustomMantra(formData: FormData): Promise<ActionState & { id?: string }> {
  const user = await requireUser();
  const parsed = customMantraSchema.safeParse(formValues(formData));
  if (!parsed.success) return invalid(parsed.error);

  const { id, text } = parsed.data;
  if (id) {
    const { count } = await prisma.customMantra.updateMany({
      where: { id, userId: user.id, archivedAt: null },
      data: { text },
    });
    if (count === 0) return { status: "error", message: "That mantra isn't there any more." };
    revalidatePath("/", "layout");
    revalidatePath("/mind");
    return { status: "success", id };
  }

  const customs = await liveCustomMap(user.id);
  const set = readMantraSet(user.mantraSet, new Set(customs.keys()));
  const created = await prisma.customMantra.create({
    data: { userId: user.id, text },
  });

  if (set.length < MANTRA_MAX_ITEMS) {
    await prisma.user.update({
      where: { id: user.id },
      data: { mantraSet: [...set, `${CUSTOM_MANTRA_PREFIX}${created.id}`] },
    });
  }

  revalidatePath("/", "layout");
  revalidatePath("/mind");
  return { status: "success", id: created.id };
}

/**
 * Archive one of your custom mantras. It leaves your set; past completed days
 * keep their snapshot.
 */
export async function archiveCustomMantra(id: string): Promise<void> {
  const user = await requireUser();
  const parsed = cuid.safeParse(id);
  if (!parsed.success) return;

  const { count } = await prisma.customMantra.updateMany({
    where: { id: parsed.data, userId: user.id, archivedAt: null },
    data: { archivedAt: new Date() },
  });
  if (count > 0) {
    const customs = await liveCustomMap(user.id);
    await prisma.user.update({
      where: { id: user.id },
      data: { mantraSet: readMantraSet(user.mantraSet, new Set(customs.keys())) },
    });
  }

  revalidatePath("/", "layout");
  revalidatePath("/mind");
}
