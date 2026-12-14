/**
 * The /skills tabs, in order: one per skill being cultivated. Development
 * (a little coding, or something new learned, every day) is the first;
 * Eating the Frog (the thing that matters most, done first) the second. More
 * join here as they're added.
 *
 * Its own plain module for the same reason as lib/mind-tabs.ts: the page (a
 * Server Component) and the board (a Client Component) both need the array.
 */
export const SKILL_TABS = ["development", "frog"] as const;
export type SkillTab = (typeof SKILL_TABS)[number];

export type SkillEnabled = Record<SkillTab, boolean>;

/** The Skills tabs that are switched on in Settings, in display order. */
export function enabledSkillTabs(enabled: SkillEnabled): SkillTab[] {
  return SKILL_TABS.filter((tab) => enabled[tab]);
}
