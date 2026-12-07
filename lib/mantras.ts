/**
 * Daily mantra: the shared catalogue across all users, the set cleaner, and
 * character-by-character typing evaluation.
 *
 * Plain module (no Prisma, no server-only), so the server page, the typing
 * session, the customizer and the logic check all agree.
 *
 * Sentences are deliberately grounded, honest and quiet rather than forced
 * cheerfulness — written for days when you feel behind, heavy, or convinced
 * you will not amount to much, as well as ordinary mornings when you just
 * want to steady your footing.
 */

import { MANTRA_MAX_ITEMS } from "./mantra-limits";

export { MANTRA_MAX_ITEMS, MANTRA_TEXT_MAX, MANTRA_TEXT_MIN } from "./mantra-limits";

export type MantraGroup = "behind" | "heavy" | "worth" | "steady" | "trust" | "quran" | "hadith";

export type SharedMantra = {
  id: string;
  group: MantraGroup;
  text: string;
  /** Surah & ayah or Sahih collection & number, for Quran and Hadith entries. */
  ref?: string;
};

export const MANTRA_GROUPS: readonly { id: MantraGroup; title: string; shortTitle: string }[] = [
  { id: "behind", title: "When you feel behind", shortTitle: "Feeling behind" },
  { id: "heavy", title: "When it feels dark", shortTitle: "Heavy days" },
  { id: "worth", title: "Quiet self-worth", shortTitle: "Self-worth" },
  { id: "steady", title: "Steadiness & focus", shortTitle: "Steadiness" },
  { id: "trust", title: "Trust & patience", shortTitle: "Trust" },
  { id: "quran", title: "From the Quran", shortTitle: "Quran" },
  { id: "hadith", title: "From Sahih Hadith", shortTitle: "Sahih Hadith" },
];

export const MANTRAS: readonly SharedMantra[] = [
  // ---------------------------------------------------------------- Feeling behind
  {
    id: "not-behind",
    group: "behind",
    text: "I am not behind. My timeline is my own, and my story is still being written.",
  },
  {
    id: "starting-late",
    group: "behind",
    text: "Starting late is still starting, and the years ahead of me are not already spent.",
  },
  {
    id: "other-pace",
    group: "behind",
    text: "Other people's pace is not my measure. I only have to take my next honest step.",
  },
  {
    id: "nothing-wasted",
    group: "behind",
    text: "Nothing I lived through was wasted if it brings me here, still willing to try.",
  },
  {
    id: "late-bloom",
    group: "behind",
    text: "Many meaningful lives began later than planned. There is still time to build mine.",
  },
  {
    id: "move-from-here",
    group: "behind",
    text: "I do not have to catch up to anyone today. I only have to move forward from where I stand.",
  },

  // ---------------------------------------------------------------- When it feels dark
  {
    id: "weather-not-verdict",
    group: "heavy",
    text: "Feeling broken right now is weather, not a verdict on who I will become.",
  },
  {
    id: "not-prophecies",
    group: "heavy",
    text: "My darkest thoughts are symptoms of exhaustion, not prophecies about my future.",
  },
  {
    id: "survived-heavy",
    group: "heavy",
    text: "I have survived every heavy day that tried to convince me I would not make it.",
  },
  {
    id: "today-is-enough",
    group: "heavy",
    text: "I do not have to believe in the whole future today. Getting through today is enough.",
  },
  {
    id: "worth-not-cancelled",
    group: "heavy",
    text: "My worth is not cancelled by a bad season, a slow year, or the days I could barely move.",
  },
  {
    id: "still-capable",
    group: "heavy",
    text: "Even when I cannot see the path ahead, I am still capable of a life worth living.",
  },
  {
    id: "lies-in-absolutes",
    group: "heavy",
    text: "Depression speaks in absolutes. Never and nothing are feelings, not facts.",
  },

  // ---------------------------------------------------------------- Quiet self-worth
  {
    id: "not-finished-failure",
    group: "worth",
    text: "I am not a finished failure. I am a person still in progress, and I am allowed to grow.",
  },
  {
    id: "quiet-effort",
    group: "worth",
    text: "Small, quiet effort repeated over time builds things that once felt impossible.",
  },
  {
    id: "action-before-belief",
    group: "worth",
    text: "I do not need to feel confident to begin. Action comes first, and belief follows.",
  },
  {
    id: "allowed-good-life",
    group: "worth",
    text: "I am allowed to want a good life, even if I have stumbled on the way to it.",
  },
  {
    id: "past-not-lock",
    group: "worth",
    text: "Who I have been does not lock me out of who I can still become.",
  },
  {
    id: "gentle-and-steady",
    group: "worth",
    text: "I can be gentle with myself and still expect myself to keep showing up.",
  },

  // ---------------------------------------------------------------- Steadiness & focus
  {
    id: "tend-to-today",
    group: "steady",
    text: "I do not have to fix my entire life before tonight. I just have to tend to today.",
  },
  {
    id: "one-honest-hour",
    group: "steady",
    text: "One honest hour today matters more than a hundred perfect plans I never start.",
  },
  {
    id: "peace-here",
    group: "steady",
    text: "Peace does not wait until everything is solved. I can breathe right where I am.",
  },
  {
    id: "done-imperfectly",
    group: "steady",
    text: "Done imperfectly is still done, and showing up imperfectly still changes my life.",
  },
  {
    id: "progress-over-punishment",
    group: "steady",
    text: "I choose progress over punishment, and patience over giving up.",
  },

  // ---------------------------------------------------------------- Trust & patience
  {
    id: "delay-not-denial",
    group: "trust",
    text: "What is meant for me will not miss me, and delay is not denial.",
  },
  {
    id: "ease-after-hardship",
    group: "trust",
    text: "After hardship comes ease, even before I can see where the ease is coming from.",
  },
  {
    id: "effort-not-outcome",
    group: "trust",
    text: "I am asked to make the effort, not to carry the weight of every outcome alone.",
  },

  // ---------------------------------------------------------------- From the Quran (Saheeh International)
  {
    id: "quran-sharh",
    group: "quran",
    ref: "Ash-Sharh 94:5–6",
    text: "For indeed, with hardship will be ease. Indeed, with hardship will be ease.",
  },
  {
    id: "quran-baqarah-capacity",
    group: "quran",
    ref: "Al-Baqarah 2:286",
    text: "Allah does not charge a soul except with that within its capacity.",
  },
  {
    id: "quran-duha",
    group: "quran",
    ref: "Ad-Duha 93:3–4",
    text: "Your Lord has not taken leave of you, nor has He detested you. And the Hereafter is better for you than the first.",
  },
  {
    id: "quran-zumar-mercy",
    group: "quran",
    ref: "Az-Zumar 39:53",
    text: "Do not despair of the mercy of Allah. Indeed, Allah forgives all sins. Indeed, it is He who is the Forgiving, the Merciful.",
  },
  {
    id: "quran-talaq-rely",
    group: "quran",
    ref: "At-Talaq 65:3",
    text: "And whoever relies upon Allah, then He is sufficient for him. Indeed, Allah will accomplish His purpose.",
  },
  {
    id: "quran-baqarah-near",
    group: "quran",
    ref: "Al-Baqarah 2:186",
    text: "Indeed I am near. I respond to the invocation of the supplicant when he calls upon Me.",
  },
  {
    id: "quran-rad-hearts",
    group: "quran",
    ref: "Ar-Ra'd 13:28",
    text: "Unquestionably, by the remembrance of Allah hearts are assured.",
  },
  {
    id: "quran-yusuf-relief",
    group: "quran",
    ref: "Yusuf 12:87",
    text: "Despair not of relief from Allah.",
  },

  // ---------------------------------------------------------------- From Sahih Hadith (Bukhari & Muslim)
  {
    id: "hadith-think-of-me",
    group: "hadith",
    ref: "Sahih al-Bukhari 7405 · Sahih Muslim 2675",
    text: "I am as My servant thinks of Me, and I am with him when he remembers Me.",
  },
  {
    id: "hadith-walk-towards",
    group: "hadith",
    ref: "Sahih al-Bukhari 7405 · Sahih Muslim 2675",
    text: "If he draws near to Me by a handspan, I draw near to him by an arm's length; and if he walks towards Me, I rush towards him.",
  },
  {
    id: "hadith-mercy-wrath",
    group: "hadith",
    ref: "Sahih al-Bukhari 3194 · Sahih Muslim 2751",
    text: "Verily, My mercy prevails over My wrath.",
  },
  {
    id: "hadith-consistent-deeds",
    group: "hadith",
    ref: "Sahih al-Bukhari 6465 · Sahih Muslim 782",
    text: "The acts most pleasing to Allah are those which are done continuously, even if they are small.",
  },
  {
    id: "hadith-sorrow-expiates",
    group: "hadith",
    ref: "Sahih al-Bukhari 5641–5642",
    text: "No fatigue, nor disease, nor sorrow, nor sadness befalls a Muslim, even the prick of a thorn, except that Allah expiates some of his sins by it.",
  },
  {
    id: "hadith-seek-help",
    group: "hadith",
    ref: "Sahih Muslim 2664",
    text: "Cherish that which gives you benefit, seek help from Allah, and do not lose heart.",
  },
  {
    id: "hadith-affair-believer",
    group: "hadith",
    ref: "Sahih Muslim 2999",
    text: "There is good in every affair of the believer: if delight comes, he thanks Allah; if trouble comes, he shows patience, and both are good for him.",
  },
];

const BY_ID = new Map<string, SharedMantra>(MANTRAS.map((item) => [item.id, item]));
const GROUP_TITLE = new Map(MANTRA_GROUPS.map((group) => [group.id, `${group.title} ${group.shortTitle}`.toLowerCase()]));

export function findMantra(id: string): SharedMantra | undefined {
  return BY_ID.get(id);
}

/** "custom:<id>" for a mantra you wrote yourself. */
export const CUSTOM_MANTRA_PREFIX = "custom:";

/** Starter set for a new person until they choose their own. */
export const DEFAULT_MANTRA_SET: readonly string[] = [
  "not-behind",
  "weather-not-verdict",
  "tend-to-today",
];

/** One resolved mantra ready for the typing session and the Mind panel. */
export type MantraItem = {
  key: string;
  text: string;
  custom: boolean;
  group?: MantraGroup;
  ref?: string;
};

/**
 * Clean a stored mantra set: unknown catalogue ids and archived custom ids
 * drop out, duplicates keep the first, and the list caps at MANTRA_MAX_ITEMS.
 * An empty or missing set falls back to the starter set.
 */
export function readMantraSet(raw: unknown, liveCustomIds: ReadonlySet<string>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (out.length >= MANTRA_MAX_ITEMS) break;
      if (typeof entry !== "string" || seen.has(entry)) continue;
      if (entry.startsWith(CUSTOM_MANTRA_PREFIX)) {
        if (!liveCustomIds.has(entry.slice(CUSTOM_MANTRA_PREFIX.length))) continue;
      } else if (!findMantra(entry)) {
        continue;
      }
      seen.add(entry);
      out.push(entry);
    }
  }
  return out.length > 0 ? out : [...DEFAULT_MANTRA_SET];
}

export function mantraMatchesQuery(item: SharedMantra, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return (
    item.text.toLowerCase().includes(needle) ||
    (item.ref?.toLowerCase().includes(needle) ?? false) ||
    (GROUP_TITLE.get(item.group)?.includes(needle) ?? false)
  );
}

// ---------------------------------------------------------------- typing match

/**
 * Normalize one character for calm, forgiving typing:
 * case-insensitive, curly quotes match straight quotes, and dashes match hyphen.
 */
export function normalizeMantraChar(ch: string): string {
  const lower = ch.toLowerCase();
  if (lower === "\u2018" || lower === "\u2019" || lower === "`") return "'";
  if (lower === "\u201c" || lower === "\u201d") return '"';
  if (lower === "\u2013" || lower === "\u2014") return "-";
  if (lower === "\u00a0" || lower === "\n" || lower === "\t") return " ";
  return lower;
}

export function mantraCharMatches(expected: string, actual: string): boolean {
  return normalizeMantraChar(expected) === normalizeMantraChar(actual);
}

export type MantraTypingEvaluation = {
  /** For each typed character index, whether it matches the target character. */
  matches: boolean[];
  /** Every typed character so far matches. */
  allCorrectSoFar: boolean;
  /** The whole target sentence has been typed accurately. */
  completed: boolean;
  /** Index of the first mismatched character, or null if none. */
  firstMismatchIndex: number | null;
};

/**
 * Evaluate the user's current typed input against the target mantra sentence.
 * Extra characters past the target length are never counted as correct.
 */
export function evaluateMantraTyping(target: string, typed: string): MantraTypingEvaluation {
  const cleanTarget = target.trim();
  const matches: boolean[] = [];
  let firstMismatchIndex: number | null = null;

  for (let i = 0; i < typed.length; i += 1) {
    const ok = i < cleanTarget.length && mantraCharMatches(cleanTarget[i], typed[i]);
    matches.push(ok);
    if (!ok && firstMismatchIndex === null) firstMismatchIndex = i;
  }

  const allCorrectSoFar = firstMismatchIndex === null;
  const completed = allCorrectSoFar && typed.length === cleanTarget.length && cleanTarget.length > 0;

  return { matches, allCorrectSoFar, completed, firstMismatchIndex };
}
