import type { User } from "@/lib/generated/prisma/client";
import { formatMinutes } from "@/lib/cooking";
import { prisma } from "@/lib/db";

export type RecipeSummary = {
  id: string;
  title: string;
  description: string | null;
  minutes: number;
  minutesLabel: string;
  /** Ingredient lines, kept for search and the card's count. */
  ingredients: string[];
};

export type RecipeDetailView = {
  id: string;
  title: string;
  description: string | null;
  minutes: number;
  minutesLabel: string;
  ingredients: { id: string; label: string }[];
  method: string | null;
};

export type CookingView = {
  recipes: RecipeSummary[];
};

/** Every recipe, alphabetically, with its ingredients for search. */
export async function getCooking(user: Pick<User, "id">): Promise<CookingView> {
  const rows = await prisma.recipe.findMany({
    where: { userId: user.id },
    orderBy: [{ title: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      description: true,
      minutes: true,
      ingredients: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { label: true },
      },
    },
  });

  return {
    recipes: rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      minutes: row.minutes,
      minutesLabel: formatMinutes(row.minutes),
      ingredients: row.ingredients.map((ingredient) => ingredient.label),
    })),
  };
}

/** One recipe in full, or null when it isn't this user's. */
export async function getRecipe(
  user: Pick<User, "id">,
  id: string,
): Promise<RecipeDetailView | null> {
  const row = await prisma.recipe.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      title: true,
      description: true,
      minutes: true,
      method: true,
      ingredients: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true, label: true },
      },
    },
  });
  if (!row) return null;

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    minutes: row.minutes,
    minutesLabel: formatMinutes(row.minutes),
    ingredients: row.ingredients,
    method: row.method,
  };
}
