"use client";

import { useActionState, useEffect, useState } from "react";
import { Moon, Sun, Sunrise, Trash2 } from "lucide-react";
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
import {
  FOOD_TIMING_LABELS,
  MEDICINE_DOSE_MAX,
  MEDICINE_FOOD_TIMINGS,
  MEDICINE_NAME_MAX,
  MEDICINE_NOTES_MAX,
  type MedicineFoodTimingId,
} from "@/lib/medicines";
import { cn } from "@/lib/utils";
import { idleState } from "@/lib/validation";

import { createMedicine, deleteMedicine, updateMedicine } from "../medicine-actions";

export type MedicineDraft = {
  id?: string;
  name: string;
  morningDose: string;
  afternoonDose: string;
  nightDose: string;
  foodTiming: MedicineFoodTimingId;
  /** YYYY-MM-DD, inclusive last day. */
  endDateISO: string;
  notes: string;
};

function choiceClass(active: boolean) {
  return cn(
    "focus-visible:ring-ring rounded-md border px-2 py-1.5 text-label transition-colors focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98]",
    active
      ? "border-primary bg-accent text-foreground font-medium"
      : "border-border text-muted-foreground hover:border-primary/40",
  );
}

/**
 * Add or edit a prescribed medicine. Keyed by `draft.id ?? "new"` at the call
 * site so state initializes cleanly from the draft with no prop-sync effect.
 */
export function MedicineDialog({
  draft,
  onClose,
}: {
  draft: MedicineDraft;
  onClose: () => void;
}) {
  const editing = Boolean(draft.id);
  const [state, formAction, pending] = useActionState(
    editing ? updateMedicine : createMedicine,
    idleState,
  );

  const [name, setName] = useState(draft.name);
  const [morningDose, setMorningDose] = useState(draft.morningDose);
  const [afternoonDose, setAfternoonDose] = useState(draft.afternoonDose);
  const [nightDose, setNightDose] = useState(draft.nightDose);
  const [foodTiming, setFoodTiming] = useState<MedicineFoodTimingId>(draft.foodTiming);
  const [endDate, setEndDate] = useState(draft.endDateISO);
  const [notes, setNotes] = useState(draft.notes);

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

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">
            {editing ? `Edit ${draft.name}` : "Add medicine"}
          </DialogTitle>
          <DialogDescription>
            Record each dose you take and the final day of the prescription.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-4">
          {draft.id && <input type="hidden" name="id" value={draft.id} />}
          <input type="hidden" name="foodTiming" value={foodTiming} />

          <div className="space-y-1.5">
            <Label htmlFor="medicine-name">Medicine name</Label>
            <Input
              id="medicine-name"
              name="name"
              autoComplete="off"
              autoFocus={!editing}
              required
              maxLength={MEDICINE_NAME_MAX}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Amoxicillin, Panadol, Cough syrup"
            />
            {error("name") && (
              <p role="alert" className="text-destructive text-label">
                {error("name")}
              </p>
            )}
          </div>

          <fieldset className="space-y-2.5">
            <div>
              <legend className="text-label font-medium">Doses</legend>
              <p className="text-muted-foreground text-micro">
                Leave blank for times you skip. Write tablets, teaspoons, ml, etc.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="space-y-1">
                <Label
                  htmlFor="medicine-morning"
                  className="text-muted-foreground flex items-center gap-1.5 text-micro font-medium"
                >
                  <Sunrise className="size-3.5" aria-hidden />
                  Morning
                </Label>
                <Input
                  id="medicine-morning"
                  name="morningDose"
                  autoComplete="off"
                  maxLength={MEDICINE_DOSE_MAX}
                  value={morningDose}
                  onChange={(event) => setMorningDose(event.target.value)}
                  placeholder="1 tablet"
                />
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="medicine-afternoon"
                  className="text-muted-foreground flex items-center gap-1.5 text-micro font-medium"
                >
                  <Sun className="size-3.5" aria-hidden />
                  Afternoon
                </Label>
                <Input
                  id="medicine-afternoon"
                  name="afternoonDose"
                  autoComplete="off"
                  maxLength={MEDICINE_DOSE_MAX}
                  value={afternoonDose}
                  onChange={(event) => setAfternoonDose(event.target.value)}
                  placeholder="1 tsp"
                />
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="medicine-night"
                  className="text-muted-foreground flex items-center gap-1.5 text-micro font-medium"
                >
                  <Moon className="size-3.5" aria-hidden />
                  Night
                </Label>
                <Input
                  id="medicine-night"
                  name="nightDose"
                  autoComplete="off"
                  maxLength={MEDICINE_DOSE_MAX}
                  value={nightDose}
                  onChange={(event) => setNightDose(event.target.value)}
                  placeholder="1 tablet"
                />
              </div>
            </div>

            {(error("doses") || error("morningDose") || error("afternoonDose") || error("nightDose")) && (
              <p role="alert" className="text-destructive text-label">
                {error("doses") ?? error("morningDose") ?? error("afternoonDose") ?? error("nightDose")}
              </p>
            )}
          </fieldset>

          <fieldset className="space-y-1.5">
            <legend className="mb-1.5 text-label font-medium">When to take it</legend>
            <div className="grid grid-cols-3 gap-1.5">
              {MEDICINE_FOOD_TIMINGS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setFoodTiming(option)}
                  aria-pressed={foodTiming === option}
                  className={choiceClass(foodTiming === option)}
                >
                  {FOOD_TIMING_LABELS[option]}
                </button>
              ))}
            </div>
            {error("foodTiming") && (
              <p role="alert" className="text-destructive text-label">
                {error("foodTiming")}
              </p>
            )}
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="medicine-end-date">Take until</Label>
            <Input
              id="medicine-end-date"
              name="endDate"
              type="date"
              required
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
            <p className="text-muted-foreground text-micro">
              Included — it moves to Finished the day after this date.
            </p>
            {error("endDate") && (
              <p role="alert" className="text-destructive text-label">
                {error("endDate")}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="medicine-notes">Note</Label>
            <Input
              id="medicine-notes"
              name="notes"
              autoComplete="off"
              maxLength={MEDICINE_NOTES_MAX}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Optional. e.g. With plenty of water"
            />
            {error("notes") && (
              <p role="alert" className="text-destructive text-label">
                {error("notes")}
              </p>
            )}
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            {draft.id ? (
              <ConfirmDialog
                title={`Remove ${draft.name}?`}
                description="This removes the medicine and its logged doses from your history."
                confirmLabel="Remove it"
                onConfirm={async () => {
                  const res = await deleteMedicine(draft.id!);
                  if (res.status === "error") {
                    toast.error(res.message);
                    return;
                  }
                  toast.success(
                    res.status === "success" ? (res.message ?? "Removed.") : "Removed.",
                  );
                  onClose();
                }}
                trigger={(open) => (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={open}
                    className="text-destructive"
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
              <Button type="button" variant="ghost" onClick={onClose}>
                Close
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : editing ? "Save" : "Add"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
