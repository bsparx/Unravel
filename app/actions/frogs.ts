"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { addDays, parseLocalDate, todayLocal } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { MAX_FROGS, clampFrogCount, isFrogPractice, type FrogPractice } from "@/lib/frogs";
import { getHabitBar, toggleHabitDone } from "@/lib/habit-progress";
import { setOccurrenceStatus } from "@/lib/occurrences";
import { cuid } from "@/lib/validation";

/**
 * Eating the Frog: choosing a day's frogs, and eating one from a frog list.
 *
 * Every export here is a public POST endpoint, so each one reads the caller
 * from the session and touches only that caller's rows: a task id from the
 * client is a claim to be checked, never a fact.
 */

function revalidateFrogs() {
  revalidatePath("/");
  revalidatePath("/skills");
  revalidatePath("/close");
  revalidatePath("/day");
  revalidatePath("/tasks");
  revalidatePath("/habits");
  revalidatePath("/calendar");
  revalidatePath("/stats");
}

const frogRef = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("task"), id: cuid }),
  z.object({ kind: z.literal("practice"), id: z.string().refine(isFrogPractice, "Not a practice.") }),
  z.object({ kind: z.literal("new"), title: z.string().trim().min(1).max(200) }),
]);

const setFrogsSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  frogs: z.array(frogRef).max(MAX_FROGS),
});

export type SetFrogsResult = { ok: true } | { ok: false; message: string };

/**
 * A day's frogs, in the order to eat them. Replaces whatever the day held:
 * the chooser always sends the whole list. New to-dos typed into the chooser
 * are created here, due that day, so a frog is always something real.
 *
 * Only today and tomorrow can be chosen for: the night before, or on the day.
 */
export async function setFrogs(input: z.input<typeof setFrogsSchema>): Promise<SetFrogsResult> {
  const user = await requireUser();
  const parsed = setFrogsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Those frogs didn't look right." };

  const date = parseLocalDate(parsed.data.date);
  const today = todayLocal(user.timezone);
  if (!date || date < today || date > addDays(today, 1)) {
    return { ok: false, message: "Frogs are chosen for today or tomorrow." };
  }

  const limit = clampFrogCount(user.frogCount);
  const refs = parsed.data.frogs.slice(0, limit);

  // Every task named has to be the caller's own, and still around.
  const taskIds = refs.flatMap((ref) => (ref.kind === "task" ? [ref.id] : []));
  const owned = new Set(
    (
      await prisma.task.findMany({
        where: { id: { in: taskIds }, userId: user.id, archivedAt: null },
        select: { id: true },
      })
    ).map((task) => task.id),
  );
  if (taskIds.some((id) => !owned.has(id))) {
    return { ok: false, message: "One of those is gone. Have another look." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.frog.deleteMany({ where: { userId: user.id, date } });

    const seen = new Set<string>();
    let position = 0;
    for (const ref of refs) {
      let taskId: string | null = null;
      let practice: FrogPractice | null = null;
      if (ref.kind === "task") taskId = ref.id;
      else if (ref.kind === "practice") practice = ref.id as FrogPractice;
      else {
        const task = await tx.task.create({
          data: { userId: user.id, type: "TODO", title: ref.title, dueDate: date, sortOrder: Date.now() },
          select: { id: true },
        });
        taskId = task.id;
      }
      const key = taskId ? `task:${taskId}` : `practice:${practice}`;
      if (seen.has(key)) continue;
      seen.add(key);
      await tx.frog.create({ data: { userId: user.id, date, position, taskId, practice } });
      position += 1;
    }
  });

  revalidateFrogs();
  return { ok: true };
}

const eatSchema = z.object({
  taskId: cuid,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  eaten: z.boolean(),
});

/**
 * Eat a frog that's a to-do or a habit, or take it back. The same writes the
 * day list makes when you tick the thing there: a to-do is completed, a
 * habit's minimal task is claimed for the day (and a habit that wants a
 * written note still waits for it). Practices aren't eaten here: they're
 * eaten by doing them.
 */
export async function eatFrog(input: z.input<typeof eatSchema>): Promise<SetFrogsResult> {
  const user = await requireUser();
  const parsed = eatSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "That didn't look right." };

  const date = parseLocalDate(parsed.data.date);
  const today = todayLocal(user.timezone);
  if (!date || date.getTime() !== today.getTime()) {
    return { ok: false, message: "Only today's frogs can be eaten." };
  }

  const task = await prisma.task.findFirst({
    where: { id: parsed.data.taskId, userId: user.id },
    select: { id: true, type: true },
  });
  if (!task) return { ok: false, message: "That frog is gone." };

  if (task.type === "TODO") {
    await prisma.task.update({
      where: { id: task.id },
      data: { completedAt: parsed.data.eaten ? new Date() : null },
    });
    await setOccurrenceStatus(user.id, task.id, today, parsed.data.eaten ? "DONE" : "PENDING");
  } else {
    const bar = await getHabitBar(user.id, task.id);
    if (bar) await toggleHabitDone(user.id, bar, today, parsed.data.eaten);
    else await setOccurrenceStatus(user.id, task.id, today, parsed.data.eaten ? "DONE" : "PENDING");
  }

  revalidateFrogs();
  return { ok: true };
}
