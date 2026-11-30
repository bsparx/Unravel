"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Moon } from "lucide-react";
import { toast } from "sonner";

import { eatFrog } from "@/app/actions/frogs";
import { FrogChooser } from "@/components/frogs/frog-chooser";
import { FrogList } from "@/components/frogs/frog-list";
import { InfoTip } from "@/components/info-tip";
import { Button } from "@/components/ui/button";
import { frogProgress } from "@/lib/frogs";
import type { FrogDay } from "@/lib/frogs-data";
import { RECOVERY_HREF } from "@/lib/timer-url";

import { FrogPondLazy } from "./frog-pond-lazy";

/**
 * Today's frogs, on the home screen. One card, one button: the frog to eat
 * now, its first step, and the way in. With more than one frog, the rest
 * wait in order underneath, so the next is always obvious.
 *
 * Everything the rest of the app can do is deliberately absent here: no
 * counts of overdue things, no calendar. That's all one tap away at /day.
 */
export function FrogsCard({ day, count }: { day: FrogDay; count: number }) {
  const [choosing, setChoosing] = useState(false);
  const [eating, startEating] = useTransition();
  const { frogs } = day;
  const allEaten = frogs.length > 0 && frogs.every((frog) => frog.eaten);
  const index = frogs.findIndex((frog) => !frog.eaten);
  const now = index >= 0 ? frogs[index] : frogs[0];
  const several = frogs.length > 1 || count > 1;

  return (
    <div className="w-full">
      <FrogPondLazy mood={allEaten ? "eaten" : "chosen"} />

      <p className="text-label text-muted-foreground mt-6 font-medium">
        {allEaten
          ? frogs.length === 1
            ? "Today's frog, eaten"
            : "Today's frogs, all eaten"
          : frogs.length === 1
            ? "Today, the frog is"
            : `Frog ${index + 1} of ${frogs.length}`}
        <InfoTip term="frog" className="ml-1.5" />
      </p>

      {allEaten ? (
        <>
          <h1 className="font-display mt-3 text-[1.625rem] leading-snug text-balance">
            {frogs.length === 1 ? now.title : "Every frog is eaten."}
          </h1>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <p className="text-accent-foreground inline-flex items-center gap-2 text-body">
              <Check className="size-4" aria-hidden />
              {frogs.length === 1 ? "That was the frog." : "Those were the frogs."} Nothing else is required.
            </p>
            <Button asChild variant="outline">
              <Link href={RECOVERY_HREF}>
                <Moon className="size-4" aria-hidden />
                Take some recovery
              </Link>
            </Button>
          </div>
        </>
      ) : (
        <>
          <h1 className="font-display mt-3 text-[1.625rem] leading-snug text-balance">{now.title}</h1>
          {now.detail && <p className="text-muted-foreground mt-2 text-body">{now.detail}</p>}

          {now.firstStep && (
            // The frog, reduced to the one move: the only line on the page
            // that names something you could do in the next two minutes.
            <div className="border-primary/40 bg-accent/40 mt-6 rounded-lg border-l-2 py-3 pr-4 pl-4">
              <p className="text-label text-accent-foreground font-semibold">Start with</p>
              <p className="mt-1 text-title">{now.firstStep}</p>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link href={now.href}>{now.kind === "practice" ? now.hrefLabel : "Eat the frog"}</Link>
            </Button>
            {!several && now.tickable && (
              <Button
                type="button"
                variant="outline"
                disabled={eating}
                onClick={() =>
                  startEating(async () => {
                    const result = await eatFrog({ taskId: now.id, date: day.dateISO, eaten: true });
                    if (!result.ok) toast.error(result.message);
                  })
                }
              >
                <Check className="size-4" aria-hidden />
                Mark it eaten
              </Button>
            )}
            <Button type="button" variant="ghost" size="sm" onClick={() => setChoosing(true)}>
              {several ? "Change the frogs" : "Something else"}
            </Button>
          </div>
        </>
      )}

      {several && (
        <section aria-label="Today's frogs" className="border-border/70 mt-8 border-t pt-6">
          <p className="text-muted-foreground mb-3 text-label">{frogProgress(frogs)}</p>
          <FrogList day={day} count={count} canEat compact onChoose={() => setChoosing(true)} />
        </section>
      )}

      <FrogChooser open={choosing} onOpenChange={setChoosing} day={day} count={count} />
    </div>
  );
}
