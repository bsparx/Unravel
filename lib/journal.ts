/**
 * Freeform Mind Journal — pure helpers, no React, no Prisma.
 *
 * Inspired by Emerson's "Savings Bank" of unedited observations and
 * convictions: a quiet notebook on /mind for catching thoughts before they
 * slip away, distinct from Brain dump (which seals and triages tasks) and
 * Heart's Gratitude/Du'a pages (which follow daily templates).
 */

export const JOURNAL_TITLE_MAX = 140;
export const JOURNAL_BODY_MAX = 20_000;
export const JOURNAL_PROMPT_MAX = 240;
export const JOURNAL_MAX_MINUTES = 240;
export const JOURNAL_DEFAULT_MINUTES = 10;

export const JOURNAL_MINUTE_CHOICES = [5, 10, 15, 20, 30] as const;

/**
 * Optional writing sparks — never required, never forced. Drawn in the calm,
 * honest tone of Self-Reliance, Walden, and everyday deliberate reflection.
 */
export const JOURNAL_PROMPTS: readonly string[] = [
  "What quiet thought or intuition crossed your mind today that you nearly dismissed?",
  "Where did your attention actually go today, and where do you wish it had gone?",
  "What is one belief or opinion you hold right now that truly feels like your own?",
  "What felt most alive, real, or worth your time today?",
  "What small friction or distraction kept pulling you away from what matters?",
  "If you stripped away what others expect of you, what would you choose next?",
  "What did you notice today when you slowed down for a moment?",
  "What question are you sitting with right now that doesn't need an instant answer?",
  "What would make tomorrow feel deliberate rather than hurried?",
  "What did you learn about yourself from something ordinary today?",
];

/** Count words cleanly across newlines and repeated spaces. */
export function journalWordCount(body: string): number {
  const trimmed = body.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/** Pick the next spark prompt in rotation, avoiding the currently shown one. */
export function nextJournalPrompt(current: string | null): string {
  if (!current) return JOURNAL_PROMPTS[0];
  const idx = JOURNAL_PROMPTS.indexOf(current);
  return JOURNAL_PROMPTS[(idx + 1) % JOURNAL_PROMPTS.length];
}

/** One-line preview snippet for collapsed past entries. */
export function journalExcerpt(body: string, maxChars = 160): string {
  const collapsed = body.replace(/\s+/g, " ").trim();
  if (collapsed.length <= maxChars) return collapsed;
  return `${collapsed.slice(0, maxChars - 1).trimEnd()}…`;
}

/** Case-insensitive multi-term search across title, prompt, and body. */
export function journalMatchesQuery(
  entry: { title: string | null; prompt: string | null; body: string },
  rawQuery: string,
): boolean {
  const terms = rawQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = `${entry.title ?? ""} ${entry.prompt ?? ""} ${entry.body}`.toLowerCase();
  return terms.every((term) => haystack.includes(term));
}
