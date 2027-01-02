/**
 * Personal habit tierlist — pure domain rules, no React, no Prisma.
 *
 * Ranks every built-in practice across Mind, Heart, Body, Skills, and Close
 * the day from S tier down to F tier, regardless of whether a practice is
 * currently enabled in Settings. Anything not placed in S..F sits in Unset.
 *
 * Stored on `User.habitTierlist` as `{ S: [...], A: [...], ..., F: [...] }`.
 * Keeping only ranked tiers in JSON means null (the default for every user)
 * naturally places all habits in Unset, and any future built-in practice
 * appears in Unset automatically with no backfill.
 */

export const TIERS = ["S", "A", "B", "C", "D", "E", "F"] as const;
export type TierKey = (typeof TIERS)[number];
export type TierBucket = TierKey | "UNSET";

export type TierMeta = {
  key: TierKey;
  caption: string;
  description: string;
};

export const TIER_META: Record<TierKey, TierMeta> = {
  S: { key: "S", caption: "Essential", description: "Non-negotiable anchors" },
  A: { key: "A", caption: "Core", description: "High-impact daily pillars" },
  B: { key: "B", caption: "Strong", description: "Reliable value when kept" },
  C: { key: "C", caption: "Steady", description: "Good rhythm, flexible" },
  D: { key: "D", caption: "Light", description: "Helpful when energy allows" },
  E: { key: "E", caption: "Rare", description: "Occasional or seasonal" },
  F: { key: "F", caption: "Bench", description: "Lowest priority for now" },
};

export const TIERLIST_SECTIONS = ["mind", "heart", "body", "skills", "close"] as const;
export type TierlistSection = (typeof TIERLIST_SECTIONS)[number];

export const SECTION_LABELS: Record<TierlistSection, { short: string; full: string }> = {
  mind: { short: "Mind", full: "Mind" },
  heart: { short: "Heart", full: "Heart" },
  body: { short: "Body", full: "Body" },
  skills: { short: "Skills", full: "Skills" },
  close: { short: "Close", full: "Close the day" },
};

export type TierlistHabitDef = {
  id: TierlistHabitId;
  label: string;
  section: TierlistSection;
  summary: string;
  settingsKey:
    | "mindBrainDumpEnabled"
    | "mindJournalEnabled"
    | "mindMeditationEnabled"
    | "mindReadingEnabled"
    | "mindWoopEnabled"
    | "mindDisputationEnabled"
    | "mindMantraEnabled"
    | "prayerRemindersEnabled"
    | "mindGratitudeEnabled"
    | "mindDuaEnabled"
    | "heartRecitationEnabled"
    | "bodyExercisesEnabled"
    | "bodyFastingEnabled"
    | "bodyMedicinesEnabled"
    | "skillDevelopmentEnabled"
    | "skillFrogEnabled"
    | "skillCookingEnabled"
    | "endingSummaryEnabled";
};

export const TIERLIST_HABITS = [
  // Mind
  {
    id: "mind:braindump",
    label: "Brain dump",
    section: "mind",
    summary: "Empty your head onto paper or screen",
    settingsKey: "mindBrainDumpEnabled",
  },
  {
    id: "mind:journal",
    label: "Journal",
    section: "mind",
    summary: "Unedited daily notebook & starred insights",
    settingsKey: "mindJournalEnabled",
  },
  {
    id: "mind:meditate",
    label: "Meditation",
    section: "mind",
    summary: "Breathing, dhikr, body scan & stillness",
    settingsKey: "mindMeditationEnabled",
  },
  {
    id: "mind:reading",
    label: "Reading",
    section: "mind",
    summary: "Books on your shelf & reading notes",
    settingsKey: "mindReadingEnabled",
  },
  {
    id: "mind:wishes",
    label: "Wishes (WOOP)",
    section: "mind",
    summary: "Wish, outcome, obstacle & plan",
    settingsKey: "mindWoopEnabled",
  },
  {
    id: "mind:disputations",
    label: "Disputations (ABCDE)",
    section: "mind",
    summary: "Argue back against gloomy thoughts",
    settingsKey: "mindDisputationEnabled",
  },
  {
    id: "mind:mantra",
    label: "Mantra",
    section: "mind",
    summary: "Grounding sentences typed out slowly",
    settingsKey: "mindMantraEnabled",
  },

  // Heart
  {
    id: "heart:prayer",
    label: "The five daily prayers",
    section: "heart",
    summary: "Fajr, Zuhr, Asr, Maghrib & Isha",
    settingsKey: "prayerRemindersEnabled",
  },
  {
    id: "heart:gratitude",
    label: "Gratitude",
    section: "heart",
    summary: "A daily page of what was good",
    settingsKey: "mindGratitudeEnabled",
  },
  {
    id: "heart:dua",
    label: "Du'a",
    section: "heart",
    summary: "Daily supplications in English prompts",
    settingsKey: "mindDuaEnabled",
  },
  {
    id: "heart:recitation",
    label: "Daily recitation",
    section: "heart",
    summary: "Quran, remembrance & Prophetic du'as",
    settingsKey: "heartRecitationEnabled",
  },

  // Body
  {
    id: "body:exercises",
    label: "Exercises",
    section: "body",
    summary: "Corrective yoga & dumbbell routine",
    settingsKey: "bodyExercisesEnabled",
  },
  {
    id: "body:fasting",
    label: "Fasting",
    section: "body",
    summary: "Intermittent or Islamic fasting",
    settingsKey: "bodyFastingEnabled",
  },
  {
    id: "body:medicines",
    label: "Medicines",
    section: "body",
    summary: "Daily prescribed medicine checklist",
    settingsKey: "bodyMedicinesEnabled",
  },

  // Skills
  {
    id: "skills:development",
    label: "Development",
    section: "skills",
    summary: "Daily coding & language roadmaps",
    settingsKey: "skillDevelopmentEnabled",
  },
  {
    id: "skills:frog",
    label: "Eating the Frog",
    section: "skills",
    summary: "What matters most, done first",
    settingsKey: "skillFrogEnabled",
  },
  {
    id: "skills:cooking",
    label: "Cooking",
    section: "skills",
    summary: "Your personal recipe book",
    settingsKey: "skillCookingEnabled",
  },

  // Close the day
  {
    id: "close:ending-summary",
    label: "Ending summary",
    section: "close",
    summary: "Evening review & reflection notes",
    settingsKey: "endingSummaryEnabled",
  },
] as const;

export type TierlistHabitId = (typeof TIERLIST_HABITS)[number]["id"];

export const TIERLIST_HABIT_IDS: readonly TierlistHabitId[] = TIERLIST_HABITS.map(
  (habit) => habit.id,
);

const HABIT_ID_SET = new Set<string>(TIERLIST_HABIT_IDS);

export const HABIT_BY_ID: Record<TierlistHabitId, (typeof TIERLIST_HABITS)[number]> =
  Object.fromEntries(TIERLIST_HABITS.map((habit) => [habit.id, habit])) as Record<
    TierlistHabitId,
    (typeof TIERLIST_HABITS)[number]
  >;

export function isTierlistHabitId(value: unknown): value is TierlistHabitId {
  return typeof value === "string" && HABIT_ID_SET.has(value);
}

export function isTierKey(value: unknown): value is TierKey {
  return typeof value === "string" && (TIERS as readonly string[]).includes(value);
}

export type TierlistState = Record<TierKey, TierlistHabitId[]>;

export function emptyTierlist(): TierlistState {
  return {
    S: [],
    A: [],
    B: [],
    C: [],
    D: [],
    E: [],
    F: [],
  };
}

/**
 * Read a stored `User.habitTierlist` JSON value defensively.
 * Unknown IDs are ignored, duplicates across tiers are dropped (first tier
 * in S -> F order wins), and null/malformed input returns an empty board
 * where every habit starts in Unset.
 */
export function normalizeTierlist(raw: unknown): TierlistState {
  const result = emptyTierlist();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return result;

  const record = raw as Record<string, unknown>;
  const seen = new Set<TierlistHabitId>();

  for (const tier of TIERS) {
    const list = record[tier];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!isTierlistHabitId(item) || seen.has(item)) continue;
      seen.add(item);
      result[tier].push(item);
    }
  }

  return result;
}

/** Habits not placed into any S..F tier, in canonical section order. */
export function unsetHabits(state: TierlistState): TierlistHabitId[] {
  const placed = new Set<TierlistHabitId>();
  for (const tier of TIERS) {
    for (const id of state[tier]) placed.add(id);
  }
  return TIERLIST_HABIT_IDS.filter((id) => !placed.has(id));
}

/** Which tier a habit currently sits in, or "UNSET". */
export function tierOfHabit(state: TierlistState, id: TierlistHabitId): TierBucket {
  for (const tier of TIERS) {
    if (state[tier].includes(id)) return tier;
  }
  return "UNSET";
}

/** Total habits assigned to S..F. */
export function rankedCount(state: TierlistState): number {
  let count = 0;
  for (const tier of TIERS) count += state[tier].length;
  return count;
}

/**
 * Move `id` to `target` ("S".."F" or "UNSET"), optionally at an exact index
 * within the target tier. Pure and immutable.
 */
export function placeHabit(
  state: TierlistState,
  id: TierlistHabitId,
  target: TierBucket,
  atIndex?: number,
): TierlistState {
  const next = emptyTierlist();
  for (const tier of TIERS) {
    next[tier] = state[tier].filter((existing) => existing !== id);
  }

  if (target === "UNSET") return next;

  const lane = next[target];
  const index =
    typeof atIndex === "number"
      ? Math.max(0, Math.min(atIndex, lane.length))
      : lane.length;
  lane.splice(index, 0, id);
  return next;
}

/** Move a ranked habit one position earlier (-1) or later (+1) inside its tier. */
export function nudgeHabit(
  state: TierlistState,
  id: TierlistHabitId,
  delta: -1 | 1,
): TierlistState {
  const bucket = tierOfHabit(state, id);
  if (bucket === "UNSET") return state;
  const lane = state[bucket];
  const index = lane.indexOf(id);
  if (index === -1) return state;
  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= lane.length) return state;
  return placeHabit(state, id, bucket, targetIndex);
}

/** Structural equality check across every tier and order within each tier. */
export function tierlistsEqual(a: TierlistState, b: TierlistState): boolean {
  for (const tier of TIERS) {
    const left = a[tier];
    const right = b[tier];
    if (left.length !== right.length) return false;
    for (let i = 0; i < left.length; i += 1) {
      if (left[i] !== right[i]) return false;
    }
  }
  return true;
}

/** Extract each built-in habit's current enabled boolean from a User record. */
export function tierlistEnabledMap(
  user: Record<TierlistHabitDef["settingsKey"], boolean>,
): Record<TierlistHabitId, boolean> {
  return Object.fromEntries(
    TIERLIST_HABITS.map((habit) => [habit.id, Boolean(user[habit.settingsKey])]),
  ) as Record<TierlistHabitId, boolean>;
}
