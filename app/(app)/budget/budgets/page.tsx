import { backfillDefaultAccount, ensureDefaultAccount } from "@/lib/accounts";
import { requireUser } from "@/lib/auth";
import { ensureGlobalCategories } from "@/lib/budget";
import { todayLocal, toISODate } from "@/lib/dates";

import { getAccounts, getBudgetCategories, getBudgets } from "../_lib/queries";
import { BudgetsManager } from "./_components/budgets-manager";

export const metadata = { title: "Budgets" };

/**
 * The envelopes on their own page, like Income and Expenses: every budget
 * grouped by whether it's running, and the same drill-in the dashboard
 * section offers (edit, delete, add an expense into it).
 */
export default async function BudgetBudgetsPage() {
  const user = await requireUser();
  // The same idempotent setup every budget page does before it reads.
  await Promise.all([
    ensureGlobalCategories(),
    ensureDefaultAccount(user.id).then((mainAccount) => backfillDefaultAccount(user.id, mainAccount.id)),
  ]);

  const [budgets, accounts, categories] = await Promise.all([
    getBudgets(user),
    getAccounts(user),
    getBudgetCategories(user),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-display">Budgets</h1>
        <p className="text-muted-foreground mt-1 max-w-prose text-label">
          A target for a stretch of days. Expenses you assign to one count down
          from it; the ledger itself is never touched.
        </p>
      </header>

      <BudgetsManager
        budgets={budgets}
        accounts={accounts}
        categories={categories}
        todayISO={toISODate(todayLocal(user.timezone))}
      />
    </div>
  );
}
