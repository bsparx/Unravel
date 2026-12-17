"use client";

import {
  OffDayBanner,
  OffDayTabsMenu,
  RestDayCard,
  useUrlTab,
} from "@/components/section-tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { FastingView } from "@/lib/body-data";
import type { BodyTab } from "@/lib/body-tabs";
import type { MedicinesView } from "@/lib/medicines-data";
import { cn } from "@/lib/utils";

import type { ExercisesData } from "../page";
import { ExercisesView } from "./exercises-view";
import { FastingPanel } from "./fasting-panel";
import { MedicinesPanel } from "./medicines-panel";

const LABELS: Record<BodyTab, string> = {
  exercises: "Exercises",
  fasting: "Fasting",
  medicines: "Medicines",
};

const DOT_COLOURS: Record<BodyTab, string> = {
  exercises: "bg-[var(--grove-dot)]",
  fasting: "bg-[var(--orchard-dot)]",
  medicines: "bg-[var(--grove-dot)]",
};

/**
 * /body: exercises and fasting behind one switch each. The tab lives in the
 * URL so a reload lands where you were; native history keeps it a URL
 * change, not a server round trip.
 */
export function BodyBoard({
  initialTab,
  activeTabs,
  offDayTabs,
  scheduleLabels,
  exercises,
  fasting,
  medicines,
}: {
  initialTab: BodyTab | null;
  activeTabs: BodyTab[];
  offDayTabs: BodyTab[];
  scheduleLabels: Record<BodyTab, string>;
  exercises: ExercisesData | null;
  fasting: FastingView | null;
  medicines: MedicinesView | null;
}) {
  const [tab, switchTab] = useUrlTab<BodyTab>(initialTab, activeTabs);
  const isViewingOffDay = tab !== null && offDayTabs.includes(tab);
  const doneToday: Record<BodyTab, boolean> = {
    exercises: Boolean(exercises?.tending.today),
    fasting: Boolean(fasting?.tending.today),
    medicines: Boolean(medicines && medicines.totalDoses > 0 && medicines.remainingDoses === 0),
  };
  const showHeaderControls =
    activeTabs.length > 1 || (offDayTabs.length > 0 && (activeTabs.length > 0 || isViewingOffDay));

  return (
    <div>
      {showHeaderControls && (
        <div className="mb-10 flex flex-wrap items-center gap-3">
          {activeTabs.length > 0 && (
            <div role="tablist" aria-label="Body sections" className="border-border bg-muted/40 inline-flex rounded-full border p-1">
              {activeTabs.map((value) => {
                const selected = tab === value;
                const fastingRunning = value === "fasting" && Boolean(fasting?.open);
                const medicinesLeft =
                  value === "medicines" && medicines && medicines.remainingDoses > 0
                    ? medicines.remainingDoses
                    : 0;
                const done = doneToday[value];
                return (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`body-${value}`}
                    onClick={() => switchTab(value)}
                    className={cn(
                      "focus-visible:ring-ring inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-1.5 text-label font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none",
                      selected ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {LABELS[value]}
                    {fastingRunning ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="fast-pulse size-1.5 rounded-full bg-[var(--fast-ring)]">
                            <span className="sr-only">(a fast is running)</span>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">A fast is running</TooltipContent>
                      </Tooltip>
                    ) : medicinesLeft > 0 ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="bg-primary/15 text-primary inline-flex min-w-4 items-center justify-center rounded-full px-1 text-[11px] leading-4 font-semibold tabular-nums">
                            {medicinesLeft}
                            <span className="sr-only">
                              {" "}
                              {medicinesLeft === 1 ? "dose left today" : "doses left today"}
                            </span>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                          {medicinesLeft} {medicinesLeft === 1 ? "dose" : "doses"} left today
                        </TooltipContent>
                      </Tooltip>
                    ) : done ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className={cn("size-1.5 rounded-full", DOT_COLOURS[value])}>
                            <span className="sr-only">(done today)</span>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">
                          {value === "exercises"
                            ? "Exercise checked off today"
                            : value === "fasting"
                              ? "Fasted today"
                              : "All medicines taken today"}
                        </TooltipContent>
                      </Tooltip>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}

          <OffDayTabsMenu
            offDayTabs={offDayTabs}
            value={tab}
            onSelect={switchTab}
            labels={LABELS}
            scheduleLabels={scheduleLabels}
            doneToday={doneToday}
            dotColours={DOT_COLOURS}
          />
        </div>
      )}

      {tab === null ? (
        <RestDayCard
          sectionName="Body"
          settingsHash="body"
          offDayTabs={offDayTabs}
          labels={LABELS}
          scheduleLabels={scheduleLabels}
          doneToday={doneToday}
          onOpenTab={switchTab}
        />
      ) : (
        <section
          id={`body-${tab}`}
          role={activeTabs.length > 1 || offDayTabs.length > 0 ? "tabpanel" : undefined}
          aria-label={LABELS[tab]}
        >
          {isViewingOffDay && (
            <OffDayBanner
              practiceLabel={LABELS[tab]}
              scheduleLabel={scheduleLabels[tab]}
              settingsHash="body"
              hasActiveTabs={activeTabs.length > 0}
              onBackToToday={() => switchTab(activeTabs[0] ?? null)}
            />
          )}
          {tab === "exercises" && exercises && <ExercisesView {...exercises} />}
          {tab === "fasting" && fasting && <FastingPanel view={fasting} />}
          {tab === "medicines" && medicines && <MedicinesPanel view={medicines} />}
        </section>
      )}
    </div>
  );
}
