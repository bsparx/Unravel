"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseLocalDate } from "@/lib/dates";
import { clampFrogCount } from "@/lib/frogs";
import type { User } from "@/lib/generated/prisma/client";
import { parseQuickAdd } from "@/lib/quick-parse";
import { stepCreateRows } from "@/lib/step-sync";
import {
  type ActionState,
  createOneThingSchema,
  fieldErrorsFrom,
  formValues,
  selectOneThingSchema,
} from "@/lib/validation";

function revalidateFocus() {
  revalidatePath("/");
  revalidatePath("/day");
  revalidatePath("/behavior");
  revalidatePath("/close");
  revalidatePath("/skills");
}

/**
 * Make a task one of the day's frogs (lib/frogs.ts): the next one in line, or,
 * when the day already holds as many as Settings allows, in place of the last.
 */
async function addTaskFrog(user: User, date: Date, taskId: string): Promise<void> {
  const rows = await prisma.frog.findMany({
    where: { userId: user.id, date },
    orderBy: { position: "asc" },
    select: { id: true, taskId: true, position: true },
  });
  if (rows.some((row) => row.taskId === taskId)) return;
  const last = rows.at(-1);
  if (last && rows.length >= clampFrogCount(user.frogCount)) {
    await prisma.frog.update({ where: { id: last.id }, data: { taskId, practice: null } });
    return;
  }
  await prisma.frog.create({
    data: { userId: user.id, date, taskId, position: last ? last.position + 1 : 0 },
  });
}

/**
 * Choose a frog for a day, from the morning pass's short list.
 *
 * Accepts three routes in: an existing task, a captured thought (which becomes
 * a task), or freshly typed text (which also becomes a task). It always ends
 * with a real `Task`, because that's what makes the card clickable straight
 * into a timer — a selection that were just a string would be a dead end.
 *
 * Used by both the morning pass on `/` and step one of `/close`, which is why
 * it takes the date rather than assuming today.
 */
export async function selectOneThing(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = selectOneThingSchema.safeParse(formValues(formData));

  if (!parsed.success) {
    return { status: "error", message: "Pick something, or type it." };
  }

  const { date: dateISO, taskId, captureId, title } = parsed.data;
  const date = parseLocalDate(dateISO);
  if (!date) return { status: "error", message: "That date didn't parse." };

  let resolvedTaskId: string | null = null;

  if (taskId) {
    const owned = await prisma.task.findFirst({
      where: { id: taskId, userId: user.id },
      select: { id: true },
    });
    if (!owned) return { status: "error", message: "That task is gone." };
    resolvedTaskId = owned.id;
  } else if (captureId) {
    resolvedTaskId = await promoteToTask(user.id, captureId);
    if (!resolvedTaskId) {
      return { status: "error", message: "That note is gone." };
    }
  } else if (title) {
    const task = await prisma.task.create({
      data: {
        userId: user.id,
        type: "TODO",
        title: title.slice(0, 200),
        dueDate: date,
        sortOrder: Date.now(),
      },
    });
    resolvedTaskId = task.id;
  }

  if (!resolvedTaskId) {
    return { status: "error", message: "Pick something, or type it." };
  }

  await addTaskFrog(user, date, resolvedTaskId);
  revalidateFocus();

  return { status: "success" };
}

/**
 * A frog, set up in full: steps, an estimate, how the timer should open.
 *
 * A separate route in from `selectOneThing` because it's a different act.
 * That one picks something that already exists; this one is the task form, and
 * it creates and selects in a single submit so you never land on a "now go find
 * it in the list" screen.
 *
 * No deadline field: the day you're planning is the deadline, and it's set
 * here rather than asked for.
 */
export async function createOneThing(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = createOneThingSchema.safeParse(formValues(formData));

  if (!parsed.success) {
    return {
      status: "error",
      message: "Some of that didn't look right.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }

  const input = parsed.data;
  const date = parseLocalDate(input.date);
  if (!date) return { status: "error", message: "That date didn't parse." };

  const projectId = input.projectId
    ? ((
        await prisma.project.findFirst({
          where: { id: input.projectId, userId: user.id },
          select: { id: true },
        })
      )?.id ?? null)
    : null;

  const task = await prisma.task.create({
    data: {
      userId: user.id,
      type: "TODO",
      title: input.title,
      notes: input.notes || null,
      priority: input.priority,
      projectId,
      dueDate: date,
      estimatedSeconds: input.estimateMinutes
        ? input.estimateMinutes * 60
        : null,
      defaultMode: input.defaultMode,
      plannedIntervals: input.plannedIntervals ?? null,
      sortOrder: Date.now(),
      steps: { create: stepCreateRows(user.id, input.steps) },
    },
  });

  await addTaskFrog(user, date, task.id);
  revalidateFocus();
  // The task list and calendar both gained a row.
  revalidatePath("/tasks");
  revalidatePath("/calendar");

  return { status: "success", message: "That's the frog." };
}

async function promoteToTask(
  userId: string,
  captureId: string,
): Promise<string | null> {
  const capture = await prisma.capture.findFirst({
    where: { id: captureId, userId },
  });
  if (!capture) return null;

  if (capture.promotedTaskId) return capture.promotedTaskId;

  const { title, minutes, priority } = parseQuickAdd(capture.body);

  // The task is created through the capture's own relation: one write that
  // makes the task and marks the note promoted together, rather than two.
  const promoted = await prisma.capture.update({
    where: { id: capture.id },
    data: {
      status: "PROMOTED",
      promotedTask: {
        create: {
          userId,
          type: "TODO",
          title: (title || capture.body).slice(0, 200),
          priority,
          estimatedSeconds: minutes ? minutes * 60 : null,
          sortOrder: Date.now(),
        },
      },
    },
    select: { promotedTaskId: true },
  });

  return promoted.promotedTaskId;
}
