"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Dumbbell,
  Feather,
  Flame,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { WEEKDAYS } from "@/lib/dates";
import {
  bodyPartLabel,
  focusPhrase,
  ROUTINE_DAY_TYPE_LABELS,
} from "@/lib/exercise-labels";
import {
  autoDayTypes,
  FOCUS_BODY_PARTS,
  focusHits,
  generateRoutine,
  reachablePool,
  ROUTINE_DAY_TYPES,
  type ExerciseType,
  type RoutineDayType,
  type RoutineDifficulty,
} from "@/lib/exercise-routine";
import {
  idleState,
  MAX_EXERCISES_PER_DAY,
  ROUTINE_DAY_OPTIONS,
} from "@/lib/validation";
import { cn } from "@/lib/utils";

import { createRoutine } from "../actions";
import { BodyMap } from "./body-map";
import type { ExerciseDetail } from "./exercise-detail-dialog";

export type BuildCatalogExercise = ExerciseDetail;

/** A day's exercise count, held inside what the week can actually fill. */
function clampCount(value: number | undefined, max: number): number {
  return Math.max(1, Math.min(value ?? 3, max));
}

/** The kind of work a day type asks for, as a noun for the hint line. */
const KIND_NOUN: Record<ExerciseType, string> = {
  STRENGTH: "strength move",
  MOBILITY: "stretch",
  FLOW: "flow",
};

/**
 * The builder, in four steps: the shape of the week (how many days and
 * which ones — all seven auto-selected when "7 days" is chosen), the body
 * parts it should work, how many exercises each day carries, then the
 * generated week to review and save. Saved as-is, because the server
 * generates identically from the same catalog order.
 */
export function BuildRoutineDialog({
  catalog,
  onClose,
}: {
  catalog: BuildCatalogExercise[];
  onClose: () => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [daysPerWeek, setDaysPerWeek] = useState<number>(3);
  const [days, setDays] = useState<number[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [dayTypes, setDayTypes] = useState<Record<number, RoutineDayType>>({});
  const [equipment, setEquipment] = useState<"YOGA" | "DUMBBELL" | "MIX">(
    "MIX",
  );
  const [difficulty, setDifficulty] = useState<RoutineDifficulty>("EASY");
  const [focus, setFocus] = useState<string[]>([]);

  const [state, formAction, pending] = useActionState(createRoutine, idleState);

  useEffect(() => {
    if (state.status === "success") {
      toast.success(state.message ?? "Routine built.");
      onClose();
    } else if (state.status === "error") {
      toast.error(state.message);
    }
  }, [state, onClose]);

  const nameById = useMemo(
    () => new Map(catalog.map((exercise) => [exercise.id, exercise.name])),
    [catalog],
  );

  const sortedDays = useMemo(() => [...days].sort((a, b) => a - b), [days]);
  const equipmentFilter = equipment === "MIX" ? null : equipment;

  /** How many exercises on the chosen side work each part — the map's numbers. */
  const partCounts = useMemo(() => {
    const tally: Record<string, number> = {};
    for (const exercise of reachablePool(catalog, equipmentFilter)) {
      for (const part of new Set(exercise.bodyParts)) {
        tally[part] = (tally[part] ?? 0) + 1;
      }
    }
    return tally;
  }, [catalog, equipmentFilter]);

  // A part the chosen equipment can't reach (neck, on dumbbells) stays
  // remembered but sits out — switching back to the mix brings it back.
  // Filtering through FOCUS_BODY_PARTS also keeps the order head to toe.
  const liveFocus = useMemo(
    () =>
      FOCUS_BODY_PARTS.filter(
        (part) => focus.includes(part) && (partCounts[part] ?? 0) > 0,
      ),
    [focus, partCounts],
  );
  const focused = liveFocus.length > 0;

  const focusPool = useMemo(
    () => reachablePool(catalog, equipmentFilter, liveFocus),
    [catalog, equipmentFilter, liveFocus],
  );
  const multiHit = focused
    ? focusPool.filter((exercise) => focusHits(exercise, liveFocus).length > 1)
        .length
    : 0;

  // One day never carries the same exercise twice, so a narrow focus caps
  // how many a day can hold: forearms alone has two stretches, not five.
  const maxPerDay = focused
    ? Math.max(1, Math.min(MAX_EXERCISES_PER_DAY, focusPool.length))
    : MAX_EXERCISES_PER_DAY;
  const countOf = (day: number) => clampCount(counts[day], maxPerDay);

  const toggleFocus = (part: string) => {
    setFocus((current) =>
      current.includes(part)
        ? current.filter((p) => p !== part)
        : [...current, part],
    );
  };

  /** The auto periodization pattern — the starting point, not a straitjacket. */
  const applyAutoDayTypes = () => {
    const auto = autoDayTypes(sortedDays);
    const next: Record<number, RoutineDayType> = {};
    sortedDays.forEach((day, index) => {
      next[day] = auto[index];
    });
    setDayTypes(next);
    // The flow day is exactly one exercise — the flow itself.
    setCounts((current) => {
      const updated = { ...current };
      sortedDays.forEach((day, index) => {
        if (auto[index] === "FLOW") updated[day] = 1;
      });
      return updated;
    });
  };

  const setDayType = (day: number, type: RoutineDayType) => {
    setDayTypes((current) => ({ ...current, [day]: type }));
    if (type === "FLOW") {
      setCounts((current) => ({ ...current, [day]: 1 }));
    }
  };

  const dayTypeOf = (day: number): RoutineDayType => dayTypes[day] ?? "STANDARD";

  /** Client preview of what the server will build — same inputs, same output. */
  const preview = useMemo(() => {
    if (step !== 4) return [];
    return generateRoutine({
      days: sortedDays,
      counts: sortedDays.map((day) => clampCount(counts[day], maxPerDay)),
      dayTypes: sortedDays.map((day) => dayTypes[day] ?? "STANDARD"),
      exercises: catalog,
      equipment: equipmentFilter,
      difficulty,
      focus: liveFocus,
    });
  }, [
    step,
    sortedDays,
    counts,
    maxPerDay,
    dayTypes,
    catalog,
    equipmentFilter,
    difficulty,
    liveFocus,
  ]);

  const toggleDay = (value: number) => {
    if (days.includes(value)) {
      setDays(days.filter((day) => day !== value));
      return;
    }
    if (days.length >= daysPerWeek) return;
    setDays([...days, value]);
    setCounts((current) => ({ ...current, [value]: 3 }));
  };

  const picked = new Set(days);
  const totalExercises = sortedDays.reduce((sum, day) => sum + countOf(day), 0);

  // Kinds of work the week's days ask for that the focus can't supply — the
  // generator borrows the nearest kind, and the person should know it will.
  const missingKinds: ExerciseType[] = [];
  if (focused) {
    const present = new Set(focusPool.map((exercise) => exercise.type));
    const needed = new Set<ExerciseType>();
    for (const day of sortedDays) {
      const type = dayTypeOf(day);
      if (type === "FLOW") needed.add("FLOW");
      else if (type === "RECOVERY") needed.add("MOBILITY");
      else {
        needed.add("STRENGTH");
        if (countOf(day) > 1) needed.add("MOBILITY");
      }
    }
    for (const kind of needed) if (!present.has(kind)) missingKinds.push(kind);
  }

  const previewIds = preview.map((slot) => slot.exerciseId);
  const previewRepeats = previewIds.length - new Set(previewIds).size;
  const previewMultiHit = focused
    ? preview.filter((slot) => {
        const exercise = catalog.find((e) => e.id === slot.exerciseId);
        return exercise ? focusHits(exercise, liveFocus).length > 1 : false;
      }).length
    : 0;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Build your routine</DialogTitle>
          <DialogDescription>
            Step {step} of 4 — up to five exercises a day, your call.
          </DialogDescription>
        </DialogHeader>

        {step === 1 && (
          <div className="space-y-3">
            <p className="text-label text-muted-foreground">
              How many days a week will you train?
            </p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {ROUTINE_DAY_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    setDaysPerWeek(option);
                    // Seven days is unambiguous — pre-select the whole week.
                    setDays(option === 7 ? [0, 1, 2, 3, 4, 5, 6] : []);
                    setCounts({});
                  }}
                  className={cn(
                    "border-border hover:bg-accent flex flex-col items-center gap-1 rounded-lg border px-2 py-3 transition-colors",
                    daysPerWeek === option && "border-primary bg-accent",
                  )}
                >
                  <span className="font-display text-heading tnum">{option}</span>
                  <span className="text-micro text-muted-foreground tracking-wide uppercase">
                    days
                  </span>
                </button>
              ))}
            </div>

            <p className="text-label text-muted-foreground">
              What will you train with?
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: "YOGA", label: "Yoga only", icon: Sparkles },
                  { value: "DUMBBELL", label: "Dumbbells only", icon: Dumbbell },
                  { value: "MIX", label: "Mix of both", icon: Shuffle },
                ] as const
              ).map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setEquipment(value)}
                  aria-pressed={equipment === value}
                  className={cn(
                    "border-border hover:bg-accent flex flex-col items-center gap-1 rounded-lg border px-2 py-3 transition-colors",
                    equipment === value && "border-primary bg-accent",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  <span className="text-label">{label}</span>
                </button>
              ))}
            </div>

            <p className="text-label text-muted-foreground">
              How hard should it be?
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    value: "EASY",
                    label: "Gentle",
                    hint: "Easy exercises only",
                    icon: Feather,
                  },
                  {
                    value: "CHALLENGING",
                    label: "Challenging",
                    hint: "I can handle hard ones",
                    icon: Flame,
                  },
                ] as const
              ).map(({ value, label, hint, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setDifficulty(value)}
                  aria-pressed={difficulty === value}
                  className={cn(
                    "border-border hover:bg-accent flex flex-col items-center gap-1 rounded-lg border px-2 py-3 transition-colors",
                    difficulty === value && "border-primary bg-accent",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  <span className="text-label">{label}</span>
                  <span className="text-muted-foreground text-micro text-center">
                    {hint}
                  </span>
                </button>
              ))}
            </div>

            {daysPerWeek < 7 ? (
              <>
                <p className="text-label text-muted-foreground">
                  Pick exactly {daysPerWeek} days — those are the ones that count.
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {WEEKDAYS.map((day) => (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleDay(day.value)}
                      aria-pressed={picked.has(day.value)}
                      className={cn(
                        "border-border hover:bg-accent flex flex-col items-center gap-0.5 rounded-lg border px-2 py-3 transition-colors",
                        picked.has(day.value) && "border-primary bg-accent",
                        !picked.has(day.value) && days.length === daysPerWeek && "opacity-40",
                      )}
                    >
                      <span className="font-display text-body">{day.short}</span>
                      <span className="text-muted-foreground text-micro tracking-wide uppercase">
                        {day.letter}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="text-muted-foreground text-label">
                  {days.length} of {daysPerWeek} picked
                </p>
              </>
            ) : (
              <p className="text-muted-foreground text-label">
                Every day — no rest days.
              </p>
            )}

            <div className="flex justify-end">
              <Button
                type="button"
                disabled={days.length !== daysPerWeek}
                onClick={() => {
                  // First pass through the picker starts from the auto
                  // pattern — the person can always rewrite it per day.
                  if (Object.keys(dayTypes).length === 0) applyAutoDayTypes();
                  setStep(2);
                }}
              >
                Next
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <p className="text-label text-muted-foreground">
              Which body parts should the week work? Every exercise will hit at
              least one of them, and ones that hit several are picked first.
              Leave it empty for the whole body.
            </p>

            <div className="border-border bg-card grid grid-cols-2 justify-items-center gap-2 rounded-lg border p-3">
              <BodyMap
                side="front"
                compact
                selected={liveFocus}
                onToggle={toggleFocus}
                counts={partCounts}
              />
              <BodyMap
                side="back"
                compact
                selected={liveFocus}
                onToggle={toggleFocus}
                counts={partCounts}
              />
            </div>

            <div
              role="group"
              aria-label="Body parts to focus on"
              className="flex flex-wrap gap-1.5"
            >
              {FOCUS_BODY_PARTS.map((part) => {
                const count = partCounts[part] ?? 0;
                const on = liveFocus.includes(part);
                return (
                  <button
                    key={part}
                    type="button"
                    aria-pressed={on}
                    disabled={count === 0}
                    onClick={() => toggleFocus(part)}
                    title={
                      count === 0
                        ? "Nothing on this equipment works it"
                        : `${count} ${count === 1 ? "exercise" : "exercises"}`
                    }
                    className={cn(
                      "border-border hover:bg-accent inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-label transition-colors",
                      "disabled:pointer-events-none disabled:opacity-40",
                      on && "border-primary bg-accent",
                    )}
                  >
                    {bodyPartLabel(part)}
                    <span className="text-muted-foreground tnum text-micro">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-muted-foreground min-h-10 text-label" aria-live="polite">
              {focused
                ? `${focusPool.length} ${focusPool.length === 1 ? "exercise works" : "exercises work"} ${focusPhrase(liveFocus)}${
                    multiHit > 0
                      ? ` — ${multiHit} of them ${multiHit === 1 ? "works" : "work"} more than one.`
                      : "."
                  }`
                : "Whole body — the full corrective catalog."}
            </p>

            <div className="flex items-center justify-between gap-2">
              <Button type="button" variant="ghost" onClick={() => setStep(1)}>
                <ArrowLeft className="size-4" aria-hidden />
                Back
              </Button>
              <div className="flex items-center gap-2">
                {focused && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-muted-foreground"
                    onClick={() => setFocus([])}
                  >
                    Clear
                  </Button>
                )}
                <Button type="button" onClick={() => setStep(3)}>
                  Next
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-label text-muted-foreground">
                Set how many exercises each day carries — 1 to {maxPerDay} — and
                what each day is for.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={applyAutoDayTypes}
              >
                <Sparkles className="size-3.5" aria-hidden />
                Auto
              </Button>
            </div>
            <p className="text-muted-foreground text-label">
              Standard days mix strength and mobility. Flow days are one
              continuous flow, and recovery days are all release work — Auto
              lays out the classic pattern, yours to change.
            </p>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {WEEKDAYS.filter((day) => picked.has(day.value)).map((day) => {
                const count = countOf(day.value);
                const dayType = dayTypeOf(day.value);
                return (
                  <div
                    key={day.value}
                    className="border-border flex flex-col gap-2 rounded-lg border px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-body">{day.long}</p>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={"Fewer exercises on " + day.long}
                          disabled={count <= 1 || dayType === "FLOW"}
                          onClick={() =>
                            setCounts((current) => ({
                              ...current,
                              [day.value]: Math.max(
                                1,
                                clampCount(current[day.value], maxPerDay) - 1,
                              ),
                            }))
                          }
                          className="border-border hover:bg-accent disabled:text-muted-foreground/40 flex size-6 items-center justify-center rounded-md border text-label transition-colors"
                        >
                          −
                        </button>
                        <span
                          className="text-label tnum w-6 text-center"
                          aria-live="polite"
                        >
                          {count}
                        </span>
                        <button
                          type="button"
                          aria-label={"More exercises on " + day.long}
                          disabled={count >= maxPerDay || dayType === "FLOW"}
                          onClick={() =>
                            setCounts((current) => ({
                              ...current,
                              [day.value]: Math.min(
                                maxPerDay,
                                clampCount(current[day.value], maxPerDay) + 1,
                              ),
                            }))
                          }
                          className="border-border hover:bg-accent disabled:text-muted-foreground/40 flex size-6 items-center justify-center rounded-md border text-label transition-colors"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-1.5">
                      {ROUTINE_DAY_TYPES.map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setDayType(day.value, type)}
                          aria-pressed={dayType === type}
                          className={cn(
                            "border-border hover:bg-accent flex-1 rounded-md border px-1.5 py-1 text-label transition-colors",
                            dayType === type && "border-primary bg-accent",
                          )}
                        >
                          {ROUTINE_DAY_TYPE_LABELS[type]}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Badge variant="outline" className="text-muted-foreground">
                {totalExercises} exercises
              </Badge>
              <Badge variant="outline" className="text-muted-foreground">
                ≤{maxPerDay} per day
              </Badge>
              {focused && (
                <Badge variant="outline" className="text-muted-foreground">
                  {focusPool.length} in your focus
                </Badge>
              )}
            </div>

            {focused && (
              <div className="text-muted-foreground space-y-1 text-label">
                {maxPerDay < MAX_EXERCISES_PER_DAY && (
                  <p>
                    Only {focusPool.length} {focusPool.length === 1 ? "exercise works" : "exercises work"}{" "}
                    {focusPhrase(liveFocus)}, so a day holds at most {maxPerDay}.
                  </p>
                )}
                {totalExercises > focusPool.length && (
                  <p>
                    {totalExercises} slots from {focusPool.length} exercises —
                    each gets used once before any repeats on another day.
                  </p>
                )}
                {missingKinds.length > 0 && (
                  <p>
                    No {missingKinds.map((kind) => KIND_NOUN[kind]).join(" or ")}{" "}
                    works {focusPhrase(liveFocus)}, so those slots borrow the
                    nearest kind of work.
                  </p>
                )}
              </div>
            )}

            <div className="flex justify-between">
              <Button type="button" variant="ghost" onClick={() => setStep(2)}>
                <ArrowLeft className="size-4" aria-hidden />
                Back
              </Button>
              <Button type="button" onClick={() => setStep(4)}>
                Preview exercises
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <p className="text-label text-muted-foreground">
              {focused
                ? `Here is the week, built around ${focusPhrase(liveFocus)} — `
                : "Here is the week the generator built — "}
              save it when it looks right, and you can swap any exercise from
              the routine after.
            </p>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {WEEKDAYS.filter((day) => picked.has(day.value)).map((day) => {
                const daySlots = preview.filter(
                  (slot) => slot.dayOfWeek === day.value,
                );
                return (
                  <div key={day.value} className="border-border rounded-lg border">
                    <div className="flex items-center justify-between gap-2 px-3 pt-2.5">
                      <p className="font-display text-body">{day.long}</p>
                      <span className="text-muted-foreground text-micro tracking-wide uppercase">
                        {ROUTINE_DAY_TYPE_LABELS[dayTypeOf(day.value)]} ·{" "}
                        {daySlots.length}{" "}
                        {daySlots.length === 1 ? "exercise" : "exercises"}
                      </span>
                    </div>
                    <ol className="divide-y">
                      {daySlots.map((slot) => {
                        const exercise = catalog.find((e) => e.id === slot.exerciseId);
                        const hits = exercise && focused ? focusHits(exercise, liveFocus) : [];
                        return (
                          <li key={slot.position} className="flex items-center gap-2.5 px-3 py-2">
                            <span className="text-muted-foreground tnum text-label w-4 text-center">
                              {slot.position + 1}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="text-label block truncate">
                                {nameById.get(slot.exerciseId) ?? "—"}
                              </span>
                              {hits.length > 0 && (
                                <span className="text-muted-foreground text-micro block truncate">
                                  {hits.map(bodyPartLabel).join(" · ")}
                                </span>
                              )}
                            </span>
                            {exercise?.equipment === "YOGA" ? (
                              <Sparkles className="text-muted-foreground size-3.5" aria-hidden />
                            ) : (
                              <Dumbbell className="text-muted-foreground size-3.5" aria-hidden />
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Badge variant="outline" className="text-muted-foreground">
                {preview.length} exercises
              </Badge>
              <Badge variant="outline" className="text-muted-foreground">
                ≤{maxPerDay} per day
              </Badge>
              {previewMultiHit > 0 && (
                <Badge variant="outline" className="text-muted-foreground">
                  {previewMultiHit} work 2+ of your parts
                </Badge>
              )}
              {previewRepeats > 0 && (
                <Badge variant="outline" className="text-muted-foreground">
                  {previewRepeats} {previewRepeats === 1 ? "repeat" : "repeats"}
                </Badge>
              )}
            </div>

            <form action={formAction} className="flex justify-between gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={() => setStep(3)}
              >
                <ArrowLeft className="size-4" aria-hidden />
                Back
              </Button>
              <input type="hidden" name="daysPerWeek" value={daysPerWeek} />
              <input type="hidden" name="equipment" value={equipment} />
              <input type="hidden" name="difficulty" value={difficulty} />
              {sortedDays.map((day) => (
                <input key={day} type="hidden" name="days[]" value={day} />
              ))}
              {sortedDays.map((day) => (
                <input
                  key={"count-" + day}
                  type="hidden"
                  name="counts[]"
                  value={countOf(day)}
                />
              ))}
              {sortedDays.map((day) => (
                <input
                  key={"type-" + day}
                  type="hidden"
                  name="dayTypes[]"
                  value={dayTypeOf(day)}
                />
              ))}
              {liveFocus.map((part) => (
                <input key={"focus-" + part} type="hidden" name="focusParts[]" value={part} />
              ))}
              <Button type="submit" disabled={pending || preview.length === 0}>
                {pending ? "Building…" : "Save this routine"}
              </Button>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
