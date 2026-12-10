"use client";

import { ChevronRight } from "lucide-react";

import { Progress } from "@/components/ui/progress";
import { formatMoneyCompact } from "@/lib/money";
import { cn } from "@/lib/utils";

import type { Budget } from "../_lib/queries";
import { periodLabel, progressValue, spentPercent } from "../_lib/budget-view";

/**
 * A budget that is running right now: today falls inside its dates, so it
 * gets the full treatment — countdown, the fill bar, and the spent-out-of
 * line. Shared by the dashboard section and the /budget/budgets page.
 */
export function BudgetRunningCard({
  budget,
  onOpen,
}: {
  budget: Budget;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="hover:bg-accent/40 focus-visible:ring-ring block w-full cursor-pointer px-5 py-4 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="text-title truncate">{budget.name}</p>
          <p className="text-muted-foreground text-micro">
            {periodLabel(budget)} · running now
          </p>
        </div>
        <p
          className={cn(
            "font-mono text-heading tabular-nums",
            budget.remainingCents < 0 ? "text-destructive" : "text-foreground",
          )}
        >
          {budget.remainingCents < 0
            ? `Over by ${formatMoneyCompact(Math.abs(budget.remainingCents))}`
            : formatMoneyCompact(budget.remainingCents)}
        </p>
      </div>
      <Progress
        value={progressValue(budget)}
        className={cn("mt-3", budget.remainingCents < 0 && "[&>div]:bg-destructive")}
        aria-label={`${budget.spentCents} of ${budget.amountCents} spent`}
      />
      <p className="text-muted-foreground mt-2 text-micro">
        {formatMoneyCompact(budget.spentCents)} of{" "}
        {formatMoneyCompact(budget.amountCents)} spent
        <span className={cn(budget.remainingCents < 0 && "text-destructive")}>
          {" "}
          · {spentPercent(budget)}%
        </span>
      </p>
    </button>
  );
}

/**
 * A budget as a compact row: the ones not running today on the dashboard,
 * and the upcoming/ended groups on the budgets page. `hint` adds a word
 * about when it runs ("starts 1 Jan", "ended 30 Nov").
 */
export function BudgetRow({
  budget,
  onOpen,
  hint,
}: {
  budget: Budget;
  onOpen: () => void;
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="hover:bg-accent/40 focus-visible:ring-ring flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
    >
      <div className="min-w-0 flex-1">
        <p className="text-title truncate">{budget.name}</p>
        <p className="text-muted-foreground text-micro">
          {periodLabel(budget)}
          {hint ? ` · ${hint}` : ""}
        </p>
        <Progress
          value={progressValue(budget)}
          className={cn("mt-2", budget.remainingCents < 0 && "[&>div]:bg-destructive")}
          aria-label={`${budget.spentCents} of ${budget.amountCents} spent`}
        />
        <p className="text-muted-foreground mt-1.5 text-micro">
          {formatMoneyCompact(budget.spentCents)} of{" "}
          {formatMoneyCompact(budget.amountCents)} spent
          <span className={cn(budget.remainingCents < 0 && "text-destructive")}>
            {" "}
            · {spentPercent(budget)}%
          </span>
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p
          className={cn(
            "font-mono text-label tabular-nums",
            budget.remainingCents < 0 ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {budget.remainingCents < 0
            ? `Over by ${formatMoneyCompact(Math.abs(budget.remainingCents))}`
            : formatMoneyCompact(budget.remainingCents)}
        </p>
      </div>
      <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden />
    </button>
  );
}
