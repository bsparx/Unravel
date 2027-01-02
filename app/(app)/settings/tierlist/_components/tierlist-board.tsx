"use client";

import { useState, useTransition } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  RotateCcw,
  Save,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  HABIT_BY_ID,
  SECTION_LABELS,
  TIERS,
  TIERLIST_HABITS,
  TIERLIST_SECTIONS,
  TIER_META,
  emptyTierlist,
  isTierlistHabitId,
  nudgeHabit,
  placeHabit,
  rankedCount,
  tierlistsEqual,
  unsetHabits,
  type TierBucket,
  type TierKey,
  type TierlistHabitId,
  type TierlistSection,
  type TierlistState,
} from "@/lib/tierlist";
import { cn } from "@/lib/utils";

import { saveTierlist } from "../actions";
import { HabitLogo } from "./habit-logos";

/**
 * Harmonious pillar jewel palettes for each habit's emblem tile, tuned for
 * both Cotton Candy light glass and Midnight dark glass.
 */
const SECTION_STYLE: Record<
  TierlistSection,
  {
    tileBg: string;
    iconBg: string;
    tagText: string;
    dot: string;
    ring: string;
  }
> = {
  mind: {
    tileBg:
      "bg-gradient-to-br from-violet-500/18 via-purple-500/10 to-white/75 text-violet-700 border-violet-500/28 hover:border-violet-500/55 dark:from-violet-400/22 dark:via-purple-500/12 dark:to-slate-900/75 dark:text-violet-200 dark:border-violet-400/30 dark:hover:border-violet-300/60",
    iconBg:
      "bg-violet-500/16 text-violet-700 ring-violet-500/25 dark:bg-violet-400/18 dark:text-violet-200 dark:ring-violet-400/30",
    tagText: "text-violet-700 dark:text-violet-300",
    dot: "bg-violet-500 dark:bg-violet-400",
    ring: "ring-violet-500/50 dark:ring-violet-400/60",
  },
  heart: {
    tileBg:
      "bg-gradient-to-br from-rose-500/18 via-pink-500/10 to-white/75 text-rose-700 border-rose-500/28 hover:border-rose-500/55 dark:from-rose-400/22 dark:via-pink-500/12 dark:to-slate-900/75 dark:text-rose-200 dark:border-rose-400/30 dark:hover:border-rose-300/60",
    iconBg:
      "bg-rose-500/16 text-rose-700 ring-rose-500/25 dark:bg-rose-400/18 dark:text-rose-200 dark:ring-rose-400/30",
    tagText: "text-rose-700 dark:text-rose-300",
    dot: "bg-rose-500 dark:bg-rose-400",
    ring: "ring-rose-500/50 dark:ring-rose-400/60",
  },
  body: {
    tileBg:
      "bg-gradient-to-br from-emerald-500/18 via-teal-500/10 to-white/75 text-emerald-700 border-emerald-500/28 hover:border-emerald-500/55 dark:from-emerald-400/22 dark:via-teal-500/12 dark:to-slate-900/75 dark:text-emerald-200 dark:border-emerald-400/30 dark:hover:border-emerald-300/60",
    iconBg:
      "bg-emerald-500/16 text-emerald-700 ring-emerald-500/25 dark:bg-emerald-400/18 dark:text-emerald-200 dark:ring-emerald-400/30",
    tagText: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500 dark:bg-emerald-400",
    ring: "ring-emerald-500/50 dark:ring-emerald-400/60",
  },
  skills: {
    tileBg:
      "bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-white/75 text-amber-800 border-amber-500/30 hover:border-amber-500/60 dark:from-amber-400/22 dark:via-orange-500/12 dark:to-slate-900/75 dark:text-amber-200 dark:border-amber-400/30 dark:hover:border-amber-300/60",
    iconBg:
      "bg-amber-500/16 text-amber-800 ring-amber-500/25 dark:bg-amber-400/18 dark:text-amber-200 dark:ring-amber-400/30",
    tagText: "text-amber-800 dark:text-amber-300",
    dot: "bg-amber-500 dark:bg-amber-400",
    ring: "ring-amber-500/50 dark:ring-amber-400/60",
  },
  close: {
    tileBg:
      "bg-gradient-to-br from-indigo-500/18 via-sky-500/10 to-white/75 text-indigo-700 border-indigo-500/28 hover:border-indigo-500/55 dark:from-indigo-400/22 dark:via-sky-500/12 dark:to-slate-900/75 dark:text-indigo-200 dark:border-indigo-400/30 dark:hover:border-indigo-300/60",
    iconBg:
      "bg-indigo-500/16 text-indigo-700 ring-indigo-500/25 dark:bg-indigo-400/18 dark:text-indigo-200 dark:ring-indigo-400/30",
    tagText: "text-indigo-700 dark:text-indigo-300",
    dot: "bg-indigo-500 dark:bg-indigo-400",
    ring: "ring-indigo-500/50 dark:ring-indigo-400/60",
  },
};

/**
 * Jewel-toned S -> F visual identity, paired with subtle translucent washes
 * that let Unravel's frosted glass atmosphere breathe through.
 */
const TIER_VISUAL: Record<
  TierKey,
  {
    crest: string;
    lane: string;
    laneHover: string;
    pill: string;
    bar: string;
    pickerIdle: string;
    pickerActive: string;
    insertBar: string;
  }
> = {
  S: {
    crest:
      "bg-gradient-to-br from-amber-400 via-amber-500 to-orange-500 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_20px_-6px_rgba(245,158,11,0.5)] dark:from-amber-300 dark:via-amber-400 dark:to-orange-400 dark:text-slate-950 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_8px_22px_-6px_rgba(251,191,36,0.45)]",
    lane: "bg-amber-500/[0.045] dark:bg-amber-400/[0.055]",
    laneHover:
      "bg-amber-500/[0.12] ring-2 ring-inset ring-amber-500/55 dark:bg-amber-400/[0.14] dark:ring-amber-300/65",
    pill: "bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200",
    bar: "bg-gradient-to-r from-amber-400 to-orange-500 dark:from-amber-300 dark:to-orange-400",
    pickerIdle:
      "border-amber-500/30 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:border-amber-400/30 dark:bg-amber-400/12 dark:text-amber-200 dark:hover:bg-amber-400/25",
    pickerActive:
      "border-amber-500 bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm ring-2 ring-amber-400/40 dark:from-amber-300 dark:to-orange-400 dark:text-slate-950",
    insertBar: "bg-amber-500 dark:bg-amber-300",
  },
  A: {
    crest:
      "bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_8px_20px_-6px_rgba(244,63,94,0.45)] dark:from-rose-400 dark:to-pink-500 dark:text-slate-950 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_22px_-6px_rgba(251,113,133,0.4)]",
    lane: "bg-rose-500/[0.04] dark:bg-rose-400/[0.05]",
    laneHover:
      "bg-rose-500/[0.11] ring-2 ring-inset ring-rose-500/55 dark:bg-rose-400/[0.13] dark:ring-rose-400/65",
    pill: "bg-rose-500/15 text-rose-800 dark:bg-rose-400/20 dark:text-rose-200",
    bar: "bg-gradient-to-r from-rose-500 to-pink-500 dark:from-rose-400 dark:to-pink-400",
    pickerIdle:
      "border-rose-500/30 bg-rose-500/10 text-rose-800 hover:bg-rose-500/20 dark:border-rose-400/30 dark:bg-rose-400/12 dark:text-rose-200 dark:hover:bg-rose-400/25",
    pickerActive:
      "border-rose-500 bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-sm ring-2 ring-rose-400/40 dark:from-rose-400 dark:to-pink-500 dark:text-slate-950",
    insertBar: "bg-rose-500 dark:bg-rose-400",
  },
  B: {
    crest:
      "bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_8px_20px_-6px_rgba(139,92,246,0.45)] dark:from-violet-400 dark:to-purple-500 dark:text-slate-950 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_22px_-6px_rgba(167,139,250,0.4)]",
    lane: "bg-violet-500/[0.04] dark:bg-violet-400/[0.05]",
    laneHover:
      "bg-violet-500/[0.11] ring-2 ring-inset ring-violet-500/55 dark:bg-violet-400/[0.13] dark:ring-violet-400/65",
    pill: "bg-violet-500/15 text-violet-800 dark:bg-violet-400/20 dark:text-violet-200",
    bar: "bg-gradient-to-r from-violet-500 to-purple-500 dark:from-violet-400 dark:to-purple-400",
    pickerIdle:
      "border-violet-500/30 bg-violet-500/10 text-violet-800 hover:bg-violet-500/20 dark:border-violet-400/30 dark:bg-violet-400/12 dark:text-violet-200 dark:hover:bg-violet-400/25",
    pickerActive:
      "border-violet-500 bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-sm ring-2 ring-violet-400/40 dark:from-violet-400 dark:to-purple-500 dark:text-slate-950",
    insertBar: "bg-violet-500 dark:bg-violet-400",
  },
  C: {
    crest:
      "bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_8px_20px_-6px_rgba(59,130,246,0.42)] dark:from-sky-400 dark:to-indigo-400 dark:text-slate-950 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_22px_-6px_rgba(56,189,248,0.38)]",
    lane: "bg-blue-500/[0.04] dark:bg-sky-400/[0.05]",
    laneHover:
      "bg-blue-500/[0.11] ring-2 ring-inset ring-blue-500/55 dark:bg-sky-400/[0.13] dark:ring-sky-400/65",
    pill: "bg-blue-500/15 text-blue-800 dark:bg-sky-400/20 dark:text-sky-200",
    bar: "bg-gradient-to-r from-blue-500 to-indigo-500 dark:from-sky-400 dark:to-indigo-400",
    pickerIdle:
      "border-blue-500/30 bg-blue-500/10 text-blue-800 hover:bg-blue-500/20 dark:border-sky-400/30 dark:bg-sky-400/12 dark:text-sky-200 dark:hover:bg-sky-400/25",
    pickerActive:
      "border-blue-500 bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm ring-2 ring-blue-400/40 dark:from-sky-400 dark:to-indigo-400 dark:text-slate-950",
    insertBar: "bg-blue-500 dark:bg-sky-400",
  },
  D: {
    crest:
      "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_8px_20px_-6px_rgba(16,185,129,0.42)] dark:from-emerald-400 dark:to-teal-400 dark:text-slate-950 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_22px_-6px_rgba(52,211,153,0.38)]",
    lane: "bg-emerald-500/[0.04] dark:bg-emerald-400/[0.05]",
    laneHover:
      "bg-emerald-500/[0.11] ring-2 ring-inset ring-emerald-500/55 dark:bg-emerald-400/[0.13] dark:ring-emerald-400/65",
    pill: "bg-emerald-500/15 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200",
    bar: "bg-gradient-to-r from-emerald-500 to-teal-500 dark:from-emerald-400 dark:to-teal-400",
    pickerIdle:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/20 dark:border-emerald-400/30 dark:bg-emerald-400/12 dark:text-emerald-200 dark:hover:bg-emerald-400/25",
    pickerActive:
      "border-emerald-500 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm ring-2 ring-emerald-400/40 dark:from-emerald-400 dark:to-teal-400 dark:text-slate-950",
    insertBar: "bg-emerald-500 dark:bg-emerald-400",
  },
  E: {
    crest:
      "bg-gradient-to-br from-yellow-600 to-amber-700 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_8px_20px_-6px_rgba(202,138,4,0.4)] dark:from-yellow-300/90 dark:to-amber-400/90 dark:text-slate-950 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_22px_-6px_rgba(253,224,71,0.3)]",
    lane: "bg-yellow-600/[0.04] dark:bg-yellow-300/[0.045]",
    laneHover:
      "bg-yellow-600/[0.11] ring-2 ring-inset ring-yellow-600/50 dark:bg-yellow-300/[0.12] dark:ring-yellow-300/60",
    pill: "bg-yellow-600/15 text-yellow-900 dark:bg-yellow-300/18 dark:text-yellow-200",
    bar: "bg-gradient-to-r from-yellow-600 to-amber-600 dark:from-yellow-300 dark:to-amber-400",
    pickerIdle:
      "border-yellow-600/30 bg-yellow-600/10 text-yellow-900 hover:bg-yellow-600/20 dark:border-yellow-300/30 dark:bg-yellow-300/12 dark:text-yellow-200 dark:hover:bg-yellow-300/22",
    pickerActive:
      "border-yellow-600 bg-gradient-to-br from-yellow-600 to-amber-700 text-white shadow-sm ring-2 ring-yellow-500/40 dark:from-yellow-300 dark:to-amber-400 dark:text-slate-950",
    insertBar: "bg-yellow-600 dark:bg-yellow-300",
  },
  F: {
    crest:
      "bg-gradient-to-br from-slate-500 to-slate-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_8px_20px_-6px_rgba(100,116,139,0.4)] dark:from-slate-400 dark:to-slate-500 dark:text-slate-950 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_8px_22px_-6px_rgba(148,163,184,0.32)]",
    lane: "bg-slate-500/[0.04] dark:bg-slate-400/[0.05]",
    laneHover:
      "bg-slate-500/[0.11] ring-2 ring-inset ring-slate-500/50 dark:bg-slate-400/[0.13] dark:ring-slate-400/60",
    pill: "bg-slate-500/15 text-slate-700 dark:bg-slate-400/20 dark:text-slate-200",
    bar: "bg-gradient-to-r from-slate-500 to-slate-600 dark:from-slate-400 dark:to-slate-500",
    pickerIdle:
      "border-slate-500/30 bg-slate-500/10 text-slate-700 hover:bg-slate-500/20 dark:border-slate-400/30 dark:bg-slate-400/12 dark:text-slate-200 dark:hover:bg-slate-400/25",
    pickerActive:
      "border-slate-500 bg-gradient-to-br from-slate-500 to-slate-600 text-white shadow-sm ring-2 ring-slate-400/40 dark:from-slate-400 dark:to-slate-500 dark:text-slate-950",
    insertBar: "bg-slate-500 dark:bg-slate-400",
  },
};

type DropTarget = {
  bucket: TierBucket;
  /** When set, insert before this habit inside `bucket`; null appends to end. */
  beforeId: TierlistHabitId | null;
};

export function TierlistBoard({
  initialTierlist,
  enabledByHabit,
}: {
  initialTierlist: TierlistState;
  enabledByHabit: Record<TierlistHabitId, boolean>;
}) {
  const [saved, setSaved] = useState<TierlistState>(initialTierlist);
  const [board, setBoard] = useState<TierlistState>(initialTierlist);
  const [sectionFilter, setSectionFilter] = useState<"all" | TierlistSection>(
    "all",
  );
  const [draggedId, setDraggedId] = useState<TierlistHabitId | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [saving, startSave] = useTransition();

  const totalHabits = TIERLIST_HABITS.length;
  const ranked = rankedCount(board);
  const unset = unsetHabits(board);
  const filteredUnset =
    sectionFilter === "all"
      ? unset
      : unset.filter((id) => HABIT_BY_ID[id].section === sectionFilter);
  const isDirty = !tierlistsEqual(board, saved);

  const handleSave = () => {
    startSave(async () => {
      const result = await saveTierlist(board);
      if (result.ok) {
        setSaved(result.state);
        setBoard(result.state);
        toast.success("Tierlist saved.");
      } else {
        toast.error(result.message);
      }
    });
  };

  const handleDiscard = () => {
    setBoard(saved);
    toast.message("Reverted to your last saved tierlist.");
  };

  const handleResetAll = () => {
    setBoard(emptyTierlist());
    setResetOpen(false);
  };

  const moveHabit = (
    id: TierlistHabitId,
    target: TierBucket,
    index?: number,
  ) => {
    setBoard((prev) => placeHabit(prev, id, target, index));
  };

  const handleDropOnTier = (tier: TierKey, event: React.DragEvent) => {
    event.preventDefault();
    const raw = draggedId ?? event.dataTransfer.getData("text/plain");
    if (isTierlistHabitId(raw)) {
      moveHabit(raw, tier);
    }
    setDraggedId(null);
    setDropTarget(null);
  };

  const handleDropOnCard = (
    tier: TierKey,
    targetId: TierlistHabitId,
    event: React.DragEvent<HTMLDivElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const raw = draggedId ?? event.dataTransfer.getData("text/plain");
    if (!isTierlistHabitId(raw)) {
      setDraggedId(null);
      setDropTarget(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const placeAfter = event.clientX > rect.left + rect.width / 2;
    setBoard((prev) => {
      const laneWithout = prev[tier].filter((existing) => existing !== raw);
      const targetIndex = laneWithout.indexOf(targetId);
      const insertAt =
        targetIndex === -1
          ? laneWithout.length
          : placeAfter
            ? targetIndex + 1
            : targetIndex;
      return placeHabit(prev, raw, tier, insertAt);
    });
    setDraggedId(null);
    setDropTarget(null);
  };

  const handleDropOnUnset = (event: React.DragEvent) => {
    event.preventDefault();
    const raw = draggedId ?? event.dataTransfer.getData("text/plain");
    if (isTierlistHabitId(raw)) {
      moveHabit(raw, "UNSET");
    }
    setDraggedId(null);
    setDropTarget(null);
  };

  return (
    <TooltipProvider delayDuration={90}>
      <div className={cn("space-y-6", isDirty && "pb-24 sm:pb-20")}>
        {/* Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-display">Tierlist</h1>
              {isDirty ? (
                <span className="border-primary/30 bg-accent text-accent-foreground inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-micro font-medium">
                  <span
                    className="bg-primary size-1.5 rounded-full"
                    aria-hidden
                  />
                  Unsaved changes
                </span>
              ) : (
                <span className="border-border/80 bg-card/70 text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-micro">
                  <Check className="size-3 opacity-75" aria-hidden />
                  Saved
                </span>
              )}
            </div>
            <p className="text-muted-foreground max-w-2xl text-label">
              Rank every habit across Mind, Heart, Body, Skills, and Close the
              day — active or paused. Hover any emblem to see its name, drag it
              into a tier, or tap to assign.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ranked > 0 && (
              <Popover open={resetOpen} onOpenChange={setResetOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="size-4" aria-hidden />
                    Reset all
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-68 rounded-2xl p-4">
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <p className="text-label font-semibold">
                        Move all habits to Unset?
                      </p>
                      <p className="text-muted-foreground text-micro">
                        Clears every tier on this board. Nothing changes in your
                        account until you press Save.
                      </p>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setResetOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={handleResetAll}
                      >
                        Reset to Unset
                      </Button>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            )}

            {isDirty && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDiscard}
                disabled={saving}
              >
                <Undo2 className="size-4" aria-hidden />
                Discard
              </Button>
            )}

            <Button
              type="button"
              onClick={handleSave}
              loading={saving}
              disabled={!isDirty}
            >
              <Save className="size-4" aria-hidden />
              {saving ? "Saving…" : "Save tierlist"}
            </Button>
          </div>
        </header>

        {/* Distribution Spectrum Ribbon */}
        <section
          aria-label="Tier distribution"
          className="bg-card rounded-[20px] border border-[var(--card-edge)] px-4 py-3.5 shadow-[var(--card-shadow)] sm:px-5"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-mono tnum text-label font-semibold">
                {ranked} / {totalHabits}
              </span>
              <span className="text-muted-foreground text-micro">
                habits ranked
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {TIERS.map((tier) => {
                const count = board[tier].length;
                if (count === 0) return null;
                return (
                  <span
                    key={tier}
                    className={cn(
                      "font-mono tnum inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-micro font-semibold",
                      TIER_VISUAL[tier].pill,
                    )}
                  >
                    <span>{tier}</span>
                    <span className="opacity-75">{count}</span>
                  </span>
                );
              })}
              {unset.length > 0 && (
                <span className="bg-secondary/80 text-muted-foreground font-mono tnum inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-micro">
                  Unset {unset.length}
                </span>
              )}
            </div>
          </div>

          <div
            className="bg-muted/70 flex h-2.5 w-full overflow-hidden rounded-full"
            role="img"
            aria-label={`${ranked} of ${totalHabits} habits ranked across S through F tiers`}
          >
            {TIERS.map((tier) => {
              const count = board[tier].length;
              if (count === 0) return null;
              return (
                <div
                  key={tier}
                  style={{ width: `${(count / totalHabits) * 100}%` }}
                  title={`${tier} tier (${TIER_META[tier].caption}): ${count}`}
                  className={cn(
                    "h-full transition-[width] duration-300 first:rounded-l-full last:rounded-r-full",
                    TIER_VISUAL[tier].bar,
                  )}
                />
              );
            })}
          </div>
        </section>

        {/* S -> F Tier Board */}
        <section
          aria-label="S through F habit tiers"
          className="bg-card overflow-hidden rounded-[20px] border border-[var(--card-edge)] shadow-[var(--card-shadow)]"
        >
          <div className="divide-border/65 divide-y">
            {TIERS.map((tier) => {
              const items = board[tier];
              const meta = TIER_META[tier];
              const visual = TIER_VISUAL[tier];
              const isTierHovered = dropTarget?.bucket === tier;

              return (
                <div
                  key={tier}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    if (
                      dropTarget?.bucket !== tier ||
                      dropTarget?.beforeId !== null
                    ) {
                      setDropTarget({ bucket: tier, beforeId: null });
                    }
                  }}
                  onDragLeave={(event) => {
                    if (
                      !event.currentTarget.contains(
                        event.relatedTarget as Node | null,
                      )
                    ) {
                      if (dropTarget?.bucket === tier) setDropTarget(null);
                    }
                  }}
                  onDrop={(event) => handleDropOnTier(tier, event)}
                  className={cn(
                    "flex flex-col transition-colors duration-150 sm:flex-row",
                    visual.lane,
                    isTierHovered && visual.laneHover,
                  )}
                >
                  {/* Jewel Tier Crest */}
                  <div className="border-border/50 flex shrink-0 items-center justify-between gap-3 border-b px-3.5 py-2.5 sm:w-28 sm:flex-col sm:justify-center sm:gap-1 sm:border-r sm:border-b-0 sm:px-3 sm:py-3.5">
                    <div className="flex items-center gap-3 sm:flex-col sm:gap-1">
                      <div
                        className={cn(
                          "flex size-11 items-center justify-center rounded-xl font-display text-2xl font-semibold tracking-tight select-none sm:size-12 sm:text-[1.75rem]",
                          visual.crest,
                        )}
                      >
                        {tier}
                      </div>
                      <div className="sm:text-center">
                        <p className="text-micro leading-tight font-semibold tracking-wide">
                          {meta.caption}
                        </p>
                        <p className="text-muted-foreground text-[11px] leading-tight sm:hidden">
                          {meta.description}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "font-mono tnum rounded-full px-2 py-0.5 text-[11px] font-medium",
                        items.length > 0
                          ? visual.pill
                          : "text-muted-foreground/70 bg-transparent",
                      )}
                    >
                      {items.length}
                    </span>
                  </div>

                  {/* Drop Lane */}
                  <div className="flex min-h-[5.25rem] flex-1 flex-wrap content-center items-center gap-2.5 p-3 sm:min-h-[6rem] sm:gap-3 sm:p-4">
                    {items.length === 0 ? (
                      <p
                        className={cn(
                          "text-micro select-none transition-colors",
                          isTierHovered
                            ? "text-foreground font-medium"
                            : "text-muted-foreground/65",
                        )}
                      >
                        {isTierHovered
                          ? `Drop to place in ${tier} tier`
                          : meta.description}
                      </p>
                    ) : (
                      items.map((id, index) => {
                        const showInsertBefore =
                          isTierHovered &&
                          dropTarget?.beforeId === id &&
                          draggedId !== id;

                        return (
                          <div
                            key={id}
                            onDragOver={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              if (!draggedId || draggedId === id) return;
                              event.dataTransfer.dropEffect = "move";
                              const rect =
                                event.currentTarget.getBoundingClientRect();
                              const placeAfter =
                                event.clientX > rect.left + rect.width / 2;
                              const nextId = placeAfter
                                ? (items[index + 1] ?? null)
                                : id;
                              if (
                                dropTarget?.bucket !== tier ||
                                dropTarget?.beforeId !== nextId
                              ) {
                                setDropTarget({
                                  bucket: tier,
                                  beforeId: nextId,
                                });
                              }
                            }}
                            onDrop={(event) => handleDropOnCard(tier, id, event)}
                            className="relative flex items-center"
                          >
                            {showInsertBefore && (
                              <span
                                aria-hidden
                                className={cn(
                                  "mr-2 h-12 w-1 shrink-0 rounded-full",
                                  visual.insertBar,
                                )}
                              />
                            )}
                            <HabitEmblemTile
                              id={id}
                              currentBucket={tier}
                              enabled={enabledByHabit[id]}
                              dragging={draggedId === id}
                              canMoveLeft={index > 0}
                              canMoveRight={index < items.length - 1}
                              onDragStart={() => setDraggedId(id)}
                              onDragEnd={() => {
                                setDraggedId(null);
                                setDropTarget(null);
                              }}
                              onSelectTier={(nextTier) =>
                                moveHabit(id, nextTier)
                              }
                              onNudge={(delta) =>
                                setBoard((prev) => nudgeHabit(prev, id, delta))
                              }
                            />
                          </div>
                        );
                      })
                    )}
                    {isTierHovered &&
                      dropTarget?.beforeId === null &&
                      items.length > 0 &&
                      draggedId &&
                      items[items.length - 1] !== draggedId && (
                        <span
                          aria-hidden
                          className={cn(
                            "h-12 w-1 shrink-0 rounded-full",
                            visual.insertBar,
                          )}
                        />
                      )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Unset Bench */}
        <section
          aria-label="Unset habits"
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            if (dropTarget?.bucket !== "UNSET") {
              setDropTarget({ bucket: "UNSET", beforeId: null });
            }
          }}
          onDragLeave={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget as Node | null)
            ) {
              if (dropTarget?.bucket === "UNSET") setDropTarget(null);
            }
          }}
          onDrop={handleDropOnUnset}
          className={cn(
            "bg-card rounded-[20px] border border-[var(--card-edge)] p-4 shadow-[var(--card-shadow)] transition-colors sm:p-5",
            dropTarget?.bucket === "UNSET" &&
              "ring-primary/50 bg-accent/25 ring-2 ring-inset",
          )}
        >
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-title font-semibold">Unset</h2>
                <span className="bg-secondary text-muted-foreground font-mono tnum rounded-full px-2.5 py-0.5 text-micro font-medium">
                  {unset.length}
                </span>
              </div>
              <p className="text-muted-foreground mt-0.5 text-micro">
                All habits start here by default. Hover any emblem to see its
                name, drag it up into a tier, or tap to pick S through F.
              </p>
            </div>

            {/* Section Filter Pills */}
            <div
              role="group"
              aria-label="Filter unset habits by section"
              className="flex flex-wrap items-center gap-1.5"
            >
              <FilterPill
                active={sectionFilter === "all"}
                onClick={() => setSectionFilter("all")}
                count={unset.length}
              >
                All
              </FilterPill>
              {TIERLIST_SECTIONS.map((section) => {
                const sectionCount = unset.filter(
                  (id) => HABIT_BY_ID[id].section === section,
                ).length;
                return (
                  <FilterPill
                    key={section}
                    active={sectionFilter === section}
                    onClick={() => setSectionFilter(section)}
                    count={sectionCount}
                    dotClass={SECTION_STYLE[section].dot}
                  >
                    {SECTION_LABELS[section].short}
                  </FilterPill>
                );
              })}
            </div>
          </div>

          {unset.length === 0 ? (
            <div className="border-border/70 bg-muted/35 flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-8 text-center">
              <div className="bg-accent text-accent-foreground mb-2 grid size-10 place-items-center rounded-full">
                <Check className="size-5" aria-hidden />
              </div>
              <p className="text-label font-semibold">
                Every habit has a tier
              </p>
              <p className="text-muted-foreground mt-0.5 text-micro">
                Drag any emblem back down here or tap it to return it to Unset.
              </p>
            </div>
          ) : filteredUnset.length === 0 ? (
            <div className="border-border/70 bg-muted/30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed px-4 py-5">
              <p className="text-muted-foreground text-label">
                All {SECTION_LABELS[sectionFilter as TierlistSection].full}{" "}
                habits are already ranked.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSectionFilter("all")}
              >
                Show all unset ({unset.length})
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              {filteredUnset.map((id) => (
                <HabitEmblemTile
                  key={id}
                  id={id}
                  currentBucket="UNSET"
                  enabled={enabledByHabit[id]}
                  dragging={draggedId === id}
                  canMoveLeft={false}
                  canMoveRight={false}
                  onDragStart={() => setDraggedId(id)}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDropTarget(null);
                  }}
                  onSelectTier={(nextTier) => moveHabit(id, nextTier)}
                  onNudge={() => {}}
                />
              ))}
            </div>
          )}
        </section>

        {/* Sticky Save Bar when editing */}
        {isDirty && (
          <div
            role="region"
            aria-label="Unsaved tierlist changes"
            className="pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-4 md:bottom-6"
          >
            <div className="bg-popover/95 border-border pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-2xl border px-4 py-2.5 shadow-[var(--pop-shadow)] backdrop-blur-xl">
              <span className="flex items-center gap-2 pr-1 text-label font-medium">
                <span className="bg-primary size-2 rounded-full" aria-hidden />
                Unsaved changes
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDiscard}
                disabled={saving}
              >
                Discard
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSave}
                loading={saving}
              >
                <Save className="size-3.5" aria-hidden />
                {saving ? "Saving…" : "Save tierlist"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}

function FilterPill({
  active,
  onClick,
  count,
  dotClass,
  children,
}: {
  active: boolean;
  onClick: () => void;
  count: number;
  dotClass?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "focus-visible:ring-ring inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-micro font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
        active
          ? "border-primary/50 bg-accent text-accent-foreground"
          : "border-border/80 bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground",
      )}
    >
      {dotClass && (
        <span
          className={cn("size-1.5 shrink-0 rounded-full", dotClass)}
          aria-hidden
        />
      )}
      <span>{children}</span>
      <span className="font-mono tnum opacity-70">{count}</span>
    </button>
  );
}

function HabitEmblemTile({
  id,
  currentBucket,
  enabled,
  dragging,
  canMoveLeft,
  canMoveRight,
  onDragStart,
  onDragEnd,
  onSelectTier,
  onNudge,
}: {
  id: TierlistHabitId;
  currentBucket: TierBucket;
  enabled: boolean;
  dragging: boolean;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onSelectTier: (tier: TierBucket) => void;
  onNudge: (delta: -1 | 1) => void;
}) {
  const [open, setOpen] = useState(false);
  const habit = HABIT_BY_ID[id];
  const sectionStyle = SECTION_STYLE[habit.section];
  const sectionLabel = SECTION_LABELS[habit.section];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip open={open || dragging ? false : undefined}>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              draggable
              onDragStart={(event) => {
                setOpen(false);
                event.dataTransfer.setData("text/plain", id);
                event.dataTransfer.effectAllowed = "move";
                onDragStart();
              }}
              onDragEnd={onDragEnd}
              aria-label={`${habit.label}, ${sectionLabel.full}, currently ${
                currentBucket === "UNSET" ? "Unset" : `${currentBucket} tier`
              }. Hover to see name or press to change tier.`}
              className={cn(
                "group focus-visible:ring-ring relative grid size-[3.75rem] shrink-0 cursor-grab place-items-center rounded-2xl border shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_6px_16px_-8px_rgba(0,0,0,0.22)] transition-[transform,box-shadow,border-color,opacity] duration-150 select-none hover:-translate-y-0.5 hover:scale-[1.04] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_12px_22px_-8px_rgba(0,0,0,0.28)] focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98] active:cursor-grabbing sm:size-[4.125rem] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_8px_18px_-8px_rgba(0,0,0,0.55)]",
                sectionStyle.tileBg,
                !enabled && "border-dashed",
                dragging && "scale-95 opacity-35 shadow-none",
                open && cn("ring-2", sectionStyle.ring),
              )}
            >
              <HabitLogo
                id={id}
                className="size-8 transition-transform duration-150 group-hover:scale-105 sm:size-9"
              />

              {/* Subtle pillar pip in the top-right corner */}
              <span
                aria-hidden
                className={cn(
                  "ring-background/70 absolute top-1.5 right-1.5 size-2 rounded-full ring-1",
                  enabled ? sectionStyle.dot : "bg-muted-foreground/45",
                )}
              />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>

        <TooltipContent
          side="top"
          sideOffset={8}
          className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-2 text-center shadow-lg"
        >
          <span className="text-label leading-tight font-semibold">
            {habit.label}
          </span>
          <span className="text-[11px] leading-tight opacity-75">
            {sectionLabel.full}
            {!enabled ? " · Off in Settings" : ""}
          </span>
        </TooltipContent>
      </Tooltip>

      <PopoverContent
        align="start"
        sideOffset={10}
        className="w-80 rounded-2xl p-3.5"
      >
        <div className="space-y-3">
          {/* Habit info */}
          <div className="flex items-start gap-2.5">
            <span
              className={cn(
                "mt-0.5 grid size-11 shrink-0 place-items-center rounded-xl ring-1 ring-inset",
                sectionStyle.iconBg,
              )}
            >
              <HabitLogo id={id} className="size-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-label leading-snug font-semibold">
                {habit.label}
              </p>
              <p className="text-muted-foreground text-micro leading-snug">
                {habit.summary}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span
                  className={cn(
                    "bg-secondary/75 rounded-full px-2 py-0.5 font-medium",
                    sectionStyle.tagText,
                  )}
                >
                  {sectionLabel.full}
                </span>
                <span className="text-muted-foreground">
                  {enabled ? "Active in Settings" : "Paused in Settings"}
                </span>
              </div>
            </div>
          </div>

          {/* S -> F Tier Picker */}
          <div className="space-y-1.5">
            <p className="text-muted-foreground text-micro font-medium">
              Place in tier
            </p>
            <div
              role="group"
              aria-label={`Choose tier for ${habit.label}`}
              className="grid grid-cols-7 gap-1"
            >
              {TIERS.map((tier) => {
                const active = currentBucket === tier;
                return (
                  <button
                    key={tier}
                    type="button"
                    aria-pressed={active}
                    aria-label={`${tier} tier (${TIER_META[tier].caption})`}
                    title={`${tier} — ${TIER_META[tier].caption}`}
                    onClick={() => {
                      onSelectTier(tier);
                      setOpen(false);
                    }}
                    className={cn(
                      "focus-visible:ring-ring flex h-10 items-center justify-center rounded-lg border font-display text-base font-semibold transition-all focus-visible:ring-2 focus-visible:outline-none",
                      active
                        ? TIER_VISUAL[tier].pickerActive
                        : TIER_VISUAL[tier].pickerIdle,
                    )}
                  >
                    {tier}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reorder + Unset actions */}
          {currentBucket !== "UNSET" && (
            <div className="border-border/70 flex items-center justify-between gap-2 border-t pt-2.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!canMoveLeft}
                  onClick={() => onNudge(-1)}
                  aria-label="Move earlier in tier"
                  className="border-border text-foreground hover:bg-muted focus-visible:ring-ring inline-flex size-9 items-center justify-center rounded-lg border transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35"
                >
                  <ArrowLeft className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  disabled={!canMoveRight}
                  onClick={() => onNudge(1)}
                  aria-label="Move later in tier"
                  className="border-border text-foreground hover:bg-muted focus-visible:ring-ring inline-flex size-9 items-center justify-center rounded-lg border transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35"
                >
                  <ArrowRight className="size-4" aria-hidden />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  onSelectTier("UNSET");
                  setOpen(false);
                }}
                className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-micro font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <X className="size-3.5" aria-hidden />
                Move to Unset
              </button>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
