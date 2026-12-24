"use client";

import {
  OffDayBanner,
  OffDayTabsMenu,
  RestDayCard,
  SectionTabs,
  useUrlTab,
  type TabDot,
} from "@/components/section-tabs";
import type { SkillBoardTab } from "@/lib/skill-tabs";
import type { SkillsView } from "@/lib/skills-data";

import { CookingPanel } from "./cooking-panel";
import { DevelopmentPanel } from "./development-panel";
import { FrogPanel } from "./frog-panel";

const LABELS: Record<SkillBoardTab, string> = {
  development: "Development",
  frog: "Eating the Frog",
  cooking: "Cooking",
};

// What each tab's dot says, done or not yet. Cooking is a recipe book rather
// than a daily practice, so it carries no dot.
const DEV_DOT: TabDot = {
  colour: "bg-[var(--station-dot)]",
  done: "You've noted something today",
  not: "Nothing noted yet today",
  srDone: "(noted today)",
  srNot: "(not yet today)",
};

const FROG_DOT: TabDot = {
  colour: "bg-[var(--pond-dot)]",
  done: "Every frog eaten today",
  not: "A frog still to eat",
  srDone: "(every frog eaten today)",
  srNot: "(not yet today)",
};

const DOT: Partial<Record<SkillBoardTab, TabDot>> = {
  development: DEV_DOT,
  frog: FROG_DOT,
};

const DOT_COLOURS: Partial<Record<SkillBoardTab, string>> = {
  development: DEV_DOT.colour,
  frog: FROG_DOT.colour,
};

/**
 * /skills: one tab per skill being cultivated. Development and Eating the
 * Frog each keep a scene and a daily practice; Cooking is a recipe book that
 * is always open while switched on. A new skill is a tab here, a key in
 * lib/skill-tabs.ts, and a panel.
 */
export function SkillsBoard({
  initialTab,
  activeTabs,
  offDayTabs,
  view,
}: {
  initialTab: SkillBoardTab | null;
  activeTabs: SkillBoardTab[];
  offDayTabs: SkillBoardTab[];
  view: SkillsView;
}) {
  const [tab, switchTab] = useUrlTab<SkillBoardTab>(initialTab, activeTabs);
  const isViewingOffDay = tab !== null && offDayTabs.includes(tab);

  const doneToday: Record<SkillBoardTab, boolean> = {
    development: view.development.tending.today,
    frog: view.frog.tending.today,
    cooking: false,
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
          {tab === "cooking" && <CookingPanel view={view.cooking} />}
        </section>
      )}
    </div>
  );
}
