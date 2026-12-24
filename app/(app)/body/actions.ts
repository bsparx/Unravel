"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { todayLocal } from "@/lib/dates";
import { prisma } from "@/lib/db";
import {
  type ActionState,
  exerciseCheckoffSchema,
  fieldErrorsFrom,
  formValues,
  routineDaysSchema,
  routineIdSchema,
  routineSlotSchema,
  swapRoutineExerciseSchema,
} from "@/lib/validation";
import { autoDayTypes, generateRoutine } from "@/lib/exercise-routine";

function revalidateExercises() {
  revalidatePath("/body");
  revalidatePath("/stats");
  revalidatePath("/close");
}

/** What the generator reads from each catalog exercise. */
const POOL_FIELDS = {
  id: true,
  equipment: true,
  goal: true,
  type: true,
  difficulty: true,
  bodyParts: true,
} as const;

/** Name the exact days, then generate and persist the routine. */
export async function createRoutine(
  previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = routineDaysSchema.safeParse(formValues(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Some of that didn't look right.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }

  const { daysPerWeek, days, counts, equipment, difficulty, dayTypes, focusParts } =
    parsed.data;
  if (days.length !== daysPerWeek) {
    return {
      status: "error",
      message: `Pick exactly ${daysPerWeek} days.`,
      fieldErrors: { days: `Pick exactly ${daysPerWeek} days.` },
    };
  }

  const exercises = await prisma.exercise.findMany({
    where: { active: true },
    select: POOL_FIELDS,
    orderBy: { sortOrder: "asc" },
  });

  const slots = generateRoutine({
    days,
    counts,
    dayTypes,
    exercises,
    equipment: equipment === "MIX" ? null : equipment,
    difficulty,
    focus: focusParts,
  });

  // The builder only offers parts the chosen equipment reaches, so this is a
  // crafted request or a catalog that changed under an open dialog.
  if (slots.length === 0) {
    return {
      status: "error",
      message: "Nothing in that catalog works those body parts — pick others.",
      fieldErrors: { focusParts: "Nothing in that catalog works those body parts." },
    };
  }

  await prisma.exerciseRoutine.create({
    data: {
      userId: user.id,
      name: "Weekly routine",
      equipment,
      difficulty,
      focusParts,
      daysOfWeek: days,
      dayTypes: dayTypes ?? autoDayTypes(days),
      exercises: {
        create: slots.map((slot) => ({
          exerciseId: slot.exerciseId,
          dayOfWeek: slot.dayOfWeek,
          position: slot.position,
        })),
      },
    },
  });

  revalidateExercises();
  return { status: "success", message: "Routine built." };
}

/** Swap one slot for a different exercise, pinning it against regeneration. */
export async function swapRoutineExercise(
  previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = swapRoutineExerciseSchema.safeParse(formValues(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Some of that didn't look right.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }

  const { routineId, dayOfWeek, position, exerciseId } = parsed.data;

  // Three independent checks, one round trip. The duplicate check reads only
  // a yes/no, and counts only once the routine is known to be yours.
  const [routine, target, duplicate] = await Promise.all([
    prisma.exerciseRoutine.findFirst({
      where: { id: routineId, userId: user.id },
      select: { id: true },
    }),
    // The target exercise exists and is live.
    prisma.exercise.findFirst({
      where: { id: exerciseId, active: true },
      select: { id: true },
    }),
    // One day never carries the same exercise twice.
    prisma.routineExercise.findFirst({
      where: {
        routineId,
        dayOfWeek,
        exerciseId,
        NOT: { position },
      },
      select: { id: true },
    }),
  ]);
  if (!routine) {
    return { status: "error", message: "That routine is gone." };
  }
  if (!target) {
    return { status: "error", message: "That exercise is gone." };
  }
  if (duplicate) {
    return {
      status: "error",
      message: "That exercise is already on this day.",
    };
  }

  await prisma.routineExercise.updateMany({
    where: { routineId, dayOfWeek, position },
    data: { exerciseId, swapped: true },
  });

  revalidateExercises();
  return { status: "success", message: "Swapped." };
}

/** Reshuffle every slot the person hasn't pinned. */
export async function regenerateRoutine(
  previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = routineIdSchema.safeParse(formValues(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Some of that didn't look right.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }

  // The routine and the catalog are independent reads: one round trip.
  const [routine, exercises] = await Promise.all([
    prisma.exerciseRoutine.findFirst({
      where: { id: parsed.data.routineId, userId: user.id },
      include: { exercises: true },
    }),
    prisma.exercise.findMany({
      where: { active: true },
      select: POOL_FIELDS,
      orderBy: { sortOrder: "asc" },
    }),
  ]);
  if (!routine) {
    return { status: "error", message: "That routine is gone." };
  }

  // A fresh seed every click: the generator is deterministic per variant, so
  // a random variant is what makes "Regenerate" actually reshuffle. (The
  // previous seed came from the routine's `updatedAt`, which never moves —
  // regeneration only writes slot rows — so every click returned the
  // identical routine.)
  const variant = Math.floor(Math.random() * 1_000_000);

  const pinned = routine.exercises
    .filter((slot) => slot.swapped)
    .map((slot) => ({
      dayOfWeek: slot.dayOfWeek,
      position: slot.position,
      exerciseId: slot.exerciseId,
    }));

  // The week's shape is part of the plan: regeneration reshuffles exercises
  // but keeps each day's count exactly as it was built.
  const slotsByDay = new Map<number, number>();
  for (const slot of routine.exercises) {
    slotsByDay.set(slot.dayOfWeek, (slotsByDay.get(slot.dayOfWeek) ?? 0) + 1);
  }
  const counts = routine.daysOfWeek.map((day) => slotsByDay.get(day) ?? 3);

  const slots = generateRoutine({
    days: routine.daysOfWeek,
    counts,
    dayTypes: routine.dayTypes,
    exercises,
    equipment: routine.equipment === "MIX" ? null : routine.equipment,
    // The intensity the week was built at is part of the plan: regeneration
    // keeps drawing at the same level the person chose.
    difficulty: routine.difficulty,
    // And so is the focus: a chest-and-glutes week regenerates as one.
    focus: routine.focusParts,
    variant,
    pinned,
    // Push what's on screen down the ranking, so consecutive clicks walk the
    // catalog instead of circling the same handful of exercises.
    avoid: routine.exercises.map((slot) => slot.exerciseId),
  });

  // Only the unpinned slots move; the person's picks stay put.
  const pinnedKeys = new Set(
    pinned.map((p) => `${p.dayOfWeek}:${p.position}`),
  );
  const before = new Map(
    routine.exercises.map((slot) => [
      `${slot.dayOfWeek}:${slot.position}`,
      slot.exerciseId,
    ]),
  );
  // Only slots whose exercise actually changed are written: each write inside
  // the transaction is its own round trip, and rewriting a slot with the
  // exercise it already holds is a trip for nothing.
  const changed = slots.filter((slot) => {
    const key = `${slot.dayOfWeek}:${slot.position}`;
    return !pinnedKeys.has(key) && before.get(key) !== slot.exerciseId;
  });
  // A day the generator couldn't fill to its old count — the catalog shrank,
  // and one day never carries the same exercise twice — loses the slots it
  // has nothing distinct for, rather than keeping a stale pick that might
  // now duplicate one of the new ones.
  const generatedKeys = new Set(
    slots.map((slot) => `${slot.dayOfWeek}:${slot.position}`),
  );
  const dropped = routine.exercises.filter((slot) => {
    const key = `${slot.dayOfWeek}:${slot.position}`;
    return !pinnedKeys.has(key) && !generatedKeys.has(key);
  });
  const moved = changed.length;

  if (changed.length > 0 || dropped.length > 0) {
    await prisma.$transaction(async (tx) => {
      if (dropped.length > 0) {
        await tx.routineExercise.deleteMany({
          where: { id: { in: dropped.map((slot) => slot.id) } },
        });
      }
      for (const slot of changed) {
        const where = {
          routineId: routine.id,
          dayOfWeek: slot.dayOfWeek,
          position: slot.position,
        };
        // A position can be new when a pinned slot sits past an earlier
        // dropped one; the unique key makes this an insert-or-update.
        await tx.routineExercise.upsert({
          where: { routineId_dayOfWeek_position: where },
          create: { ...where, exerciseId: slot.exerciseId },
          update: { exerciseId: slot.exerciseId },
        });
      }
    });
  }

  revalidateExercises();
  return {
    status: "success",
    message:
      moved === 0
        ? "Every slot is pinned — nothing left to reshuffle."
        : `${moved} ${moved === 1 ? "exercise" : "exercises"} swapped out.`,
  };
}

/** Release a swapped slot so regeneration can move it again. */
export async function unpinRoutineExercise(
  previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = routineSlotSchema.safeParse(formValues(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Some of that didn't look right.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }

  const { routineId, dayOfWeek, position } = parsed.data;

  // Scoped through the routine's owner, so the write is its own check.
  const { count } = await prisma.routineExercise.updateMany({
    where: { routineId, dayOfWeek, position, routine: { userId: user.id } },
    data: { swapped: false },
  });
  if (count === 0) {
    return { status: "error", message: "That routine is gone." };
  }

  revalidateExercises();
  return { status: "success", message: "Unpinned — it can move again." };
}

/** Replace the whole routine with a fresh builder run. */
export async function deleteRoutine(
  previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = routineIdSchema.safeParse(formValues(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Some of that didn't look right.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }

  await prisma.exerciseRoutine.deleteMany({
    where: { id: parsed.data.routineId, userId: user.id },
  });

  revalidateExercises();
  return { status: "success", message: "Routine removed." };
}

/**
 * Toggle today's check-off for one exercise. Checking off at least one
 * exercise from your selected list marks today as done for the Exercises scene.
 * The day is always resolved server-side in the user's own timezone.
 */
export async function toggleExerciseCheckoff(
  exerciseId: string,
): Promise<ActionState & { checked?: boolean }> {
  const user = await requireUser();
  const parsed = exerciseCheckoffSchema.safeParse({ exerciseId });
  if (!parsed.success) {
    return { status: "error", message: "That exercise no longer exists." };
  }

  const exercise = await prisma.exercise.findFirst({
    where: { id: parsed.data.exerciseId, active: true },
    select: { id: true },
  });
  if (!exercise) {
    return { status: "error", message: "That exercise no longer exists." };
  }

  const date = todayLocal(user.timezone);
  const key = { userId: user.id, exerciseId: exercise.id, date };

  const existing = await prisma.exerciseCheckoff.findUnique({
    where: { userId_exerciseId_date: key },
    select: { id: true },
  });

  let checked: boolean;
  if (existing) {
    await prisma.exerciseCheckoff.delete({ where: { id: existing.id } });
    checked = false;
  } else {
    await prisma.exerciseCheckoff.create({ data: key });
    checked = true;
  }

  revalidateExercises();
  return { status: "success", checked };
}
