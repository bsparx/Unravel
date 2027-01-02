/**
 * Eating the Frog: pure rules, no Prisma, no React.
 *
 * From Brian Tracy's "Eat That Frog", after Mark Twain: if the first thing
 * you do each morning is eat a live frog, nothing worse can happen to you the
 * rest of the day. A frog is the thing that matters most, and usually the one
 * you'd rather put off. A day holds as many as you put on the pond when you
 * choose them, in that order: with two, eat the first, then the second, and
 * only then everything else.
 *
 * A frog is a to-do, a habit, or a practice from Mind, Heart, Body or Skills.
 * Whether it's eaten is read from the thing itself, never stored: the to-do
 * completed, the habit's day done, the practice done that day. So ticking it
 * on /day, finishing a sitting on /mind or writing a note on /skills all eat
 * the frog.
 *
 * The pond (lib/scenes.ts) is kept by the same sixty-stage rule as every
 * other scene (lib/tending.ts): a day counts when it had at least one frog
 * and every frog was eaten. A day with no frog chosen, or one left uneaten,
 * is a missed day.
 */

import { BODY_PRACTICE_TABS, type BodyPracticeTab } from "@/lib/body-tabs";
import { HEART_TABS, type HeartTab } from "@/lib/heart-tabs";
import { MIND_TABS, type MindTab } from "@/lib/mind-tabs";

/**
 * The most frogs one day can hold. Not a target: the chooser takes as many as
 * you put on the pond, and stops here only so no request can carry hundreds.
 */
export const MAX_FROGS = 20;

/** A practice that can be a frog: every scene but the pond itself. */
export type FrogPractice = MindTab | HeartTab | BodyPracticeTab | "development";

export const FROG_PRACTICES: readonly FrogPractice[] = [
  ...HEART_TABS,
  ...MIND_TABS,
  ...BODY_PRACTICE_TABS,
  "development",
];

export function isFrogPractice(value: unknown): value is FrogPractice {
  return typeof value === "string" && (FROG_PRACTICES as readonly string[]).includes(value);
}

export type PracticeSection = "Mind" | "Heart" | "Body" | "Skills";

/** What a practice frog is called, where it lives, and where you go to do it. */
export const PRACTICE_INFO: Record<FrogPractice, { label: string; section: PracticeSection; href: string }> = {
  prayer: { label: "The five prayers", section: "Heart", href: "/heart?tab=prayer" },
  gratitude: { label: "Gratitude", section: "Heart", href: "/heart?tab=gratitude" },
  dua: { label: "Du'a", section: "Heart", href: "/heart?tab=dua" },
  recitation: { label: "Daily recitation", section: "Heart", href: "/heart?tab=recitation" },
  braindump: { label: "Brain dump", section: "Mind", href: "/mind?tab=braindump" },
  journal: { label: "Journal", section: "Mind", href: "/mind?tab=journal" },
  meditate: { label: "Meditate", section: "Mind", href: "/mind?tab=meditate" },
  reading: { label: "Reading", section: "Mind", href: "/mind?tab=reading" },
  wishes: { label: "Rehearse a wish", section: "Mind", href: "/mind?tab=wishes" },
  disputations: { label: "Dispute a thought", section: "Mind", href: "/mind?tab=disputations" },
  mantra: { label: "Mantra", section: "Mind", href: "/mind?tab=mantra" },
  exercises: { label: "Exercises", section: "Body", href: "/body?tab=exercises" },
  fasting: { label: "Fasting", section: "Body", href: "/body?tab=fasting" },
  development: { label: "Development", section: "Skills", href: "/skills?tab=development" },
};

/**
 * A frog as the chooser hands it over: an existing task, a practice, or a new
 * to-do typed into the chooser (created when the frogs are saved).
 */
export type FrogRef =
  | { kind: "task"; id: string }
  | { kind: "practice"; id: FrogPractice }
  | { kind: "new"; title: string };

/** "task:abc", "practice:meditate": one key per thing, for lists and dedupe. */
export function frogKey(ref: { kind: "task"; id: string } | { kind: "practice"; id: string }): string {
  return `${ref.kind}:${ref.id}`;
}

/**
 * The pond after a drop: `item` goes on pad `at` (the end when `at` is null
 * or past the last pad), and the pads from there on move down one. A thing
 * already on the pond moves rather than doubling up, and nothing is pushed
 * off: a pond holding MAX_FROGS takes no new frog.
 */
export function placeOnPond<T extends { key: string }>(pond: readonly T[], item: T, at: number | null): T[] {
  const rest = pond.filter((other) => other.key !== item.key);
  if (rest.length >= MAX_FROGS) return [...pond];
  const index = at === null ? rest.length : Math.max(0, Math.min(at, rest.length));
  return [...rest.slice(0, index), item, ...rest.slice(index)];
}

/** Whether a day with these frogs counts: at least one, and every one eaten. */
export function frogDayKept(frogs: readonly { eaten: boolean }[]): boolean {
  return frogs.length > 0 && frogs.every((frog) => frog.eaten);
}

const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** "one frog", "two frogs". */
export function countFrogs(n: number): string {
  const word = NUMBER_WORDS[n] ?? String(n);
  return `${word} ${n === 1 ? "frog" : "frogs"}`;
}

/** "frog" or "frogs", for headings that say "Today's frog". */
export function frogNoun(n: number): string {
  return n === 1 ? "frog" : "frogs";
}

/**
 * Where a set of frogs stands, in a line: "Two frogs left", "One eaten, one
 * to go", "Both eaten". Plain, never a scolding.
 */
export function frogProgress(frogs: readonly { eaten: boolean }[]): string {
  const total = frogs.length;
  const eaten = frogs.filter((frog) => frog.eaten).length;
  if (total === 0) return "No frog chosen yet";
  if (eaten === total) return total === 1 ? "Eaten" : total === 2 ? "Both eaten" : `All ${NUMBER_WORDS[total] ?? total} eaten`;
  if (eaten === 0) return total === 1 ? "Still on the plate" : `${upper(NUMBER_WORDS[total] ?? String(total))} frogs to eat`;
  return `${upper(NUMBER_WORDS[eaten] ?? String(eaten))} eaten, ${NUMBER_WORDS[total - eaten] ?? total - eaten} to go`;
}

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
