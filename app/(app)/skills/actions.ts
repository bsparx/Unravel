"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { addDays, parseLocalDate, toISODate, todayLocal } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { findModule, topicIdsOf, type DevLanguageKey } from "@/lib/dev-roadmaps";
import {
  type ActionState,
  cuid,
  devLogSchema,
  devTopicsSchema,
  fieldErrorsFrom,
  formValues,
  recipeSchema,
} from "@/lib/validation";

const invalid = (error: Parameters<typeof fieldErrorsFrom>[0]): ActionState => {
  const fieldErrors = fieldErrorsFrom(error);
  return {
    status: "error",
    message: Object.values(fieldErrors)[0] ?? "Some of that didn't look right.",
    fieldErrors,
  };
};

const refresh = (language?: string) => {
  revalidatePath("/skills");
  revalidatePath("/stats");
  revalidatePath("/close");
  if (language) revalidatePath(`/skills/development/${language}`);
};

const refreshCooking = (recipeId?: string) => {
  revalidatePath("/skills");
  if (recipeId) revalidatePath(`/skills/cooking/${recipeId}`);
};

/**
 * Make one module's ticks match `wanted`: what the note dialog's checklist
 * showed when it was saved. Ticks in other modules are left alone.
 */
async function syncModuleTopics(userId: string, language: DevLanguageKey, moduleId: string, wanted: readonly string[]) {
  const found = findModule(language, moduleId);
  if (!found) return;
  const inModule = new Set(found.topics.map((topic) => topic.id));
  const keep = wanted.filter((id) => inModule.has(id));
  await prisma.$transaction([
    prisma.devTopicCheck.deleteMany({
      where: { userId, topicId: { in: [...inModule].filter((id) => !keep.includes(id)) } },
    }),
    prisma.devTopicCheck.createMany({
      data: keep.map((topicId) => ({ userId, topicId })),
      skipDuplicates: true,
    }),
  ]);
}

export type SaveDevLogState = ActionState & { id?: string };

/**
 * Write down what you learned, or edit a note. A new note goes on today or
 * yesterday (the day you forgot to write it down); an edited one keeps its day.
 */
export async function saveDevLog(formData: FormData): Promise<SaveDevLogState> {
  const user = await requireUser();
  const parsed = devLogSchema.safeParse(formValues(formData));
  if (!parsed.success) return invalid(parsed.error);

  const { id, language, moduleId, date, body, topics, syncTopics } = parsed.data;
  if (moduleId && !findModule(language, moduleId)) {
    return { status: "error", message: "That module isn't on this roadmap.", fieldErrors: { moduleId: "Pick a module." } };
  }

  let saved: string;
  if (id) {
    const { count } = await prisma.devLog.updateMany({
      where: { id, userId: user.id },
      data: { language, moduleId: moduleId ?? null, body },
    });
    if (count === 0) return { status: "error", message: "That note no longer exists." };
    saved = id;
  } else {
    const today = todayLocal(user.timezone);
    const allowed = [toISODate(today), toISODate(addDays(today, -1))];
    const day = parseLocalDate(date);
    if (!day || !allowed.includes(date)) {
      const message = "A note goes on today or yesterday.";
      return { status: "error", message, fieldErrors: { date: message } };
    }
    const created = await prisma.devLog.create({
      data: { userId: user.id, date: day, language, moduleId: moduleId ?? null, body },
      select: { id: true },
    });
    saved = created.id;
  }

  if (moduleId && syncTopics === "true") {
    await syncModuleTopics(user.id, language, moduleId, topics ?? []);
  }

  refresh(language);
  return { status: "success", id: saved };
}

/**
 * Add or edit a recipe and replace its ordered ingredient lines. An edit
 * drops the old lines and writes the new list, in one transaction, so a
 * reorder never leaves stale rows behind.
 */
export async function saveRecipe(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = recipeSchema.safeParse(formValues(formData));
  if (!parsed.success) return invalid(parsed.error);

  const { id, title, description, minutes, ingredients, method } = parsed.data;
  const fields = {
    title,
    description: description ?? null,
    minutes,
    method: method ?? null,
  };

  let saved: string;
  if (id) {
    const existing = await prisma.recipe.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });
    if (!existing) return { status: "error", message: "That recipe no longer exists." };
    await prisma.$transaction([
      prisma.recipe.update({ where: { id }, data: fields }),
      prisma.recipeIngredient.deleteMany({ where: { recipeId: id } }),
      prisma.recipeIngredient.createMany({
        data: ingredients.map((label, position) => ({ recipeId: id, label, position })),
      }),
    ]);
    saved = id;
  } else {
    const created = await prisma.recipe.create({
      data: {
        userId: user.id,
        ...fields,
        ingredients: {
          create: ingredients.map((label, position) => ({ label, position })),
        },
      },
      select: { id: true },
    });
    saved = created.id;
  }

  refreshCooking(saved);
  return { status: "success", message: id ? "Recipe updated." : "Recipe saved." };
}

export async function deleteRecipe(id: string): Promise<ActionState> {
  const user = await requireUser();
  const parsed = cuid.safeParse(id);
  if (!parsed.success) return { status: "error", message: "That recipe no longer exists." };
  const { count } = await prisma.recipe.deleteMany({
    where: { id: parsed.data, userId: user.id },
  });
  if (count === 0) return { status: "error", message: "That recipe no longer exists." };
  refreshCooking(parsed.data);
  return { status: "success", message: "Recipe removed." };
}

export async function deleteDevLog(id: string): Promise<ActionState> {
  const user = await requireUser();
  const parsed = cuid.safeParse(id);
  if (!parsed.success) return { status: "error", message: "That note no longer exists." };
  const note = await prisma.devLog.findFirst({ where: { id: parsed.data, userId: user.id }, select: { language: true } });
  if (!note) return { status: "error", message: "That note no longer exists." };
  await prisma.devLog.delete({ where: { id: parsed.data } });
  refresh(note.language);
  return { status: "success" };
}

/** Cross topics off a roadmap, or put them back. Every id must be on that language's roadmap. */
export async function setDevTopics(formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = devTopicsSchema.safeParse(formValues(formData));
  if (!parsed.success) return invalid(parsed.error);

  const { language, topics, checked } = parsed.data;
  const known = new Set(topicIdsOf(language));
  if (topics.some((id) => !known.has(id))) {
    return { status: "error", message: "Some of those topics aren't on this roadmap." };
  }

  if (checked === "true") {
    await prisma.devTopicCheck.createMany({
      data: topics.map((topicId) => ({ userId: user.id, topicId })),
      skipDuplicates: true,
    });
  } else {
    await prisma.devTopicCheck.deleteMany({ where: { userId: user.id, topicId: { in: topics } } });
  }

  refresh(language);
  return { status: "success" };
}
