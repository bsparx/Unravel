/**
 * The /skills tabs, in order: one per skill being cultivated. Development
 * (a little coding, or something new learned, every day) is the first;
 * Eating the Frog (the thing that matters most, done first) the second.
 * Cooking joins them as a recipe book rather than a daily practice: it has
 * no schedule, scene or tending, and is always open while switched on.
 *
 * Its own plain module for the same reason as lib/mind-tabs.ts: the page (a
 * Server Component) and the board (a Client Component) both need the array.
 */
export const SKILL_TABS = ["development", "frog"] as const;
export type SkillTab = (typeof SKILL_TABS)[number];

export type SkillEnabled = Record<SkillTab, boolean>;

/** Every tab the Skills board can show, in display order. */
export const SKILL_BOARD_TABS = ["development", "frog", "cooking"] as const;
export type SkillBoardTab = (typeof SKILL_BOARD_TABS)[number];

/** The switchable skills, including Cooking's recipe book. */
export type SkillToggles = SkillEnabled & { cooking: boolean };

/** The Skills tabs that are switched on in Settings, in display order. */
export function enabledSkillTabs(enabled: SkillEnabled): SkillTab[] {
  return SKILL_TABS.filter((tab) => enabled[tab]);
}

/** Every board tab that is switched on in Settings, in display order. */
export function enabledSkillBoardTabs(enabled: SkillToggles): SkillBoardTab[] {
  return SKILL_BOARD_TABS.filter((tab) => enabled[tab]);
}
