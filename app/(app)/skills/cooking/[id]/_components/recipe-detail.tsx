"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, Pencil, UtensilsCrossed, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { methodSteps } from "@/lib/cooking";
import type { RecipeDetailView } from "@/lib/cooking-data";

import { RecipeDialog } from "../../../_components/recipe-dialog";

/**
 * One recipe in full: everything needed to cook it at a glance. Ingredients
 * and method sit side by side on desktop and stack on phones; editing happens
 * in the same dialog the dashboard uses.
 */
export function RecipeDetail({ recipe }: { recipe: RecipeDetailView }) {
  const [editing, setEditing] = useState(false);
  const steps = methodSteps(recipe.method);
  const ingredientCount = recipe.ingredients.length;

  return (
    <article className="space-y-8">
      <div>
        <Link
          href="/skills?tab=cooking"
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex min-h-11 items-center gap-1.5 rounded-full pr-3 text-label font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden />
          All recipes
        </Link>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-prose min-w-0 space-y-2">
          <h1 className="text-display">{recipe.title}</h1>
          {recipe.description && (
            <p className="text-muted-foreground text-body">{recipe.description}</p>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setEditing(true)}
          className="rounded-full active:scale-[0.98]"
        >
          <Pencil className="size-4" aria-hidden />
          Edit recipe
        </Button>
      </header>

      <div className="flex flex-wrap gap-2" aria-label="Recipe at a glance">
        <MetaChip icon={Clock} label={recipe.minutesLabel} />
        <MetaChip
          icon={UtensilsCrossed}
          label={ingredientCount === 1 ? "1 ingredient" : `${ingredientCount} ingredients`}
        />
      </div>

      <div
        className={
          steps.length > 0
            ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"
            : "max-w-xl"
        }
      >
        <section
          aria-labelledby="recipe-ingredients"
          className="bg-card border-border self-start rounded-2xl border p-5 sm:p-6"
        >
          <h2 id="recipe-ingredients" className="font-display text-heading leading-tight">
            Ingredients
          </h2>
          <ul className="divide-border mt-2 divide-y">
            {recipe.ingredients.map((ingredient) => (
              <li
                key={ingredient.id}
                className="flex items-start gap-3 py-3 text-body leading-relaxed last:pb-0"
              >
                <span
                  aria-hidden
                  className="bg-accent-foreground/60 mt-2.5 size-1.5 shrink-0 rounded-full"
                />
                <span>{ingredient.label}</span>
              </li>
            ))}
          </ul>
        </section>

        {steps.length > 0 && (
          <section
            aria-labelledby="recipe-method"
            className="bg-card border-border rounded-2xl border p-5 sm:p-6"
          >
            <h2 id="recipe-method" className="font-display text-heading leading-tight">
              Method
            </h2>
            <ol className="mt-4 space-y-5">
              {steps.map((step, index) => (
                <li key={index} className="flex gap-3.5">
                  <span
                    className="text-accent-foreground font-display shrink-0 text-title leading-relaxed tabular-nums"
                    aria-hidden
                  >
                    {index + 1}
                  </span>
                  <p className="text-body leading-relaxed">{step}</p>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      {editing && (
        <RecipeDialog
          key={recipe.id}
          draft={{
            id: recipe.id,
            title: recipe.title,
            description: recipe.description ?? "",
            minutes: recipe.minutes,
            ingredients: recipe.ingredients.map((item) => item.label),
            method: recipe.method ?? "",
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </article>
  );
}

function MetaChip({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <span className="border-border bg-card text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-label tabular-nums">
      <Icon className="size-3.5" aria-hidden />
      {label}
    </span>
  );
}
