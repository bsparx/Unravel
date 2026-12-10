"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { BudgetDetailSheet } from "./budget-detail-sheet";
import { BudgetForm } from "./budget-form";
import { BudgetRow, BudgetRunningCard } from "./budget-card";
import { MoneyDialog, type MoneyDraft } from "./money-dialog";
import type { Account, Budget, BudgetCategory } from "../_lib/queries";
import { isInRange } from "../_lib/budget-view";

/**
 * The envelopes. Every envelope whose dates cover today is a running card —
 * how much is left, how fast it is going — and every other envelope is a row
 * beneath them. One tap opens the drill-in.
 */
export function BudgetsSection({
  budgets,
  accounts,
  categories,
  todayISO,
}: {
  budgets: Budget[];
  accounts: Account[];
  categories: { income: BudgetCategory[]; expense: BudgetCategory[] };
  /** Today, YYYY-MM-DD, so "running right now" is decided where it can't lie. */
  todayISO: string;
}) {
  const [openBudget, setOpenBudget] = useState<Budget | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [expenseDraft, setExpenseDraft] = useState<MoneyDraft | null>(null);

  const running = budgets.filter((budget) => isInRange(budget, todayISO));
  const others = budgets.filter((budget) => !isInRange(budget, todayISO));

  const openExpenseFor = (budget: Budget) => {
    setOpenBudget(null);
    setExpenseDraft({
      kind: "EXPENSE",
      amountCents: 0,
      date: isInRange(budget, todayISO)
        ? todayISO
        : budget.startsOn.toISOString().slice(0, 10),
      note: "",
      accountId: accounts.find((account) => !account.archived)?.id ?? null,
      categoryId: null,
      budgetId: budget.id,
    });
  };

  return (
    <section className="border-border bg-card rounded-lg border">
      <header className="flex items-center justify-between gap-3 px-5 py-4">
        <div>
          <h2 className="text-title">Budgets</h2>
          <p className="text-muted-foreground text-micro">
            {budgets.length === 0
              ? "A target for a stretch — expenses assigned to it count down."
              : running.length > 0
                ? `${running.length} running now`
                : "Nothing running right now."}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Link
            href="/budget/budgets"
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring -my-2 inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-label transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            All budgets
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
          <Button size="sm" onClick={() => setNewOpen(true)}>
            <Plus className="size-4" aria-hidden />
            New budget
          </Button>
        </div>
      </header>

      {running.length > 0 && (
        <div className="divide-y border-t">
          {running.map((budget) => (
            <BudgetRunningCard
              key={budget.id}
              budget={budget}
              onOpen={() => setOpenBudget(budget)}
            />
          ))}
        </div>
      )}

      {others.length > 0 && (
        <ul className="divide-y border-t">
          {others.map((budget) => (
            <li key={budget.id}>
              <BudgetRow budget={budget} onOpen={() => setOpenBudget(budget)} />
            </li>
          ))}
        </ul>
      )}

      {budgets.length === 0 && (
        <p className="text-muted-foreground border-t px-5 py-4 text-label">
          No budgets yet. Set one for a trip, a project, or a stretch of the
          month — expenses assigned to it count down.
        </p>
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
    </section>
  );
}
