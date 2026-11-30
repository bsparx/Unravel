/**
 * The close — step sequencing, kept pure so the route can stay dumb.
 *
 * The step lives in the URL rather than in state, so the back button works, a
 * refresh doesn't restart the ritual, and a notification can deep-link
 * straight to a step.
 */

export const CLOSE_STEPS = [
  "summary",
  "one-thing",
  "worry",
  "handoff",
] as const;

export type CloseStep = (typeof CLOSE_STEPS)[number];

/**
 * Active steps for the user: `summary` leads when Ending Summary is enabled,
 * and `one-thing` (tomorrow's frogs, lib/frogs.ts) is there unless the user
 * chooses their frogs on the day instead (User.frogAtClose).
 */
export function closeSteps(includeSummary = false, includeFrogs = true): readonly CloseStep[] {
  return CLOSE_STEPS.filter(
    (step) => (step !== "summary" || includeSummary) && (step !== "one-thing" || includeFrogs),
  );
}

/** Never throws. A malformed ?step= starts the ritual rather than breaking it. */
export function parseCloseStep(
  raw: unknown,
  includeSummary = false,
  includeFrogs = true,
): CloseStep {
  const steps = closeSteps(includeSummary, includeFrogs);
  return typeof raw === "string" && steps.includes(raw as CloseStep)
    ? (raw as CloseStep)
    : steps[0];
}

/** The next step, or null at the end. */
export function nextCloseStep(
  step: CloseStep,
  includeSummary = false,
  includeFrogs = true,
): CloseStep | null {
  const steps = closeSteps(includeSummary, includeFrogs);
  const index = steps.indexOf(step);
  return index >= 0 && index < steps.length - 1 ? steps[index + 1] : null;
}

export function closeStepHref(step: CloseStep): string {
  return `/close?step=${step}`;
}
