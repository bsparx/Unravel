"use client";

import { SectionTabs, useUrlTab, type TabDot } from "@/components/section-tabs";
import { SKILL_TABS, type SkillTab } from "@/lib/skill-tabs";
import type { SkillsView } from "@/lib/skills-data";

import { DevelopmentPanel } from "./development-panel";

const LABELS: Record<SkillTab, string> = {
  development: "Development",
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
};

/**
 * /skills: one tab per skill being cultivated, each with its own scene.
 * Development is the first; a new skill is a tab here, a key in
 * lib/skill-tabs.ts, and a panel.
 */
export function SkillsBoard({ initialTab, view }: { initialTab: SkillTab; view: SkillsView }) {
  const [tab, switchTab] = useUrlTab<SkillTab>(initialTab, SKILL_TABS);

  const doneToday: Record<SkillTab, boolean> = {
    development: view.development.tending.today,
  };

  return (
    <div>
      <div className="mb-8">
        <SectionTabs
          label="Skills"
          idPrefix="skills"
          tabs={SKILL_TABS}
          value={tab}
          onChange={switchTab}
          labels={LABELS}
          dots={DOT}
          doneToday={doneToday}
        />
      </div>

      <section id={`skills-${tab}`} role="tabpanel" aria-label={LABELS[tab]}>
        {tab === "development" && <DevelopmentPanel view={view.development} />}
      </section>
    </div>
  );
}
