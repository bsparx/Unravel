"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  RECIPE_DESCRIPTION_MAX,
  RECIPE_INGREDIENT_MAX,
  RECIPE_MAX_INGREDIENTS,
  RECIPE_METHOD_MAX,
  RECIPE_MINUTES_MAX,
  RECIPE_MINUTES_MIN,
  RECIPE_TITLE_MAX,
  formatMinutes,
} from "@/lib/cooking";
import { idleState } from "@/lib/validation";

import { deleteRecipe, saveRecipe } from "../actions";

export type RecipeDraft = {
  id?: string;
  title: string;
  description: string;
  minutes: number;
  ingredients: string[];
  method: string;
};

type IngredientRow = { key: number; text: string };

let rowSeq = 0;
const nextRowKey = () => {
  rowSeq += 1;
  return rowSeq;
};

function initialRows(ingredients: string[]): IngredientRow[] {
  if (ingredients.length === 0) return [{ key: nextRowKey(), text: "" }];
  return ingredients.map((text) => ({ key: nextRowKey(), text }));
}

/**
 * Add or edit a recipe. Keyed by `draft.id ?? "new"` at the call site so the
 * state initializes cleanly from the draft with no prop-sync effect.
 */
export function RecipeDialog({
  draft,
  onClose,
}: {
  draft: RecipeDraft;
  onClose: () => void;
}) {
  const editing = Boolean(draft.id);
  const router = useRouter();
  const [state, formAction, pending] = useActionState(saveRecipe, idleState);

  const [title, setTitle] = useState(draft.title);
  const [description, setDescription] = useState(draft.description);
  const [minutes, setMinutes] = useState(String(draft.minutes));
  const [method, setMethod] = useState(draft.method);
  const [rows, setRows] = useState<IngredientRow[]>(() => initialRows(draft.ingredients));

  useEffect(() => {
    if (state.status === "success") {
      toast.success(state.message ?? "Saved.");
      onClose();
    } else if (state.status === "error" && !state.fieldErrors) {
      toast.error(state.message);
    }
  }, [state, onClose]);

  const error = (field: string) =>
    state.status === "error" ? state.fieldErrors?.[field] : undefined;

  const numericMinutes = Number(minutes);
  const durationHint =
    Number.isFinite(numericMinutes) && numericMinutes >= RECIPE_MINUTES_MIN
      ? formatMinutes(numericMinutes)
      : null;

  const updateRow = (key: number, text: string) =>
    setRows((previous) =>
      previous.map((row) => (row.key === key ? { ...row, text } : row)),
    );

  const addRow = () =>
    setRows((previous) =>
      previous.length >= RECIPE_MAX_INGREDIENTS
        ? previous
        : [...previous, { key: nextRowKey(), text: "" }],
    );

  const removeRow = (key: number) =>
    setRows((previous) =>
      previous.length === 1
        ? previous.map((row) => (row.key === key ? { ...row, text: "" } : row))
        : previous.filter((row) => row.key !== key),
    );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent sheetOnPhone className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">
            {editing ? `Edit ${draft.title}` : "Add recipe"}
          </DialogTitle>
          <DialogDescription>
            Keep the ingredients and the time together, so cooking starts from one place.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-5">
          {draft.id && <input type="hidden" name="id" value={draft.id} />}
          <input
            type="hidden"
            name="ingredients"
            value={JSON.stringify(rows.map((row) => row.text))}
          />

          <div className="space-y-1.5">
            <Label htmlFor="recipe-title">Recipe name</Label>
            <Input
              id="recipe-title"
              name="title"
              autoComplete="off"
              autoFocus={!editing}
              required
              maxLength={RECIPE_TITLE_MAX}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Chana masala"
            />
            {error("title") && (
              <p role="alert" className="text-destructive text-label">
                {error("title")}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="recipe-minutes">How long it takes</Label>
            <div className="flex items-center gap-2">
              <Input
                id="recipe-minutes"
                name="minutes"
                type="number"
                inputMode="numeric"
                min={RECIPE_MINUTES_MIN}
                max={RECIPE_MINUTES_MAX}
                required
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
                className="w-28 text-center tabular-nums"
                placeholder="30"
              />
              <span className="text-muted-foreground text-label">minutes</span>
              {durationHint && (
                <span className="text-muted-foreground ml-auto text-micro tabular-nums">
                  {durationHint}
                </span>
              )}
            </div>
            {error("minutes") && (
              <p role="alert" className="text-destructive text-label">
                {error("minutes")}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="recipe-description">Short note</Label>
            <Textarea
              id="recipe-description"
              name="description"
              maxLength={RECIPE_DESCRIPTION_MAX}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Optional. What it is, when you make it, who likes it."
              className="min-h-16"
            />
            {error("description") && (
              <p role="alert" className="text-destructive text-label">
                {error("description")}
              </p>
            )}
          </div>

          <fieldset className="space-y-2">
            <div className="flex items-end justify-between gap-3">
              <div>
                <legend className="text-label font-medium">Ingredients</legend>
                <p className="text-muted-foreground text-micro">
                  One per line, with amounts and units as you would write them.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addRow}
                disabled={rows.length >= RECIPE_MAX_INGREDIENTS}
                className="rounded-full active:scale-[0.98]"
              >
                <Plus className="size-3.5" aria-hidden />
                Add
              </Button>
            </div>

            <div className="space-y-2">
              {rows.map((row, index) => (
                <div key={row.key} className="flex items-center gap-2">
                  <Input
                    aria-label={`Ingredient ${index + 1}`}
                    autoComplete="off"
                    maxLength={RECIPE_INGREDIENT_MAX}
                    value={row.text}
                    onChange={(event) => updateRow(row.key, event.target.value)}
                    placeholder={index === 0 ? "e.g. 2 cups chickpeas" : "Another ingredient"}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeRow(row.key)}
                    aria-label={`Remove ingredient ${index + 1}`}
                    className="text-muted-foreground hover:text-destructive shrink-0"
                  >
                    <X className="size-4" aria-hidden />
                  </Button>
                </div>
              ))}
            </div>

            {error("ingredients") && (
              <p role="alert" className="text-destructive text-label">
                {error("ingredients")}
              </p>
            )}
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="recipe-method">Method</Label>
            <Textarea
              id="recipe-method"
              name="method"
              maxLength={RECIPE_METHOD_MAX}
              value={method}
              onChange={(event) => setMethod(event.target.value)}
              placeholder={"Optional. One step per line, e.g.\nSimmer the tomatoes for ten minutes.\nFold in the chickpeas and serve."}
              className="min-h-28"
            />
            <p className="text-muted-foreground text-micro">
              Each line becomes a numbered step on the recipe page.
            </p>
            {error("method") && (
              <p role="alert" className="text-destructive text-label">
                {error("method")}
              </p>
            )}
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            {draft.id ? (
              <ConfirmDialog
                title={`Remove ${draft.title}?`}
                description="This removes the recipe and its ingredients. It can't be undone."
                confirmLabel="Remove recipe"
                onConfirm={async () => {
                  const result = await deleteRecipe(draft.id!);
                  if (result.status === "error") {
                    toast.error(result.message);
                    return;
                  }
                  toast.success(
                    result.status === "success" ? (result.message ?? "Recipe removed.") : "Recipe removed.",
                  );
                  router.push("/skills?tab=cooking");
                  router.refresh();
                  onClose();
                }}
                trigger={(open) => (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={open}
                    className="text-destructive rounded-full"
                  >
                    <Trash2 className="size-4" aria-hidden />
                    Remove
                  </Button>
                )}
              />
            ) : (
              <span />
            )}

            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose} className="rounded-full">
                Cancel
              </Button>
              <Button type="submit" disabled={pending} className="rounded-full">
                {pending ? "Saving..." : editing ? "Save changes" : "Save recipe"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
