"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatMoneyCompact } from "@/lib/money";

import { BudgetDetailSheet } from "../../_components/budget-detail-sheet";
import { BudgetForm } from "../../_components/budget-form";
import { BudgetRow, BudgetRunningCard } from "../../_components/budget-card";
import { MoneyDialog, type MoneyDraft } from "../../_components/money-dialog";
import { StatTile } from "../../_components/stat-tile";
import type { Account, Budget, BudgetCategory } from "../../_lib/queries";
import { isInRange } from "../../_lib/budget-view";

const dayISO = (date: Date) => date.toISOString().slice(0, 10);

/**
 * The envelope list, grouped by when it runs: what's running now (with the
 * figures), then what's still to come, then what's finished. Everything the
 * dashboard section can do, it can do too — open, edit, delete, add an
 * expense straight into one.
 */
export function BudgetsManager({
  budgets,
  accounts,
  categories,
  todayISO,
}: {
  budgets: Budget[];
  accounts: Account[];
  categories: { income: BudgetCategory[]; expense: BudgetCategory[] };
  todayISO: string;
}) {
  const [openBudget, setOpenBudget] = useState<Budget | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [expenseDraft, setExpenseDraft] = useState<MoneyDraft | null>(null);

  const running = budgets.filter((budget) => isInRange(budget, todayISO));
  const upcoming = budgets.filter(
    (budget) => !isInRange(budget, todayISO) && dayISO(budget.startsOn) > todayISO,
  );
  const ended = budgets.filter(
    (budget) => !isInRange(budget, todayISO) && dayISO(budget.endsOn) < todayISO,
  );

  const budgetedCents = running.reduce((total, budget) => total + budget.amountCents, 0);
  const spentCents = running.reduce((total, budget) => total + budget.spentCents, 0);
  const leftCents = running.reduce((total, budget) => total + budget.remainingCents, 0);

  const openExpenseFor = (budget: Budget) => {
    setOpenBudget(null);
    setExpenseDraft({
      kind: "EXPENSE",
      amountCents: 0,
      date: isInRange(budget, todayISO) ? todayISO : dayISO(budget.startsOn),
      note: "",
      accountId: accounts.find((account) => !account.archived)?.id ?? null,
      categoryId: null,
      budgetId: budget.id,
    });
  };

  const group = (
    title: string,
    description: string,
    rows: Budget[],
    render: (budget: Budget) => React.ReactNode,
  ) =>
    rows.length > 0 && (
      <section className="border-border bg-card rounded-lg border">
        <header className="px-5 py-4">
          <h2 className="text-title">
            {title}
            <span className="text-muted-foreground ml-2 text-label font-normal">
              {rows.length}
            </span>
          </h2>
          <p className="text-muted-foreground text-micro">{description}</p>
        </header>
        <div className="divide-y border-t">{rows.map(render)}</div>
      </section>
    );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile label="Budgeted (running)" value={formatMoneyCompact(budgetedCents)}>
          <p>
            {running.length === 0
              ? "Nothing running right now."
              : `Across ${running.length} running budget${running.length === 1 ? "" : "s"}.`}
          </p>
        </StatTile>
        <StatTile label="Spent (running)" value={formatMoneyCompact(spentCents)} />
        <StatTile
          label="Left (running)"
          value={formatMoneyCompact(leftCents)}
          tone={leftCents < 0 ? "bad" : undefined}
        >
          {leftCents < 0 && <p>Over budget overall.</p>}
        </StatTile>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-muted-foreground text-label">
          {budgets.length} budget{budgets.length === 1 ? "" : "s"} in total.
        </p>
        <Button size="sm" onClick={() => setNewOpen(true)}>
          <Plus className="size-4" aria-hidden />
          New budget
        </Button>
      </div>

      {budgets.length === 0 && (
        <section className="border-border bg-card rounded-lg border px-5 py-10 text-center">
          <p className="text-title">No budgets yet</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-sm text-label">
            Set one for a trip, a project, or a stretch of the month. Expenses
            assigned to it count down from its amount.
          </p>
          <Button size="sm" className="mt-4" onClick={() => setNewOpen(true)}>
            <Plus className="size-4" aria-hidden />
            New budget
          </Button>
        </section>
      )}

      {group(
        "Running now",
        "Today falls inside their dates.",
        running,
        (budget) => (
          <BudgetRunningCard
            key={budget.id}
            budget={budget}
            onOpen={() => setOpenBudget(budget)}
          />
        ),
      )}

      {group(
        "Upcoming",
        "Set, but their dates haven't started yet.",
        upcoming,
        (budget) => (
          <BudgetRow
            key={budget.id}
            budget={budget}
            hint={`starts ${budget.startsOn.toISOString().slice(0, 10)}`}
            onOpen={() => setOpenBudget(budget)}
          />
        ),
      )}

      {group(
        "Ended",
        "Their dates have passed. Their expenses keep their history.",
        ended,
        (budget) => (
          <BudgetRow
            key={budget.id}
            budget={budget}
            hint={`ended ${budget.endsOn.toISOString().slice(0, 10)}`}
            onOpen={() => setOpenBudget(budget)}
          />
        ),
      )}

      <BudgetDetailSheet
        budget={openBudget}
        onClose={() => setOpenBudget(null)}
        onAddExpense={openExpenseFor}
      />

      <Dialog open={newOpen} onOpenChange={(open) => !open && setNewOpen(false)}>
        <DialogContent sheetOnPhone className="max-sm:bg-background max-sm:content-start sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">New budget</DialogTitle>
            <DialogDescription>
              A name, an amount, and the days it covers. Expenses you assign to
              it count down from the amount.
            </DialogDescription>
          </DialogHeader>
          <BudgetForm onSuccess={() => setNewOpen(false)} />
        </DialogContent>
      </Dialog>

      {expenseDraft && (
        <MoneyDialog
          key={`expense-${expenseDraft.budgetId ?? "none"}`}
          draft={expenseDraft}
          accounts={accounts}
          categories={categories}
          budgets={budgets}
          onClose={() => setExpenseDraft(null)}
        />
      )}
    </div>
  );
}
