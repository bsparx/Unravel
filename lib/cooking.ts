/**
 * Cooking: the recipe book on Skills. Pure rules and formatting, no Prisma
 * and no React, so the editor, cards, detail page and validation all read the
 * same limits and produce the same strings.
 */

export const RECIPE_TITLE_MAX = 120;
export const RECIPE_DESCRIPTION_MAX = 400;
export const RECIPE_METHOD_MAX = 5000;
export const RECIPE_MINUTES_MIN = 1;
export const RECIPE_MINUTES_MAX = 10_080;
export const RECIPE_INGREDIENT_MAX = 200;
export const RECIPE_MAX_INGREDIENTS = 60;

/** "25 min", "1 hr", "1 hr 15 min". */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (rest === 0) return hours === 1 ? "1 hr" : `${hours} hr`;
  return `${hours} hr ${rest} min`;
}

/** A method written one step per line, trimmed and without blank lines. */
export function methodSteps(method: string | null | undefined): string[] {
  if (!method) return [];
  return method
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Whether a recipe matches a search query: every word has to appear in the
 * title, the description or an ingredient. Empty query matches everything.
 */
export function recipeMatchesQuery(
  recipe: { title: string; description?: string | null; ingredients: readonly string[] },
  query: string,
): boolean {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = [recipe.title, recipe.description ?? "", ...recipe.ingredients]
    .join("\n")
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
}
