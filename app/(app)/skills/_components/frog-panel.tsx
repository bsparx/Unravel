"use client";

import { useState } from "react";
import Link from "next/link";
import { Settings2 } from "lucide-react";

import { FrogChooser } from "@/components/frogs/frog-chooser";
import { FrogList } from "@/components/frogs/frog-list";
import { InfoTip } from "@/components/info-tip";
import { SceneCard } from "@/components/scenes/scene-card";
import { Button } from "@/components/ui/button";
import { countFrogs, frogNoun, frogProgress } from "@/lib/frogs";
import type { FrogDay, FrogView } from "@/lib/frogs-data";

/**
 * Eating the Frog: the thing that matters most, done first. The pond at the
 * top grows a stage for every day each frog is eaten; under it, today's
 * frogs to eat and tomorrow's to choose ahead.
 */
export function FrogPanel({ view }: { view: FrogView }) {
  const [choosing, setChoosing] = useState<"today" | "tomorrow" | null>(null);
  const day = choosing === "tomorrow" ? view.tomorrow : view.today;
  const noun = frogNoun(view.count);

  return (
    <div className="space-y-14">
      <SceneCard tab="frog" tending={view.tending} note={(entry) => view.dayNotes[entry.dateISO] ?? null} />

      <DayCard
        id="frog-today"
        title={`Today's ${noun}`}
        day={view.today}
        count={view.count}
        canEat
        line={
          view.today.frogs.length === 0
            ? view.count === 1
              ? "The one thing that matters most today, and probably the one you'd rather put off. Choose it, then eat it before anything else."
              : `Up to ${countFrogs(view.count)}: the things that matter most today. Eat them first, the ugliest before the rest, and only then everything else.`
            : `${frogProgress(view.today.frogs)}. ${view.today.frogs.every((frog) => frog.eaten) ? "The rest of the day is yours." : "Everything else waits until they're eaten."}`
        }
        onChoose={() => setChoosing("today")}
      />

      <DayCard
        id="frog-tomorrow"
        title={`Tomorrow's ${noun}`}
        day={view.tomorrow}
        count={view.count}
        canEat={false}
        line={
          view.atClose
            ? `Closing the day asks for ${view.count === 1 ? "it" : "them"}, or choose now while today is still in your head.`
            : "Choose ahead if you know, or leave it for the morning."
        }
        onChoose={() => setChoosing("tomorrow")}
      />

      <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-label">
        {view.count === 1 ? "One frog a day" : `${upper(countFrogs(view.count))} a day`}
        {view.atClose ? ", chosen when you close the day." : ", chosen on the day."}
        <Button asChild variant="link" size="sm" className="h-auto min-h-11 px-0">
          <Link href="/settings#frog">
            <Settings2 className="size-3.5" aria-hidden />
            Change in Settings
          </Link>
        </Button>
      </p>

      <FrogChooser open={choosing !== null} onOpenChange={(open) => !open && setChoosing(null)} day={day} count={view.count} />
    </div>
  );
}

function DayCard({
  id,
  title,
  day,
  count,
  canEat,
  line,
  onChoose,
}: {
  id: string;
  title: string;
  day: FrogDay;
  count: number;
  canEat: boolean;
  line: string;
  onChoose: () => void;
}) {
  return (
    <section aria-labelledby={id} className="bg-card border-border rounded-2xl border p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 id={id} className="font-display flex items-center gap-1 text-heading leading-tight">
            {title}
            <span className="text-muted-foreground ml-1 font-sans text-label font-normal">{day.label}</span>
            {canEat && <InfoTip term="frog" />}
          </h2>
          <p className="text-muted-foreground max-w-prose text-label">{line}</p>
        </div>
        <Button type="button" variant={day.frogs.length ? "outline" : "default"} onClick={onChoose} className="rounded-full">
          {day.frogs.length ? "Change" : `Choose ${count === 1 ? "the frog" : "the frogs"}`}
        </Button>
      </div>
      <FrogList day={day} count={count} canEat={canEat} onChoose={onChoose} />
    </section>
  );
}

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
