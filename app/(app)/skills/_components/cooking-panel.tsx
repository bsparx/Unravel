"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ChefHat,
  ChevronRight,
  Clock,
  Plus,
  Search,
  UtensilsCrossed,
} from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { InfoTip } from "@/components/info-tip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { recipeMatchesQuery } from "@/lib/cooking";
import type { CookingView, RecipeSummary } from "@/lib/cooking-data";

import { RecipeDialog, type RecipeDraft } from "./recipe-dialog";

const EMPTY_DRAFT: RecipeDraft = {
  title: "",
  description: "",
  minutes: 30,
  ingredients: [],
  method: "",
};

/**
 * Cooking: a recipe book on Skills. The dashboard keeps every recipe as a card
 * with its time and ingredient count, searchable by name or ingredient; each
 * recipe opens on its own page with the full ingredient list and method.
 */
export function CookingPanel({ view }: { view: CookingView }) {
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<RecipeDraft | null>(null);
  const visible = useMemo(
    () => view.recipes.filter((recipe) => recipeMatchesQuery(recipe, query)),
    [view.recipes, query],
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display flex items-center gap-1 text-heading leading-tight">
            Recipes
            <InfoTip term="cooking" />
          </h2>
          <p className="text-muted-foreground max-w-prose text-label">
            Your own recipes, with their ingredients and how long each one takes.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setDraft(EMPTY_DRAFT)}
          className="rounded-full active:scale-[0.98]"
        >
          <Plus className="size-4" aria-hidden />
          Add recipe
        </Button>
      </div>

      {view.recipes.length === 0 ? (
        <EmptyState
          icon={ChefHat}
          title="No recipes yet"
          description="Keep the dishes you cook here with their ingredients and time, so you never have to remember a recipe from scratch."
          action={
            <Button
              type="button"
              size="sm"
              onClick={() => setDraft(EMPTY_DRAFT)}
              className="rounded-full"
            >
              <Plus className="size-4" aria-hidden />
              Add your first recipe
            </Button>
          }
        />
      ) : (
        <>
          <div className="relative max-w-md">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden
            />
            <Input
              type="search"
              aria-label="Search recipes"
              placeholder="Search recipes or ingredients"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="pl-9"
            />
          </div>

          {visible.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((recipe) => (
                <li key={recipe.id}>
                  <RecipeCard recipe={recipe} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="border-border rounded-2xl border border-dashed px-6 py-10 text-center">
              <p className="font-display text-xl">No recipes match &ldquo;{query.trim()}&rdquo;</p>
              <p className="text-muted-foreground mt-1 text-label">
                Search looks at recipe names, notes and ingredients.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setQuery("")}
                className="mt-4 rounded-full"
              >
                Clear search
              </Button>
            </div>
          )}
        </>
      )}

      {draft && (
        <RecipeDialog
          key={draft.id ?? "new"}
          draft={draft}
          onClose={() => setDraft(null)}
        />
      )}
    </div>
  );
}

function RecipeCard({ recipe }: { recipe: RecipeSummary }) {
  const initial = recipe.title.trim().charAt(0).toUpperCase() || "R";
  const ingredientCount = recipe.ingredients.length;

  return (
    <Link
      href={`/skills/cooking/${recipe.id}`}
      className="group bg-card border-border hover:border-foreground/20 focus-visible:ring-ring flex h-full flex-col rounded-2xl border p-5 transition-[border-color,box-shadow] hover:shadow-sm focus-visible:ring-2 focus-visible:outline-none"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="bg-accent text-accent-foreground font-display grid size-11 shrink-0 place-items-center rounded-xl text-title leading-none"
        >
          {initial}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display line-clamp-2 text-title leading-snug">
            {recipe.title}
          </h3>
          {recipe.description && (
            <p className="text-muted-foreground mt-1 line-clamp-2 text-micro">
              {recipe.description}
            </p>
          )}
        </div>
        <ChevronRight
          className="text-muted-foreground mt-1 size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </div>

      <div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-micro">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Clock className="size-3.5" aria-hidden />
          {recipe.minutesLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <UtensilsCrossed className="size-3.5" aria-hidden />
          {ingredientCount === 1 ? "1 ingredient" : `${ingredientCount} ingredients`}
        </span>
      </div>
    </Link>
  );
}
