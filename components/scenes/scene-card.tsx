"use client";

import { useState, type ComponentType } from "react";

import { InfoTip } from "@/components/info-tip";
import { GardenScene } from "@/components/meditation/garden-scene";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SCENES, sceneCaption, stageIdsAt, type SceneKey } from "@/lib/scenes";
import type { TendDay, Tending } from "@/lib/tending";
import { cn } from "@/lib/utils";

import { BalloonScene } from "./balloon-scene";
import { CourtyardScene } from "./courtyard-scene";
import { GroveScene } from "./grove-scene";
import { LibraryScene } from "./library-scene";
import { LighthouseScene } from "./lighthouse-scene";
import { OasisScene } from "./oasis-scene";
import { OrchardScene } from "./orchard-scene";
import { PondScene } from "./pond-scene";
import { RiverScene } from "./river-scene";
import type { SceneProps } from "./scene-frame";
import { StationScene } from "./station-scene";
import { StudyScene } from "./study-scene";
import { SummitScene } from "./summit-scene";
import { TownScene } from "./town-scene";
import { VillageScene } from "./village-scene";

export const SCENE_ART: Record<SceneKey, ComponentType<SceneProps>> = {
  prayer: TownScene,
  meditate: GardenScene,
  gratitude: VillageScene,
  dua: CourtyardScene,
  recitation: OasisScene,
  braindump: BalloonScene,
  journal: StudyScene,
  reading: LibraryScene,
  wishes: SummitScene,
  disputations: RiverScene,
  mantra: LighthouseScene,
  exercises: GroveScene,
  fasting: OrchardScene,
  development: StationScene,
  frog: PondScene,
};

/** Each practice's own colour for a day kept, as on its tab. */
const DAY_DOT: Record<SceneKey, string> = {
  prayer: "bg-[var(--town-lamp)]",
  gratitude: "bg-[var(--thanks-lantern)]",
  dua: "bg-[var(--dua-accent)]",
  recitation: "bg-[var(--oasis-water)]",
  braindump: "bg-[var(--balloon-env-1)]",
  journal: "bg-[var(--journal-dot)]",
  meditate: "bg-[var(--garden-light)]",
  reading: "bg-[var(--reading-dot)]",
  wishes: "bg-[var(--woop-wish)]",
  disputations: "bg-[var(--abcde-energization)]",
  mantra: "bg-[var(--mantra-dot)]",
  exercises: "bg-[var(--grove-dot)]",
  fasting: "bg-[var(--orchard-dot)]",
  development: "bg-[var(--station-dot)]",
  frog: "bg-[var(--pond-dot)]",
};

/**
 * A practice's scene, at the top of its tab: the place itself, a line on
 * where it stands and what today does for it, and the last two weeks.
 * When a save brings a new stage, it grows in.
 *
 * `note` says what a day held ("12 min", "20 pages"), for the tooltips.
 */
export function SceneCard({
  tab,
  tending,
  note,
  className,
}: {
  tab: SceneKey;
  tending: Tending;
  note?: (day: TendDay) => string | null;
  className?: string;
}) {
  const scene = SCENES[tab];
  const Art = SCENE_ART[tab];
  const caption = sceneCaption(scene, tending);

  // What just arrived: stages between the level last shown and this one.
  // Adjusted during render, not in an effect, so the new stage's first paint
  // is already the growing one.
  const [shown, setShown] = useState(tending.level);
  const [fresh, setFresh] = useState<string[]>([]);
  if (tending.level !== shown) {
    const before = new Set(stageIdsAt(scene, shown));
    setFresh(tending.level > shown ? stageIdsAt(scene, tending.level).filter((id) => !before.has(id)) : []);
    setShown(tending.level);
  }

  return (
    <section aria-label={scene.title} className={cn("space-y-3", className)}>
      <div className="relative aspect-[16/9] overflow-hidden rounded-2xl shadow-[0_24px_60px_-30px_rgba(30,20,70,0.55)] ring-1 ring-[var(--woop-glass-edge)] sm:aspect-[2/1] lg:aspect-[21/9]">
        <Art level={tending.level} fresh={fresh} />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-muted-foreground text-micro">{scene.title}</p>
          <p className="font-display flex items-center gap-1 text-xl leading-tight">
            {caption.title}
            <InfoTip term="scene" />
          </p>
          <p className="text-muted-foreground text-label">{caption.line}</p>
        </div>
        <DayStrip tab={tab} tending={tending} note={note} />
      </div>
    </section>
  );
}

/** The last two weeks, and today while it's still open. */
function DayStrip({
  tab,
  tending,
  note,
}: {
  tab: SceneKey;
  tending: Tending;
  note?: (day: TendDay) => string | null;
}) {
  const days = tending.today ? tending.window : [...tending.window, tending.todayDay];
  const text = (day: TendDay, isToday: boolean) => {
    const when = isToday ? "Today" : day.label;
    if (!day.done) {
      if (day.scheduled === false) return isToday ? "Today · rest day" : `${when} · rest day`;
      return isToday ? "Today · still open" : `${when} · missed`;
    }
    const extra = note?.(day);
    return extra ? `${when} · ${extra}` : `${when} · kept`;
  };

  return (
    <ol aria-label="The last two weeks" className="flex flex-wrap items-center gap-[3px] sm:gap-1.5">
      {days.map((day) => {
        const isToday = day.dateISO === tending.todayDay.dateISO;
        const isRest = !day.done && day.scheduled === false;
        const label = text(day, isToday);
        return (
          <li key={day.dateISO}>
            <Tooltip>
              <TooltipTrigger asChild>
                <span
                  tabIndex={0}
                  aria-label={label}
                  className={cn(
                    "focus-visible:ring-ring block size-3 rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none sm:size-4",
                    day.done
                      ? DAY_DOT[tab]
                      : isRest
                        ? "bg-muted-foreground/25 border-transparent"
                        : isToday
                          ? "border-foreground/50 border border-dashed"
                          : "border-border border bg-transparent",
                    isToday && "ring-foreground/30 ring-2 ring-offset-2 ring-offset-[var(--background)]",
                  )}
                />
              </TooltipTrigger>
              <TooltipContent side="top">{label}</TooltipContent>
            </Tooltip>
          </li>
        );
      })}
    </ol>
  );
}
