"use client";

import { useState } from "react";
import { Check } from "lucide-react";

import { Frog } from "@/app/(focus)/_components/frog";
import { FrogChooser } from "@/components/frogs/frog-chooser";
import { FrogList } from "@/components/frogs/frog-list";
import { InfoTip } from "@/components/info-tip";
import { Button } from "@/components/ui/button";
import { frogNoun, frogProgress } from "@/lib/frogs";
import type { FrogDay } from "@/lib/frogs-data";
import { cn } from "@/lib/utils";

/**
 * The day list's first word: today's frogs, before anything else on it.
 * Once they're all eaten it shrinks to a line, and the rest of the day is
 * the rest of the day. With none chosen it's only a quiet way to choose.
 */
export function FrogsFirst({ day, count, className }: { day: FrogDay; count: number; className?: string }) {
  const [choosing, setChoosing] = useState(false);
  const { frogs } = day;
  const allEaten = frogs.length > 0 && frogs.every((frog) => frog.eaten);
  const noun = frogNoun(count);

  return (
    <section aria-label={`Today's ${noun}`} className={cn("mb-6", className)}>
      {frogs.length === 0 ? (
        <button
          type="button"
          onClick={() => setChoosing(true)}
          className="border-border hover:border-primary/50 hover:bg-accent/25 focus-visible:ring-ring text-muted-foreground flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 border-dashed px-4 text-left text-label transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <Frog className="h-7 w-auto shrink-0 opacity-60" />
          {count === 1 ? "No frog chosen for today. Choose the one thing that matters most." : "No frogs chosen for today. Choose the things that matter most."}
        </button>
      ) : allEaten ? (
        <p className="text-accent-foreground flex min-h-11 items-center gap-2 px-1 text-label">
          <Check className="size-4" aria-hidden />
          {frogs.length === 1 ? `Today's frog is eaten: ${frogs[0].title}.` : "Today's frogs are eaten."} The rest of the day is yours.
        </p>
      ) : (
        <div className="bg-card rounded-2xl border border-[var(--card-edge)] p-4 shadow-[var(--card-shadow)] sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display flex items-center gap-1 text-title">
              {count === 1 ? "The frog first" : "Frogs first"}
              <InfoTip term="frog" />
            </h2>
            <span className="text-muted-foreground flex items-center gap-1 text-micro">
              {frogProgress(frogs)}
              <Button type="button" variant="ghost" size="sm" onClick={() => setChoosing(true)}>
                Change
              </Button>
            </span>
          </div>
          <FrogList day={day} count={Math.max(frogs.length, 1)} canEat />
        </div>
      )}
      <FrogChooser open={choosing} onOpenChange={setChoosing} day={day} count={count} />
    </section>
  );
}
