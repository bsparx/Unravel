/**
 * Pure view helpers for an envelope, shared by the dashboard section, the
 * detail sheet and the /budget/budgets page. No Prisma, no server-only, so a
 * client component can import it (same rule as ledger.ts).
 */

import { formatDate } from "@/lib/dates";
import type { Budget } from "./queries";

/** Whether today falls inside the envelope's dates. */
export function isInRange(
  budget: Pick<Budget, "startsOn" | "endsOn">,
  dayISO: string,
): boolean {
  return (
    budget.startsOn.toISOString().slice(0, 10) <= dayISO &&
    budget.endsOn.toISOString().slice(0, 10) >= dayISO
  );
}

/** "5 – 12 Dec" within one month, "5 Nov – 12 Dec" across months. */
export function periodLabel(budget: Pick<Budget, "startsOn" | "endsOn">): string {
  const startDay = budget.startsOn.getUTCDate();
  const sameMonth =
    budget.startsOn.getUTCMonth() === budget.endsOn.getUTCMonth() &&
    budget.startsOn.getUTCFullYear() === budget.endsOn.getUTCFullYear();
  return sameMonth
    ? `${startDay} – ${formatDate(budget.endsOn)}`
    : `${formatDate(budget.startsOn)} – ${formatDate(budget.endsOn)}`;
}

/** How much of the envelope has gone, as a percentage. */
export function spentPercent(budget: Pick<Budget, "amountCents" | "spentCents">): number {
  return budget.amountCents > 0
    ? Math.round((budget.spentCents / budget.amountCents) * 100)
    : 0;
}

/** The fill bar's value: clamped to 100 so an overspent envelope reads as full. */
export function progressValue(
  budget: Pick<Budget, "amountCents" | "spentCents">,
): number {
  return Math.min(100, Math.max(0, spentPercent(budget)));
}
