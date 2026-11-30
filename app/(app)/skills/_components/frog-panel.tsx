"use client";

import { useState } from "react";
import Link from "next/link";
import { Settings2 } from "lucide-react";

import { FrogChooser } from "@/components/frogs/frog-chooser";
import { FrogList } from "@/components/frogs/frog-list";
import { InfoTip } from "@/components/info-tip";
import { SceneCard } from "@/components/scenes/scene-card";
import { Button } from "@/components/ui/button";
import { frogNoun, frogProgress } from "@/lib/frogs";
import type { FrogDay, FrogView } from "@/lib/frogs-data";

/**
 * Eating the Frog: the thing that matters most, done first. The pond at the
 * top grows a stage for every day each frog is eaten; under it, today's
 * frogs to eat and tomorrow's to choose ahead. A day holds as many frogs as
 * you drag onto its pond, in the order you put them there.
 */
export function FrogPanel({ view }: { view: FrogView }) {
  const [choosing, setChoosing] = useState<"today" | "tomorrow" | null>(null);
  const day = choosing === "tomorrow" ? view.tomorrow : view.today;
  const today = view.today.frogs;

  return (
    <div className="space-y-14">
      <SceneCard tab="frog" tending={view.tending} note={(entry) => view.dayNotes[entry.dateISO] ?? null} />

      <DayCard
        id="frog-today"
        title={`Today's ${frogNoun(Math.max(1, today.length))}`}
        day={view.today}
        canEat
        line={
          today.length === 0
            ? "What matters most today, and probably what you'd rather put off. Choose one frog, or as many as the day needs, and eat them before anything else."
            : `${frogProgress(today)}. ${today.every((frog) => frog.eaten) ? "The rest of the day is yours." : today.length === 1 ? "Everything else waits until it's eaten." : "Everything else waits until they're eaten."}`
        }
        onChoose={() => setChoosing("today")}
      />

      <DayCard
        id="frog-tomorrow"
        title={`Tomorrow's ${frogNoun(Math.max(1, view.tomorrow.frogs.length))}`}
        day={view.tomorrow}
        canEat={false}
        line={
          view.atClose
            ? "Closing the day asks for them, or choose now while today is still in your head."
            : "Choose ahead if you know, or leave it for the morning."
        }
        onChoose={() => setChoosing("tomorrow")}
      />

      <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-label">
        {view.atClose ? "Tomorrow's frogs are chosen when you close the day." : "Frogs are chosen on the day."}
        <Button asChild variant="link" size="sm" className="h-auto min-h-11 px-0">
          <Link href="/settings#frog">
            <Settings2 className="size-3.5" aria-hidden />
            Change in Settings
          </Link>
        </Button>
      </p>

      <FrogChooser open={choosing !== null} onOpenChange={(open) => !open && setChoosing(null)} day={day} />
    </div>
  );
}

function DayCard({
  id,
  title,
  day,
  canEat,
  line,
  onChoose,
}: {
  id: string;
  title: string;
  day: FrogDay;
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
          {day.frogs.length ? "Change" : "Choose"}
        </Button>
      </div>
      <FrogList day={day} canEat={canEat} onChoose={onChoose} />
    </section>
  );
}
