"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Moon, Sparkles } from "lucide-react";

import { FrogChooser } from "@/components/frogs/frog-chooser";
import { FrogList } from "@/components/frogs/frog-list";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useExcludedItems } from "@/components/use-stats-selection";
import type { CloseStep } from "@/lib/close-ritual";
import { countFrogs } from "@/lib/frogs";
import type { FrogDay } from "@/lib/frogs-data";
import { incompleteTodayItems } from "@/lib/ending-summary";
import {
  filterSelectedIds,
  type MissedHabitNote,
  type StatsDayRecord,
  type TrackableItem,
} from "@/lib/stats-summary";
import { cn } from "@/lib/utils";

import {
  bailOut,
  handOff,
  nextFromFrogs,
  saveWorry,
} from "../actions";
import { CloseStepNav } from "./close-chrome";
import { OpenHabitsCard } from "./open-habits-card";

/**
 * Calm evening sanctuary shell shared by Tomorrow, Clear mind, and Rest steps.
 * One frosted-glass panel on the atmospheric canvas, a quiet step trail at the
 * top, and a zero-guilt exit underneath.
 */
function Shell({
  step,
  includeSummary,
  includeFrogs,
  dateLabel,
  title,
  subtitle,
  aboveCard,
  children,
}: {
  step: CloseStep;
  includeSummary: boolean;
  includeFrogs: boolean;
  dateLabel: string;
  title: string;
  subtitle?: string;
  aboveCard?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-16">
      <div className="animate-rise">
        <CloseStepNav
          current={step}
          includeSummary={includeSummary}
          includeFrogs={includeFrogs}
          dateLabel={dateLabel}
        />
      </div>

      {aboveCard}

      <section className="bg-card animate-rise rounded-[28px] border border-[var(--card-edge)] p-6 shadow-[var(--card-shadow)] [animation-delay:60ms] sm:p-8">
        <h1 className="font-display text-display text-balance">{title}</h1>
        {subtitle && (
          <p className="text-muted-foreground mt-2.5 text-body text-pretty">
            {subtitle}
          </p>
        )}
        <div className="mt-7">{children}</div>
      </section>

      <form action={bailOut} className="mt-7 px-1">
        <button
          type="submit"
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded text-label underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
        >
          Leave it for tonight
        </button>
      </form>
    </main>
  );
}

/**
 * Tomorrow's frogs, chosen tonight while today is still in your head. The
 * chooser saves them as they're set; "Next" only moves on, so a night you'd
 * rather not decide costs nothing.
 */
export function StepFrogs({
  day,
  count,
  dateLabel,
  includeSummary,
  todayItems,
  todayRecord,
  initialMissedNotes = [],
}: {
  day: FrogDay;
  count: number;
  dateLabel: string;
  includeSummary: boolean;
  /** Provided when Ending Summary is off so open habits are still visible on /close. */
  todayItems?: readonly TrackableItem[];
  todayRecord?: Pick<StatsDayRecord, "items"> | null;
  initialMissedNotes?: readonly MissedHabitNote[];
}) {
  const [choosing, setChoosing] = useState(false);
  const { excludedSet } = useExcludedItems();

  const openItems = useMemo(() => {
    if (includeSummary || !todayItems || !todayRecord) return [];
    const selectedIds = filterSelectedIds(todayItems, excludedSet);
    return incompleteTodayItems(todayItems, todayRecord, selectedIds);
  }, [includeSummary, todayItems, todayRecord, excludedSet]);

  const initialReasons = useMemo(() => {
    const map: Record<string, string> = {};
    for (const note of initialMissedNotes) {
      map[note.itemId] = note.reason;
    }
    return map;
  }, [initialMissedNotes]);

  const chosen = day.frogs.length;

  return (
    <Shell
      step="one-thing"
      includeSummary={includeSummary}
      includeFrogs
      dateLabel={dateLabel}
      title={count === 1 ? "What's tomorrow's frog?" : "What are tomorrow's frogs?"}
      subtitle={
        count === 1
          ? "The one thing that matters most, and probably the one you'd rather put off. Decide it now, and tomorrow morning it'll be waiting."
          : `Up to ${countFrogs(count)}, the ugliest first. Decide them now, and tomorrow morning they'll be waiting.`
      }
      aboveCard={
        openItems.length > 0 ? (
          <OpenHabitsCard
            openItems={openItems}
            reasonsByItemId={initialReasons}
            showAllCompleteBanner={false}
            className="animate-rise mb-5 [animation-delay:35ms]"
          />
        ) : null
      }
    >
      <FrogList day={day} count={count} canEat={false} onChoose={() => setChoosing(true)} />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <form action={nextFromFrogs}>
          <Button type="submit" size="lg" className="min-h-11 rounded-xl px-5">
            Next
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        </form>
        {chosen > 0 && (
          <Button type="button" variant="ghost" onClick={() => setChoosing(true)}>
            Change
          </Button>
        )}
      </div>

      <FrogChooser open={choosing} onOpenChange={setChoosing} day={day} count={count} />
    </Shell>
  );
}

export function StepWorry({
  initial,
  dateLabel,
  includeSummary,
  includeFrogs,
}: {
  initial: string;
  dateLabel: string;
  includeSummary: boolean;
  includeFrogs: boolean;
}) {
  return (
    <Shell
      step="worry"
      includeSummary={includeSummary}
      includeFrogs={includeFrogs}
      dateLabel={dateLabel}
      title="What's still on your mind?"
      subtitle="Put it here so you're not carrying it around all night. Nobody reads this, including the app — it's saved and then left alone."
    >
      <form action={saveWorry} className="space-y-5">
        <label htmlFor="worry" className="sr-only">
          Anything still on your mind
        </label>
        <Textarea
          id="worry"
          name="body"
          rows={6}
          maxLength={5000}
          defaultValue={initial}
          autoFocus
          placeholder="Anything at all. Or nothing — that's a fine answer too."
          className="resize-none rounded-2xl text-body"
        />
        <div className="flex items-center justify-between gap-3">
          <Button type="submit" size="lg" className="min-h-11 rounded-xl px-5">
            Next
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        </div>
      </form>
    </Shell>
  );
}

export function StepHandoff({
  frogs,
  dateLabel,
  includeSummary,
  includeFrogs,
}: {
  /** Tomorrow's frogs, in the order to eat them. */
  frogs: readonly string[];
  dateLabel: string;
  includeSummary: boolean;
  includeFrogs: boolean;
}) {
  return (
    <Shell
      step="handoff"
      includeSummary={includeSummary}
      includeFrogs={includeFrogs}
      dateLabel={dateLabel}
      title="Done. Go and rest."
    >
      <div className="space-y-6">
        {frogs.length > 0 ? (
          <div className="border-primary/30 bg-accent/35 rounded-2xl border px-4 py-3.5">
            <p className="text-accent-foreground flex items-center gap-1.5 text-micro font-semibold">
              <Sparkles className="size-3.5" aria-hidden />
              {frogs.length === 1 ? "Tomorrow's frog, waiting for you" : "Tomorrow's frogs, waiting for you"}
            </p>
            <ol className="mt-1 space-y-0.5">
              {frogs.map((title, index) => (
                <li key={`${index}-${title}`} className="font-display text-title text-foreground">
                  {frogs.length > 1 && <span className="text-muted-foreground mr-2 font-sans text-label tabular-nums">{index + 1}</span>}
                  {title}
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <p className="text-muted-foreground text-body">
            Nothing else needs deciding tonight.
          </p>
        )}

        <form action={handOff}>
          <Button
            type="submit"
            size="lg"
            className={cn(
              "bg-rest text-rest-foreground hover:bg-rest/90 h-12 rounded-xl px-6",
            )}
          >
            <Moon className="size-4" aria-hidden />
            Start the recovery timer
          </Button>
        </form>

        <p className="text-muted-foreground text-label">
          It counts up, has no target, and stops when you say so. It gets logged
          exactly like work does.
        </p>
      </div>
    </Shell>
  );
}
