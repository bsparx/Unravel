"use client";

import { useState } from "react";
import { CheckCircle2, Moon, Pencil, Pill, Plus, Sun, Sunrise } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { InfoTip } from "@/components/info-tip";
import { TaskCheckbox } from "@/components/task-checkbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FOOD_TIMING_LABELS,
  SLOT_LABELS,
  summarizeDoses,
  type MedicineFoodTimingId,
  type MedicineSlotId,
} from "@/lib/medicines";
import type { MedicineItem, MedicinesView } from "@/lib/medicines-data";
import { cn } from "@/lib/utils";

import { toggleMedicineDose } from "../medicine-actions";
import { MedicineDialog, type MedicineDraft } from "./medicine-dialog";

const SLOT_ICONS: Record<MedicineSlotId, typeof Sunrise> = {
  MORNING: Sunrise,
  AFTERNOON: Sun,
  NIGHT: Moon,
};

function FoodTimingBadge({ timing, muted = false }: { timing: MedicineFoodTimingId; muted?: boolean }) {
  if (timing === "BEFORE_FOOD") {
    return (
      <Badge
        variant="outline"
        className={cn(
          "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
          muted && "opacity-60",
        )}
      >
        {FOOD_TIMING_LABELS[timing]}
      </Badge>
    );
  }
  if (timing === "AFTER_FOOD") {
    return (
      <Badge variant="secondary" className={cn(muted && "opacity-60")}>
        {FOOD_TIMING_LABELS[timing]}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className={cn("text-muted-foreground", muted && "opacity-60")}>
      {FOOD_TIMING_LABELS[timing]}
    </Badge>
  );
}

/**
 * Medicines: daily dose checklist grouped by morning, afternoon and night for
 * every active prescription, plus the full list of active and finished courses.
 */
export function MedicinesPanel({ view }: { view: MedicinesView }) {
  const [draft, setDraft] = useState<MedicineDraft | null>(null);

  const openNew = () =>
    setDraft({
      name: "",
      morningDose: "",
      afternoonDose: "",
      nightDose: "",
      foodTiming: "AFTER_FOOD",
      endDateISO: view.todayISO,
      notes: "",
    });

  const openEdit = (med: MedicineItem) =>
    setDraft({
      id: med.id,
      name: med.name,
      morningDose: med.morningDose ?? "",
      afternoonDose: med.afternoonDose ?? "",
      nightDose: med.nightDose ?? "",
      foodTiming: med.foodTiming,
      endDateISO: med.endDateISO,
      notes: med.notes ?? "",
    });

  const medicineById = new Map<string, MedicineItem>();
  for (const med of view.active) medicineById.set(med.id, med);
  for (const med of view.finished) medicineById.set(med.id, med);

  const allDoneToday = view.totalDoses > 0 && view.remainingDoses === 0;
  const progressPct =
    view.totalDoses > 0 ? Math.round((view.takenDoses / view.totalDoses) * 100) : 0;
  const hasAny = view.active.length > 0 || view.finished.length > 0;
  const nonEmptyGroups = view.groups.filter((group) => group.items.length > 0);

  return (
    <div className="max-w-4xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <h2 className="font-display text-title">Medicines</h2>
          <InfoTip term="medicines" />
        </div>
        <Button type="button" onClick={openNew} className="rounded-full active:scale-[0.98]">
          <Plus className="size-4" aria-hidden />
          Add medicine
        </Button>
      </div>

      {!hasAny ? (
        <EmptyState
          icon={Pill}
          title="No medicines yet"
          description="Add each medicine prescribed to you with its morning, afternoon and night dose, before or after food, and its last day. It will stay here as your daily checklist until the course finishes."
          action={
            <Button type="button" size="sm" onClick={openNew} className="rounded-full">
              <Plus className="size-4" aria-hidden />
              Add a medicine
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          {view.active.length > 0 ? (
            <>
              <section
                aria-label="Today's progress"
                className="border-border bg-card space-y-3 rounded-2xl border p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-muted-foreground text-micro font-medium tracking-wider uppercase">
                      Today · {view.todayLabel}
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-body font-medium">
                      {allDoneToday ? (
                        <>
                          <CheckCircle2
                            className="size-4 shrink-0 text-[var(--grove-dot)]"
                            aria-hidden
                          />
                          {view.totalDoses === 1
                            ? "All done — 1 dose taken today."
                            : `All done — all ${view.totalDoses} doses taken today.`}
                        </>
                      ) : (
                        <>
                          <span className="tabular-nums">
                            {view.takenDoses} of {view.totalDoses} taken
                          </span>
                          <span className="text-muted-foreground">·</span>
                          <span className="text-primary tabular-nums">
                            {view.remainingDoses}{" "}
                            {view.remainingDoses === 1 ? "dose" : "doses"} left
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  <span className="text-muted-foreground text-label tabular-nums">
                    {progressPct}%
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-valuenow={view.takenDoses}
                  aria-valuemin={0}
                  aria-valuemax={view.totalDoses}
                  aria-label="Doses taken today"
                  className="bg-muted h-1.5 w-full overflow-hidden rounded-full"
                >
                  <div
                    className={cn(
                      "h-full rounded-full transition-[width] duration-300",
                      allDoneToday ? "bg-[var(--grove-dot)]" : "bg-primary",
                    )}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </section>

              <section aria-label="Today's checklist" className="space-y-4">
                {nonEmptyGroups.map((group) => {
                  const Icon = SLOT_ICONS[group.slot];
                  const doneCount = group.items.filter((item) => item.taken).length;
                  const slotDone = doneCount === group.items.length;
                  const isCurrent = group.slot === view.currentSlot && !slotDone;

                  return (
                    <div
                      key={group.slot}
                      className={cn(
                        "bg-card overflow-hidden rounded-2xl border transition-colors",
                        isCurrent ? "border-primary/40" : "border-border",
                      )}
                    >
                      <div className="border-border flex items-center justify-between gap-3 border-b px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Icon
                            className={cn(
                              "size-4",
                              isCurrent ? "text-primary" : "text-muted-foreground",
                            )}
                            aria-hidden
                          />
                          <h3 className="text-body font-medium">{SLOT_LABELS[group.slot]}</h3>
                          {isCurrent && (
                            <Badge variant="secondary" className="bg-primary/12 text-primary">
                              Now
                            </Badge>
                          )}
                        </div>
                        <span
                          className={cn(
                            "text-micro tabular-nums",
                            slotDone
                              ? "font-medium text-[var(--grove-dot)]"
                              : "text-muted-foreground",
                          )}
                        >
                          {slotDone ? "Done" : `${doneCount} / ${group.items.length}`}
                        </span>
                      </div>

                      <ul className="divide-border divide-y">
                        {group.items.map((item) => {
                          const med = medicineById.get(item.medicineId);
                          return (
                            <li
                              key={`${item.medicineId}-${group.slot}`}
                              className={cn(
                                "flex items-center gap-3.5 px-4 py-3.5 transition-colors",
                                item.taken && "bg-muted/20",
                              )}
                            >
                              <TaskCheckbox
                                done={item.taken}
                                label={`${item.name} (${SLOT_LABELS[group.slot].toLowerCase()}, ${item.dose})`}
                                onToggle={async (next) => {
                                  const res = await toggleMedicineDose(
                                    item.medicineId,
                                    group.slot,
                                    next,
                                  );
                                  if (res.status === "error") {
                                    toast.error(res.message);
                                  }
                                }}
                              />

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                                  <span
                                    className={cn(
                                      "text-body font-medium",
                                      item.taken && "text-muted-foreground line-through",
                                    )}
                                  >
                                    {item.name}
                                  </span>
                                  <span
                                    className={cn(
                                      "font-mono text-label tabular-nums",
                                      item.taken
                                        ? "text-muted-foreground/80 line-through"
                                        : "text-foreground/85",
                                    )}
                                  >
                                    {item.dose}
                                  </span>
                                  <FoodTimingBadge timing={item.foodTiming} muted={item.taken} />
                                  {item.isLastDay && !item.taken && (
                                    <span className="text-muted-foreground text-micro font-medium">
                                      Last day
                                    </span>
                                  )}
                                </div>
                                {item.notes && (
                                  <p className="text-muted-foreground mt-0.5 truncate text-micro">
                                    {item.notes}
                                  </p>
                                )}
                              </div>

                              {med && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => openEdit(med)}
                                  aria-label={`Edit ${item.name}`}
                                  className="text-muted-foreground hover:text-foreground size-8 shrink-0 rounded-full"
                                >
                                  <Pencil className="size-3.5" aria-hidden />
                                </Button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </section>

              <section aria-label="Active prescriptions" className="space-y-3">
                <h3 className="text-body font-medium">
                  Active prescriptions{" "}
                  <span className="text-muted-foreground font-normal tabular-nums">
                    ({view.active.length})
                  </span>
                </h3>
                <ul className="border-border bg-card divide-border divide-y rounded-2xl border">
                  {view.active.map((med) => (
                    <li key={med.id}>
                      <button
                        type="button"
                        onClick={() => openEdit(med)}
                        className="hover:bg-accent/40 focus-visible:ring-ring flex w-full items-center justify-between gap-4 rounded-2xl px-4 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="text-body truncate font-medium">{med.name}</span>
                            <FoodTimingBadge timing={med.foodTiming} />
                          </span>
                          <span className="text-muted-foreground mt-0.5 block truncate text-micro">
                            {summarizeDoses(med)}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-label tabular-nums">
                            Until {med.endDateLabel}
                          </span>
                          <span className="text-muted-foreground block text-micro">
                            {med.daysLeftLabel}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          ) : (
            <div className="border-border rounded-2xl border border-dashed px-6 py-10 text-center">
              <p className="font-display text-xl">No active medicines right now</p>
              <p className="text-muted-foreground mt-1 text-label">
                Your previous courses have finished. Add a new one whenever you&apos;re prescribed it.
              </p>
              <Button
                type="button"
                size="sm"
                onClick={openNew}
                className="mt-4 rounded-full"
              >
                <Plus className="size-4" aria-hidden />
                Add medicine
              </Button>
            </div>
          )}

          {view.finished.length > 0 && (
            <details className="group border-border rounded-2xl border">
              <summary className="text-muted-foreground hover:text-foreground focus-visible:ring-ring cursor-pointer rounded-2xl px-4 py-3 text-label transition-colors focus-visible:ring-2 focus-visible:outline-none">
                Finished ({view.finished.length})
              </summary>
              <ul className="divide-border border-border divide-y border-t">
                {view.finished.map((med) => (
                  <li key={med.id}>
                    <button
                      type="button"
                      onClick={() => openEdit(med)}
                      className="hover:bg-accent/40 focus-visible:ring-ring flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="text-muted-foreground block truncate text-body font-medium">
                          {med.name}
                        </span>
                        <span className="text-muted-foreground block truncate text-micro">
                          {summarizeDoses(med)} · {FOOD_TIMING_LABELS[med.foodTiming]}
                        </span>
                      </span>
                      <span className="text-muted-foreground shrink-0 text-right text-micro tabular-nums">
                        Ended {med.endDateLabel}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      {draft && (
        <MedicineDialog
          key={draft.id ?? "new"}
          draft={draft}
          onClose={() => setDraft(null)}
        />
      )}
    </div>
  );
}
