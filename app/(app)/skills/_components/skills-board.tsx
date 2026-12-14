"use client";

import {
  OffDayBanner,
  OffDayTabsMenu,
  RestDayCard,
  SectionTabs,
  useUrlTab,
  type TabDot,
} from "@/components/section-tabs";
import type { SkillTab } from "@/lib/skill-tabs";
import type { SkillsView } from "@/lib/skills-data";

import { DevelopmentPanel } from "./development-panel";
import { FrogPanel } from "./frog-panel";

const LABELS: Record<SkillTab, string> = {
  development: "Development",
  frog: "Eating the Frog",
};

// What each tab's dot says, done or not yet.
const DOT: Record<SkillTab, TabDot> = {
  development: {
    colour: "bg-[var(--station-dot)]",
    done: "You've noted something today",
    not: "Nothing noted yet today",
    srDone: "(noted today)",
    srNot: "(not yet today)",
  },
  frog: {
    colour: "bg-[var(--pond-dot)]",
    done: "Every frog eaten today",
    not: "A frog still to eat",
    srDone: "(every frog eaten today)",
    srNot: "(not yet today)",
  },
};

const DOT_COLOURS: Record<SkillTab, string> = {
  development: DOT.development.colour,
  frog: DOT.frog.colour,
};

/**
 * /skills: one tab per skill being cultivated, each with its own scene.
 * Development is the first, Eating the Frog the second; a new skill is a
 * tab here, a key in lib/skill-tabs.ts, and a panel.
 */
export function SkillsBoard({
  initialTab,
  activeTabs,
  offDayTabs,
  view,
}: {
  initialTab: SkillTab | null;
  activeTabs: SkillTab[];
  offDayTabs: SkillTab[];
  view: SkillsView;
}) {
  const [tab, switchTab] = useUrlTab<SkillTab>(initialTab, activeTabs);
  const isViewingOffDay = tab !== null && offDayTabs.includes(tab);

  const doneToday: Record<SkillTab, boolean> = {
    development: view.development.tending.today,
    frog: view.frog.tending.today,
  };

  return (
    <div>
      {(activeTabs.length > 0 || isViewingOffDay) && (
        <div className="mb-8 flex flex-wrap items-center gap-3">
          <SectionTabs
            label="Skills"
            idPrefix="skills"
            tabs={activeTabs}
            value={tab}
            onChange={switchTab}
            labels={LABELS}
            dots={DOT}
            doneToday={doneToday}
          />
          <OffDayTabsMenu
            offDayTabs={offDayTabs}
            value={tab}
            onSelect={switchTab}
            labels={LABELS}
            scheduleLabels={view.scheduleLabels}
            doneToday={doneToday}
            dotColours={DOT_COLOURS}
          />
        </div>
      )}

      {tab === null ? (
        <RestDayCard
          sectionName="Skills"
          settingsHash="skills"
          offDayTabs={offDayTabs}
          labels={LABELS}
          scheduleLabels={view.scheduleLabels}
          doneToday={doneToday}
          onOpenTab={switchTab}
        />
      ) : (
        <section id={`skills-${tab}`} role="tabpanel" aria-label={LABELS[tab]}>
          {isViewingOffDay && (
            <OffDayBanner
              practiceLabel={LABELS[tab]}
              scheduleLabel={view.scheduleLabels[tab]}
              settingsHash="skills"
              hasActiveTabs={activeTabs.length > 0}
              onBackToToday={() => switchTab(activeTabs[0] ?? null)}
            />
          )}
          {tab === "development" && <DevelopmentPanel view={view.development} />}
          {tab === "frog" && <FrogPanel view={view.frog} />}
        </section>
      )}
    </div>
  );
}
