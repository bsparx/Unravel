"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";

import { Frog } from "@/app/(focus)/_components/frog";
import { eatFrog } from "@/app/actions/frogs";
import type { FrogDay, FrogItem } from "@/lib/frogs-data";
import { cn } from "@/lib/utils";

/**
 * A day's frogs, in the order to eat them. On today's list a to-do or a
 * habit ticks straight from here (the same writes as ticking it on /day); a
 * practice is eaten by doing it, so it links to its tab instead. Tomorrow's
 * list is only a plan, so nothing ticks.
 *
 * `onChoose` opens the chooser, from an empty place in the list.
 */
export function FrogList({
  day,
  count,
  canEat,
  onChoose,
  compact = false,
  className,
}: {
  day: FrogDay;
  count: number;
  canEat: boolean;
  onChoose?: () => void;
  /** Leave out the first steps: the card above already shows the one that matters. */
  compact?: boolean;
  className?: string;
}) {
  const [frogs, setEaten] = useOptimistic(day.frogs, (current, change: { key: string; eaten: boolean }) =>
    current.map((frog) => (frog.key === change.key ? { ...frog, eaten: change.eaten } : frog)),
  );
  const [, startTransition] = useTransition();
  // The first one still on the plate is the one to eat now.
  const next = frogs.find((frog) => !frog.eaten)?.key ?? null;

  const toggle = (frog: FrogItem) => {
    startTransition(async () => {
      setEaten({ key: frog.key, eaten: !frog.eaten });
      const result = await eatFrog({ taskId: frog.id, date: day.dateISO, eaten: !frog.eaten });
      if (!result.ok) toast.error(result.message);
      else if (!frog.eaten) toast.success(frogs.every((other) => other.key === frog.key || other.eaten) ? "Every frog eaten. The pond grows." : "Frog eaten.");
    });
  };

  const empty = Math.max(0, count - frogs.length);

  return (
    <ol className={cn("space-y-2", className)}>
      {frogs.map((frog, index) => (
        <li
          key={frog.key}
          className={cn(
            "flex items-start gap-3 rounded-2xl border px-3 py-3 transition-colors",
            frog.eaten ? "border-border/60 bg-muted/30" : frog.key === next && canEat ? "border-primary/40 bg-accent/30" : "border-border/80",
          )}
        >
          {canEat && frog.tickable ? (
            <button
              type="button"
              onClick={() => toggle(frog)}
              aria-pressed={frog.eaten}
              aria-label={frog.eaten ? `${frog.title}: eaten. Take it back` : `Eat ${frog.title}`}
              className={cn(
                "focus-visible:ring-ring -my-1.5 -ml-1.5 flex size-11 shrink-0 items-center justify-center rounded-full border-2 transition-colors focus-visible:ring-2 focus-visible:outline-none",
                frog.eaten ? "bg-primary border-primary text-primary-foreground" : "border-border hover:border-primary/60",
              )}
            >
              {frog.eaten ? <Check className="size-5" aria-hidden /> : <span className="text-muted-foreground text-label font-semibold tabular-nums">{index + 1}</span>}
            </button>
          ) : (
            <span
              className={cn(
                "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border-2",
                frog.eaten ? "bg-primary border-primary text-primary-foreground" : "border-border text-muted-foreground",
              )}
              aria-hidden
            >
              {frog.eaten ? <Check className="size-4" /> : <span className="text-label font-semibold tabular-nums">{index + 1}</span>}
            </span>
          )}

          <div className="min-w-0 flex-1 space-y-0.5">
            <p className={cn("text-body font-medium break-words", frog.eaten && "text-muted-foreground")}>
              {frog.title}
              {frog.eaten && <span className="sr-only"> (eaten)</span>}
            </p>
            <p className="text-muted-foreground text-micro">
              {count > 1 && index === 0 && !frog.eaten ? "Eat first · " : ""}
              {frog.detail}
            </p>
            {!frog.eaten && frog.firstStep && canEat && !compact && (
              <p className="text-label">
                <span className="text-accent-foreground font-semibold">Start with</span> {frog.firstStep}
              </p>
            )}
          </div>

          {canEat && !frog.eaten && (
            <Link
              href={frog.href}
              className="text-accent-foreground hover:text-foreground focus-visible:ring-ring -my-1 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2 text-label font-medium focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="hidden sm:inline">{frog.hrefLabel}</span>
              <span className="sm:hidden">{frog.kind === "practice" ? "Go" : "Start"}</span>
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </li>
      ))}

      {Array.from({ length: empty }, (_, index) => (
        <li key={`empty-${index}`}>
          <button
            type="button"
            onClick={onChoose}
            disabled={!onChoose}
            className="border-border hover:border-primary/50 hover:bg-accent/25 focus-visible:ring-ring text-muted-foreground flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 border-dashed px-3 text-left text-label transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <Frog className="h-7 w-auto shrink-0 opacity-50" />
            {frogs.length === 0 && index === 0 ? `Choose ${day.name.toLowerCase()}'s ${count === 1 ? "frog" : "frogs"}` : "Room for another frog"}
          </button>
        </li>
      ))}
    </ol>
  );
}
