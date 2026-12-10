import "server-only";

import { revalidatePath } from "next/cache";
import { tool, type InferUITools, type UIDataTypes, type UIMessage } from "ai";
import { z } from "zod";

import { ensureDefaultAccount } from "@/lib/accounts";
import {
  addDaysISO,
  endOfMonth,
  formatMonthLong,
  formatSpan,
  monthStartISO,
} from "@/app/(app)/budget/_lib/ledger";
import {
  getAccounts,
  getBudgetCategories,
  getBudgetOverview,
  getBudgets,
  getDebts,
  getLedger,
} from "@/app/(app)/budget/_lib/queries";
import { GLOBAL_OWNER, ensureGlobalCategories } from "@/lib/budget";
import { parseLocalDate, todayLocal, toISODate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import type { User } from "@/lib/generated/prisma/client";
import { MAX_AMOUNT_CENTS, formatMoney } from "@/lib/money";

/**
 * The budget tools the chatbot can call — the server half of the man in the
 * middle. Reads (budgets, weekly/monthly stats, expenses, IOUs) run freely;
 * every write (expense, income, IOU add/settle/remove) is gated by
 * `toolApproval` in the chat route, so the model can *propose* a change but
 * nothing is saved until the user approves it in the sheet.
 *
 * Inputs are names (or ids) as the model saw them from `listBudgets`, never
 * trusted ids alone: every reference is re-resolved here, scoped to the
 * user, exactly like the ownership checks in the budget Server Actions
 * (`ownedCategory`/`ownedAccount`/`ownedBudget`). An unresolvable reference
 * comes back as `{ ok: false, error, available }` so the model can correct
 * itself instead of the user getting a crash.
 */

// ------------------------------------------------------------------ helpers

const rupees = z
  .number()
  .positive()
  .max(10_000_000)
  .describe("Amount in PKR rupees, e.g. 1250 or 1250.50 — NOT paise/cents.");

const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("Ledger date as YYYY-MM-DD. Omit for today (user's timezone).");

function revalidateBudgetViews() {
  // Same six views the budget actions refresh. Guarded only so these tools
  // stay callable from a plain script (tests): outside a request context
  // revalidatePath throws, and a logged entry must not fail over that.
  try {
    revalidatePath("/budget");
    revalidatePath("/budget/expenses");
    revalidatePath("/budget/income");
    revalidatePath("/budget/debts");
    revalidatePath("/budget/accounts");
    revalidatePath("/budget/categories");
  } catch {
    // No app-router context (script/test run) — the write already landed.
  }
}

type ToolError = { ok: false; error: string; available?: string[] };

/** A category the user may log against, by id or case-insensitive name. */
async function resolveCategory(
  userId: string,
  kind: "INCOME" | "EXPENSE",
  ref: string,
): Promise<{ id: string; name: string } | ToolError> {
  const base = {
    kind,
    archivedAt: null,
    OR: [{ ownerKey: userId }, { ownerKey: GLOBAL_OWNER }],
  };

  const byId = await prisma.moneyCategory.findFirst({
    where: { ...base, id: ref },
    select: { id: true, name: true, ownerKey: true },
  });
  if (byId?.ownerKey === userId) return byId;
  if (byId) return byId; // a built-in the id can only have come from our list

  const byName = await prisma.moneyCategory.findMany({
    where: { ...base, name: { equals: ref, mode: "insensitive" } },
    select: { id: true, name: true, ownerKey: true },
  });
  // The user's own category wins a case-insensitive tie with a built-in.
  const chosen =
    byName.find((row) => row.ownerKey === userId) ?? byName[0];
  if (chosen) return chosen;

  const available = await prisma.moneyCategory.findMany({
    where: base,
    orderBy: { sortOrder: "asc" },
    select: { name: true },
  });
  return {
    ok: false,
    error: `"${ref}" is not a ${kind === "INCOME" ? "income" : "expense"} category. Use one of the available categories, or ask the user.`,
    available: available.map((row) => row.name),
  };
}

/** An account by id or name; omitted means the user's default ("Main"). */
async function resolveAccount(
  userId: string,
  ref?: string,
): Promise<{ id: string; name: string } | ToolError> {
  if (!ref) {
    const account = await ensureDefaultAccount(userId);
    const row = await prisma.moneyAccount.findFirst({
      where: { id: account.id, userId },
      select: { id: true, name: true },
    });
    return row ?? { id: account.id, name: "Main" };
  }

  const found = await prisma.moneyAccount.findFirst({
    where: {
      userId,
      archivedAt: null,
      OR: [{ id: ref }, { name: { equals: ref, mode: "insensitive" } }],
    },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true },
  });
  if (found) return found;

  const available = await prisma.moneyAccount.findMany({
    where: { userId, archivedAt: null },
    orderBy: { sortOrder: "asc" },
    select: { name: true },
  });
  return {
    ok: false,
    error: `"${ref}" is not one of the user's accounts. Use one of the available accounts, or ask the user.`,
    available: available.map((row) => row.name),
  };
}

type ResolvedBudget = {
  id: string;
  name: string;
  amountCents: number;
  startsOn: Date;
  endsOn: Date;
};

/**
 * An envelope by id or name, and only for an expense dated inside its range
 * — the same rule `ownedBudget` enforces for the budget pages.
 */
async function resolveBudget(
  userId: string,
  ref: string,
  date: Date,
): Promise<ResolvedBudget | ToolError> {
  const select = {
    id: true,
    name: true,
    amountCents: true,
    startsOn: true,
    endsOn: true,
  } as const;

  const byId = await prisma.moneyBudget.findFirst({
    where: { id: ref, userId, archivedAt: null },
    select,
  });

  let budget: ResolvedBudget | null = byId;
  if (!budget) {
    const byName = await prisma.moneyBudget.findMany({
      where: {
        userId,
        archivedAt: null,
        name: { equals: ref, mode: "insensitive" },
      },
      select,
    });
    if (byName.length > 1) {
      return {
        ok: false,
        error: `More than one budget is named "${ref}". Ask which one, or use its id.`,
        available: byName.map(
          (row) =>
            `${row.name} (${toISODate(row.startsOn)} to ${toISODate(row.endsOn)}, id ${row.id})`,
        ),
      };
    }
    budget = byName[0] ?? null;
  }

  if (!budget) {
    const available = await prisma.moneyBudget.findMany({
      where: { userId, archivedAt: null },
      orderBy: { startsOn: "desc" },
      select: { name: true },
    });
    return {
      ok: false,
      error: `"${ref}" is not one of the user's budgets. Use one of the available budgets, or omit the budget.`,
      available: available.map((row) => row.name),
    };
  }

  if (date < budget.startsOn || date > budget.endsOn) {
    return {
      ok: false,
      error: `"${budget.name}" runs ${toISODate(budget.startsOn)} to ${toISODate(budget.endsOn)}, so an entry dated ${toISODate(date)} cannot count against it. Pick a covering budget or omit it.`,
    };
  }

  return budget;
}

function isToolError<T>(value: T | ToolError): value is ToolError {
  return (
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    (value as { ok: unknown }).ok === false
  );
}

export type AddTransactionResult =
  | {
      ok: true;
      kind: "income" | "expense";
      transactionId: string;
      amountCents: number;
      amount: string;
      categoryName: string;
      accountName: string;
      date: string;
      note: string | null;
      budgetName?: string;
      budgetAmount?: string;
      budgetSpent?: string;
      budgetRemaining?: string;
    }
  | ToolError;

/** The one write behind both money tools, after every reference checks out. */
async function addTransaction(
  user: User,
  kind: "INCOME" | "EXPENSE",
  input: {
    amount: number;
    category: string;
    account?: string;
    budget?: string;
    date?: string;
    note?: string;
  },
): Promise<AddTransactionResult> {
  const amountCents = Math.round(input.amount * 100);
  if (amountCents < 1 || amountCents > MAX_AMOUNT_CENTS) {
    return {
      ok: false,
      error: `Amount ${input.amount} PKR is out of range (max Rs ${MAX_AMOUNT_CENTS / 100}).`,
    } satisfies ToolError;
  }

  await Promise.all([
    ensureGlobalCategories(),
    ensureDefaultAccount(user.id),
  ]);

  const date = input.date
    ? parseLocalDate(input.date)
    : todayLocal(user.timezone);
  if (!date) {
    return {
      ok: false,
      error: `"${input.date}" is not a valid date. Use YYYY-MM-DD, or omit it for today.`,
    } satisfies ToolError;
  }

  const [category, account] = await Promise.all([
    resolveCategory(user.id, kind, input.category),
    resolveAccount(user.id, input.account),
  ]);
  if (isToolError(category)) return category;
  if (isToolError(account)) return account;

  // Only an expense counts against an envelope; income never carries one,
  // or the budget's spent total would count money coming in as spent.
  let budget: ResolvedBudget | null = null;
  if (kind === "EXPENSE" && input.budget) {
    const resolved = await resolveBudget(user.id, input.budget, date);
    if (isToolError(resolved)) return resolved;
    budget = resolved;
  }

  const created = await prisma.moneyTransaction.create({
    data: {
      userId: user.id,
      accountId: account.id,
      categoryId: category.id,
      budgetId: budget?.id ?? null,
      amountCents,
      note: input.note?.trim() ? input.note.trim().slice(0, 200) : null,
      date,
    },
    select: { id: true },
  });

  revalidateBudgetViews();

  let budgetSummary: {
    budgetName?: string;
    budgetAmount?: string;
    budgetSpent?: string;
    budgetRemaining?: string;
  } = {};
  if (budget) {
    const spent = await prisma.moneyTransaction.aggregate({
      where: { userId: user.id, budgetId: budget.id },
      _sum: { amountCents: true },
    });
    const spentCents = spent._sum.amountCents ?? 0;
    budgetSummary = {
      budgetName: budget.name,
      budgetAmount: formatMoney(budget.amountCents),
      budgetSpent: formatMoney(spentCents),
      budgetRemaining: formatMoney(budget.amountCents - spentCents),
    };
  }

  return {
    ok: true,
    kind: kind === "INCOME" ? "income" : "expense",
    transactionId: created.id,
    amountCents,
    amount: formatMoney(amountCents),
    categoryName: category.name,
    accountName: account.name,
    date: toISODate(date),
    note: input.note?.trim() || null,
    ...budgetSummary,
  };
}

// -------------------------------------------------------------------- stats

const monthField = z
  .string()
  .regex(/^\d{4}-\d{2}$/)
  .optional()
  .describe(
    "Month as YYYY-MM, e.g. '2026-11'. Omit for the current month.",
  );

/** A YYYY-MM month as its inclusive ledger span, or the error to hand back. */
function resolveMonth(month: string): { startISO: string; endISO: string } | ToolError {
  const mm = Number(month.slice(5, 7));
  if (mm < 1 || mm > 12) {
    return { ok: false, error: `"${month}" is not a month. Use YYYY-MM with a month from 01 to 12.` };
  }
  const startISO = `${month}-01`;
  return { startISO, endISO: endOfMonth(startISO) };
}

/** The month a stats tool means: the given YYYY-MM, else the current month. */
function monthSpan(
  user: User,
  month?: string,
): { startISO: string; endISO: string } | ToolError {
  if (month) return resolveMonth(month);
  const startISO = `${toISODate(todayLocal(user.timezone)).slice(0, 7)}-01`;
  return { startISO, endISO: endOfMonth(startISO) };
}

export type BreakdownPeriod = "day" | "week" | "month" | "quarter" | "year";

/**
 * The calendar span `offset` periods from the current one, in the user's
 * timezone. Weeks start on the user's week-start day (same rule as
 * getWeeklyStats); quarters are calendar quarters; offset -1 is the
 * previous period of the same kind.
 */
function periodSpan(
  user: User,
  period: BreakdownPeriod,
  offset: number,
): { from: string; to: string } {
  const today = todayLocal(user.timezone);
  const todayISO = toISODate(today);

  switch (period) {
    case "day": {
      const day = addDaysISO(todayISO, offset);
      return { from: day, to: day };
    }
    case "week": {
      const weekStart = ((user.weekStart % 7) + 7) % 7;
      const daysSinceStart = ((today.getUTCDay() - weekStart) % 7 + 7) % 7;
      const from = addDaysISO(todayISO, -daysSinceStart + offset * 7);
      return { from, to: addDaysISO(from, 6) };
    }
    case "month": {
      const from = monthStartISO(todayISO, offset);
      return { from, to: endOfMonth(from) };
    }
    case "quarter": {
      const quarterStartMonth = Math.floor(today.getUTCMonth() / 3) * 3;
      const base = `${today.getUTCFullYear()}-${String(quarterStartMonth + 1).padStart(2, "0")}-01`;
      const from = monthStartISO(base, offset * 3);
      return { from, to: endOfMonth(monthStartISO(from, 2)) };
    }
    case "year": {
      const year = today.getUTCFullYear() + offset;
      return { from: `${year}-01-01`, to: `${year}-12-31` };
    }
  }
}

const fmt = formatMoney;

// ---------------------------------------------------------------------- IOUs

export type IouWriteResult =
  | {
      ok: true;
      action: "added" | "settled" | "removed";
      id: string;
      counterparty: string;
      direction: "OWED_TO_ME" | "I_OWE";
      directionLabel: string;
      amountCents: number;
      amount: string;
      date: string;
      note: string | null;
    }
  | ToolError;

type ResolvedIou = {
  id: string;
  counterparty: string;
  direction: "OWED_TO_ME" | "I_OWE";
  amountCents: number;
  date: Date;
  note: string | null;
  settledAt: Date | null;
};

function iouSummary(row: ResolvedIou) {
  return {
    id: row.id,
    counterparty: row.counterparty,
    direction: row.direction,
    directionLabel:
      row.direction === "OWED_TO_ME" ? "they owe you" : "you owe them",
    amountCents: row.amountCents,
    amount: fmt(row.amountCents),
    date: toISODate(row.date),
    note: row.note,
  };
}

/**
 * An IOU by id or counterparty name, scoped to the user. For settling, only
 * open IOUs qualify (an already-crossed-off one is reported, not re-settled);
 * for removing, any of the user's IOUs may go, but a name matching several
 * is ambiguous and comes back as an error with the candidates to pick from.
 */
async function resolveIou(
  userId: string,
  ref: string,
  mode: "settle" | "remove",
): Promise<ResolvedIou | ToolError> {
  const select = {
    id: true,
    counterparty: true,
    direction: true,
    amountCents: true,
    date: true,
    note: true,
    settledAt: true,
  } as const;

  const byId = await prisma.moneyDebt.findFirst({
    where: { id: ref, userId },
    select,
  });
  let chosen: ResolvedIou | null = byId;

  if (!chosen) {
    const matches = await prisma.moneyDebt.findMany({
      where: {
        userId,
        counterparty: { equals: ref, mode: "insensitive" },
      },
      select,
      orderBy: [{ settledAt: "asc" }, { date: "desc" }],
    });
    const describe = (row: ResolvedIou) =>
      `${row.counterparty} — ${fmt(row.amountCents)} (${row.direction === "OWED_TO_ME" ? "they owe you" : "you owe them"}, ${toISODate(row.date)}${row.settledAt ? ", crossed off" : ", open"}, id ${row.id})`;

    if (matches.length === 0) {
      const open = await prisma.moneyDebt.findMany({
        where: { userId, settledAt: null },
        select,
        orderBy: { date: "desc" },
        take: 20,
      });
      return {
        ok: false,
        error: `No IOU matches "${ref}". Use listIOUs and pick the exact counterparty or id.`,
        available: open.map(describe),
      };
    }

    if (mode === "settle") {
      const openMatches = matches.filter((row) => !row.settledAt);
      if (openMatches.length === 0) {
        return {
          ok: false,
          error: `"${ref}" is already crossed off. Nothing to settle.`,
          available: matches.map(describe),
        };
      }
      if (openMatches.length > 1) {
        return {
          ok: false,
          error: `More than one open IOU is named "${ref}". Ask which one, or use its id.`,
          available: openMatches.map(describe),
        };
      }
      chosen = openMatches[0];
    } else {
      if (matches.length > 1) {
        return {
          ok: false,
          error: `More than one IOU is named "${ref}". Ask which one, or use its id.`,
          available: matches.map(describe),
        };
      }
      chosen = matches[0];
    }
  }

  if (mode === "settle" && chosen.settledAt) {
    return {
      ok: false,
      error: `"${chosen.counterparty}" (${fmt(chosen.amountCents)}) is already crossed off.`,
    };
  }

  return chosen;
}

export type CreateBudgetResult =
  | {
      ok: true;
      id: string;
      name: string;
      amountCents: number;
      amount: string;
      startsOn: string;
      endsOn: string;
    }
  | ToolError;

export type EditBudgetResult =
  | {
      ok: true;
      id: string;
      name: string;
      amountCents: number;
      amount: string;
      startsOn: string;
      endsOn: string;
      spentCents: number;
      spent: string;
      remaining: string;
      unassignedCount: number;
    }
  | ToolError;

export type DeleteBudgetResult =
  | { ok: true; id: string; name: string; unassignedCount: number }
  | ToolError;

/**
 * A budget by id or name, without the date-range rule `resolveBudget`
 * enforces for assigning expenses: editing or deleting an envelope isn't an
 * entry on a date. Ambiguous names come back as an error with candidates.
 */
async function resolveAnyBudget(
  userId: string,
  ref: string,
): Promise<
  | { id: string; name: string; amountCents: number; startsOn: Date; endsOn: Date }
  | ToolError
> {
  const select = {
    id: true,
    name: true,
    amountCents: true,
    startsOn: true,
    endsOn: true,
  } as const;

  const byId = await prisma.moneyBudget.findFirst({
    where: { id: ref, userId, archivedAt: null },
    select,
  });
  if (byId) return byId;

  const byName = await prisma.moneyBudget.findMany({
    where: { userId, archivedAt: null, name: { equals: ref, mode: "insensitive" } },
    select,
  });
  if (byName.length > 1) {
    return {
      ok: false,
      error: `More than one budget is named "${ref}". Ask which one, or use its id.`,
      available: byName.map(
        (row) => `${row.name} (${toISODate(row.startsOn)} to ${toISODate(row.endsOn)}, id ${row.id})`,
      ),
    };
  }
  if (byName.length === 1) return byName[0];

  const available = await prisma.moneyBudget.findMany({
    where: { userId, archivedAt: null },
    orderBy: { startsOn: "desc" },
    select: { name: true },
  });
  return {
    ok: false,
    error: `"${ref}" is not one of the user's budgets. Use listBudgets and pick an exact name or id.`,
    available: available.map((row) => row.name),
  };
}

export type EditExpenseResult =
  | {
      ok: true;
      id: string;
      amountCents: number;
      amount: string;
      categoryName: string;
      accountName: string | null;
      budgetName: string | null;
      /** True when this edit took the expense out of a budget (explicitly, or because a new date fell outside it). */
      budgetRemoved?: boolean;
      date: string;
      note: string | null;
    }
  | ToolError;

/**
 * Edit one expense the way the expense form would: every changed reference
 * is re-resolved ownership-scoped, the budget must cover the resulting
 * date, and a date move that leaves the current budget's range unassigns
 * the expense (reported via `budgetRemoved`) instead of silently breaking
 * the envelope rule.
 */
async function editExpense(
  user: User,
  input: {
    expenseId: string;
    amount?: number;
    category?: string;
    account?: string;
    budget?: string;
    date?: string;
    note?: string;
  },
): Promise<EditExpenseResult> {
  const hasChange =
    input.amount !== undefined ||
    input.category !== undefined ||
    input.account !== undefined ||
    input.budget !== undefined ||
    input.date !== undefined ||
    input.note !== undefined;
  if (!hasChange) {
    return {
      ok: false,
      error:
        "Nothing to change: give a new amount, category, account, budget, date or note.",
    };
  }

  const existing = await prisma.moneyTransaction.findFirst({
    where: { id: input.expenseId, userId: user.id },
    include: {
      category: { select: { name: true, kind: true } },
      account: { select: { name: true } },
      budget: { select: { id: true, name: true, startsOn: true, endsOn: true } },
    },
  });
  if (!existing) {
    return {
      ok: false,
      error:
        "No expense with that id. Fetch the entries first (getMonthlyExpenses or getPeriodBreakdown) and use an exact entry id from them.",
    };
  }
  if (existing.category.kind !== "EXPENSE") {
    return {
      ok: false,
      error:
        "That entry is income, not an expense, so editExpense can't change it.",
    };
  }

  let amountCents = existing.amountCents;
  if (input.amount !== undefined) {
    amountCents = Math.round(input.amount * 100);
    if (amountCents < 1 || amountCents > MAX_AMOUNT_CENTS) {
      return {
        ok: false,
        error: `Amount ${input.amount} PKR is out of range (max Rs ${MAX_AMOUNT_CENTS / 100}).`,
      };
    }
  }

  let date = existing.date;
  if (input.date !== undefined) {
    const parsed = parseLocalDate(input.date);
    if (!parsed) {
      return {
        ok: false,
        error: `"${input.date}" is not a valid date. Use YYYY-MM-DD, or omit it to keep the date.`,
      };
    }
    date = parsed;
  }

  let categoryName = existing.category.name;
  let categoryId = existing.categoryId;
  if (input.category !== undefined) {
    const resolved = await resolveCategory(user.id, "EXPENSE", input.category);
    if (isToolError(resolved)) return resolved;
    categoryId = resolved.id;
    categoryName = resolved.name;
  }

  let accountId = existing.accountId;
  let accountName: string | null = existing.account?.name ?? null;
  if (input.account !== undefined) {
    const resolved = await resolveAccount(user.id, input.account);
    if (isToolError(resolved)) return resolved;
    accountId = resolved.id;
    accountName = resolved.name;
  }

  // Budget tri-state: omit = keep (unassigning only if a new date leaves the
  // current budget's range), 'none' = remove, anything else = assign.
  let budgetId: string | null = existing.budgetId;
  let budgetName: string | null = existing.budget?.name ?? null;
  let budgetRemoved = false;
  const budgetRef = input.budget?.trim().toLowerCase();
  if (input.budget !== undefined && ["none", "no", "null", "remove"].includes(budgetRef ?? "")) {
    budgetRemoved = existing.budgetId !== null;
    budgetId = null;
    budgetName = null;
  } else if (input.budget !== undefined) {
    const resolved = await resolveBudget(user.id, input.budget, date);
    if (isToolError(resolved)) return resolved;
    budgetId = resolved.id;
    budgetName = resolved.name;
  } else if (
    input.date !== undefined &&
    existing.budget &&
    (date < existing.budget.startsOn || date > existing.budget.endsOn)
  ) {
    budgetRemoved = true;
    budgetId = null;
    budgetName = null;
  }

  const note =
    input.note === undefined
      ? existing.note
      : input.note.trim()
        ? input.note.trim().slice(0, 200)
        : null;

  const { count } = await prisma.moneyTransaction.updateMany({
    where: { id: existing.id, userId: user.id },
    data: { amountCents, categoryId, accountId, budgetId, date, note },
  });
  if (count === 0) {
    return { ok: false, error: "That expense is gone." };
  }

  revalidateBudgetViews();

  return {
    ok: true,
    id: existing.id,
    amountCents,
    amount: fmt(amountCents),
    categoryName,
    accountName,
    budgetName,
    ...(budgetRemoved ? { budgetRemoved: true } : {}),
    date: toISODate(date),
    note,
  };
}

// --------------------------------------------------------------------- tools

export function createBudgetTools(user: User) {
  return {
    listBudgets: tool({
      description:
        "List all of the user's budgets (spending envelopes) with target, spent, remaining and date range, plus their accounts and income/expense categories (with ids). Call this FIRST whenever the user asks about budgets or wants to add an expense or income, and use the exact names or ids it returns in addExpense/addIncome. Never invent a budget, category or account name.",
      inputSchema: z.object({}),
      execute: async () => {
        await Promise.all([
          ensureGlobalCategories(),
          ensureDefaultAccount(user.id),
        ]);
        const [budgets, accounts, categories] = await Promise.all([
          getBudgets(user),
          getAccounts(user),
          getBudgetCategories(user),
        ]);

        const liveAccounts = accounts.filter((account) => !account.archived);
        return {
          budgets: budgets.map((budget) => ({
            id: budget.id,
            name: budget.name,
            amountCents: budget.amountCents,
            amount: formatMoney(budget.amountCents),
            spentCents: budget.spentCents,
            spent: formatMoney(budget.spentCents),
            remainingCents: budget.remainingCents,
            remaining: formatMoney(budget.remainingCents),
            startsOn: toISODate(budget.startsOn),
            endsOn: toISODate(budget.endsOn),
          })),
          accounts: liveAccounts.map((account, index) => ({
            id: account.id,
            name: account.name,
            // getAccounts sorts the default (sortOrder 0, "Main") first.
            isDefault: index === 0,
          })),
          categories: {
            expense: categories.expense.map((c) => ({ id: c.id, name: c.name })),
            income: categories.income.map((c) => ({ id: c.id, name: c.name })),
          },
        };
      },
    }),

    addExpense: tool({
      description:
        "Add an expense (money out) to the user's ledger, optionally counted against one of their budgets. Requires the user's approval in the UI before anything is saved — propose it once with the exact category/account/budget from listBudgets, then let the user decide. Amount is in PKR rupees. Omit budget for an expense that counts against no envelope; omit account for the default account; omit date for today.",
      inputSchema: z.object({
        amount: rupees,
        category: z
          .string()
          .min(1)
          .describe(
            "Expense category name or id from listBudgets, e.g. 'Groceries'.",
          ),
        account: z
          .string()
          .optional()
          .describe(
            "Account name or id from listBudgets. Omit for the default account.",
          ),
        budget: z
          .string()
          .optional()
          .describe(
            "Budget envelope name or id from listBudgets that this expense counts against. Omit for no budget. The expense date must fall inside the budget's range.",
          ),
        date: dateField,
        note: z
          .string()
          .max(200)
          .optional()
          .describe("Short note on what it was for, if the user gave one."),
      }),
      execute: async (input) => addTransaction(user, "EXPENSE", input),
    }),

    addIncome: tool({
      description:
        "Add income (money in) to the user's ledger. Requires the user's approval in the UI before anything is saved — propose it once with the exact category/account from listBudgets, then let the user decide. Amount is in PKR rupees. Income is never assigned to a spending budget. Omit account for the default account; omit date for today.",
      inputSchema: z.object({
        amount: rupees,
        category: z
          .string()
          .min(1)
          .describe(
            "Income category name or id from listBudgets, e.g. 'Salary'.",
          ),
        account: z
          .string()
          .optional()
          .describe(
            "Account name or id from listBudgets. Omit for the default account.",
          ),
        date: dateField,
        note: z
          .string()
          .max(200)
          .optional()
          .describe("Short note on where it came from, if the user gave one."),
      }),
      execute: async (input) => addTransaction(user, "INCOME", input),
    }),

    createBudget: tool({
      description:
        "Create a new budget (spending envelope) for the user: a name, a target amount in PKR rupees, and an inclusive date range (startsOn to endsOn, YYYY-MM-DD). Requires the user's approval in the UI before anything is saved. If the user names a month ('a budget for December'), use its first and last day; if the amount or either date is genuinely unclear, ask first (see your instructions) instead of guessing dates. An expense only counts against this budget when its date falls inside the range.",
      inputSchema: z.object({
        name: z
          .string()
          .trim()
          .min(1)
          .max(40)
          .describe("Budget name, e.g. 'Groceries — December' or 'Trip to Hunza'."),
        amount: rupees,
        startsOn: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .describe("First day the budget covers, YYYY-MM-DD (inclusive)."),
        endsOn: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .describe("Last day the budget covers, YYYY-MM-DD (inclusive). Must not be before startsOn."),
      }),
      execute: async (input): Promise<CreateBudgetResult> => {
        const amountCents = Math.round(input.amount * 100);
        if (amountCents < 1 || amountCents > MAX_AMOUNT_CENTS) {
          return {
            ok: false,
            error: `Amount ${input.amount} PKR is out of range (max Rs ${MAX_AMOUNT_CENTS / 100}).`,
          };
        }
        const startsOn = parseLocalDate(input.startsOn);
        const endsOn = parseLocalDate(input.endsOn);
        if (!startsOn || !endsOn) {
          return { ok: false, error: "Those dates didn't parse. Use YYYY-MM-DD." };
        }
        if (endsOn < startsOn) {
          return { ok: false, error: "The budget ends before it starts. Check the dates." };
        }
        const created = await prisma.moneyBudget.create({
          data: {
            userId: user.id,
            name: input.name.trim().slice(0, 40),
            amountCents,
            startsOn,
            endsOn,
          },
          select: { id: true, name: true, amountCents: true, startsOn: true, endsOn: true },
        });
        revalidateBudgetViews();
        return {
          ok: true,
          id: created.id,
          name: created.name,
          amountCents: created.amountCents,
          amount: fmt(created.amountCents),
          startsOn: toISODate(created.startsOn),
          endsOn: toISODate(created.endsOn),
        };
      },
    }),

    editExpense: tool({
      description:
        "Edit one existing expense: change its amount, category, account, budget assignment, date or note. Identify it ONLY by the exact expense id you saw in getMonthlyExpenses or getPeriodBreakdown entries — fetch those first if you don't have the id, and never guess an id or assume 'the latest one' when several could match (ask instead). Requires the user's approval in the UI before anything changes. Omit a field to leave it unchanged. For budget: give a budget name/id to assign, the string 'none' to remove it from its budget, or omit to keep the current one. Empty note ('') clears the note. Expenses only — an income id will be refused.",
      inputSchema: z.object({
        expenseId: z
          .string()
          .min(1)
          .describe(
            "The exact expense entry id from getMonthlyExpenses or getPeriodBreakdown. Never invent one.",
          ),
        description: z
          .string()
          .max(120)
          .optional()
          .describe(
            "Short human label for the approval card, e.g. 'Groceries Rs 500, 10 Dec 2026'. Optional; not used to find the expense.",
          ),
        amount: rupees.optional(),
        category: z
          .string()
          .min(1)
          .optional()
          .describe("New expense category name or id. Omit to keep."),
        account: z
          .string()
          .min(1)
          .optional()
          .describe("New account name or id. Omit to keep."),
        budget: z
          .string()
          .optional()
          .describe(
            "Budget envelope name or id to assign; 'none' removes the expense from its budget. Omit to keep the current budget.",
          ),
        date: dateField,
        note: z
          .string()
          .max(200)
          .optional()
          .describe("New note. Empty string clears the note. Omit to keep."),
      }),
      execute: async (input): Promise<EditExpenseResult> =>
        editExpense(user, input),
    }),

    editBudget: tool({
      description:
        "Edit one existing budget envelope: rename it, change its target amount, or move its dates. Identify it by the exact name or id from listBudgets. Requires the user's approval in the UI before anything changes. Omit a field to leave it unchanged. If the dates shrink, expenses that now fall outside the range are kept but unassigned from the budget (reported in the result). For taking one expense out of a budget, use editExpense with budget 'none' instead.",
      inputSchema: z.object({
        budget: z
          .string()
          .min(1)
          .describe("The budget's exact name or id from listBudgets."),
        name: z.string().trim().min(1).max(40).optional().describe("New name. Omit to keep."),
        amount: rupees.optional(),
        startsOn: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .describe("New first day, YYYY-MM-DD. Omit to keep."),
        endsOn: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .describe("New last day, YYYY-MM-DD. Omit to keep."),
      }),
      execute: async (input): Promise<EditBudgetResult> => {
        const current = await resolveAnyBudget(user.id, input.budget);
        if (isToolError(current)) return current;

        const hasChange =
          input.name !== undefined ||
          input.amount !== undefined ||
          input.startsOn !== undefined ||
          input.endsOn !== undefined;
        if (!hasChange) {
          return {
            ok: false,
            error: "Nothing to change: give a new name, amount, start or end date.",
          };
        }

        const startsOn = input.startsOn ? parseLocalDate(input.startsOn) : current.startsOn;
        const endsOn = input.endsOn ? parseLocalDate(input.endsOn) : current.endsOn;
        if (!startsOn || !endsOn) {
          return { ok: false, error: "Those dates didn't parse. Use YYYY-MM-DD." };
        }
        if (endsOn < startsOn) {
          return { ok: false, error: "The budget would end before it starts. Check the dates." };
        }

        let amountCents = current.amountCents;
        if (input.amount !== undefined) {
          amountCents = Math.round(input.amount * 100);
          if (amountCents < 1 || amountCents > MAX_AMOUNT_CENTS) {
            return {
              ok: false,
              error: `Amount ${input.amount} PKR is out of range (max Rs ${MAX_AMOUNT_CENTS / 100}).`,
            };
          }
        }
        const name = input.name?.trim() || current.name;

        const [updated, unassigned] = await prisma.$transaction([
          prisma.moneyBudget.updateMany({
            where: { id: current.id, userId: user.id },
            data: { name, amountCents, startsOn, endsOn },
          }),
          // Same rule as the budget page's update: an expense outside the new
          // range stops counting against it, but the entry itself stays.
          prisma.moneyTransaction.updateMany({
            where: {
              userId: user.id,
              budgetId: current.id,
              OR: [{ date: { lt: startsOn } }, { date: { gt: endsOn } }],
            },
            data: { budgetId: null },
          }),
        ]);
        if (updated.count === 0) {
          return { ok: false, error: "That budget is gone." };
        }

        const spent = await prisma.moneyTransaction.aggregate({
          where: { userId: user.id, budgetId: current.id },
          _sum: { amountCents: true },
        });
        const spentCents = spent._sum.amountCents ?? 0;
        revalidateBudgetViews();
        return {
          ok: true,
          id: current.id,
          name,
          amountCents,
          amount: fmt(amountCents),
          startsOn: toISODate(startsOn),
          endsOn: toISODate(endsOn),
          spentCents,
          spent: fmt(spentCents),
          remaining: fmt(amountCents - spentCents),
          unassignedCount: unassigned.count,
        };
      },
    }),

    deleteBudget: tool({
      description:
        "Permanently delete a budget envelope. The expenses assigned to it are KEPT and simply stop counting against it (the result says how many). Requires the user's approval in the UI. Identify it by the exact name or id from listBudgets. Only use this when the user clearly wants the envelope gone for good; to just take one expense out of a budget, use editExpense with budget 'none'.",
      inputSchema: z.object({
        budget: z
          .string()
          .min(1)
          .describe("The budget's exact name or id from listBudgets."),
      }),
      execute: async ({ budget }): Promise<DeleteBudgetResult> => {
        const current = await resolveAnyBudget(user.id, budget);
        if (isToolError(current)) return current;

        const unassignedCount = await prisma.moneyTransaction.count({
          where: { userId: user.id, budgetId: current.id },
        });
        // MoneyTransaction.budget is SetNull, so the entries survive intact.
        await prisma.moneyBudget.deleteMany({
          where: { id: current.id, userId: user.id },
        });
        revalidateBudgetViews();
        return {
          ok: true,
          id: current.id,
          name: current.name,
          unassignedCount,
        };
      },
    }),

    getWeeklyStats: tool({
      description:
        "Weekly statistics for the user: income, expenses and net for one calendar week (starting on the user's week-start day), the previous week's same figures for comparison, a day-by-day breakdown, and the top expense categories. Use for 'this week', 'last week' or weekly spending questions. Read-only; answers the numbers as-is — never adjust them, and say which week the figures cover.",
      inputSchema: z.object({
        offsetWeeks: z
          .number()
          .int()
          .min(-52)
          .max(4)
          .optional()
          .describe(
            "Weeks from the current week: 0 (or omit) = this week, -1 = last week, -2 = the week before that.",
          ),
      }),
      execute: async ({ offsetWeeks }) => {
        const today = todayLocal(user.timezone);
        const todayISO = toISODate(today);
        const weekStart = ((user.weekStart % 7) + 7) % 7;
        const daysSinceStart =
          ((today.getUTCDay() - weekStart) % 7 + 7) % 7;
        const startISO = addDaysISO(
          todayISO,
          -daysSinceStart + (offsetWeeks ?? 0) * 7,
        );
        const endISO = addDaysISO(startISO, 6);
        const prevStartISO = addDaysISO(startISO, -7);
        const prevEndISO = addDaysISO(startISO, -1);

        const rows = await prisma.moneyTransaction.findMany({
          where: {
            userId: user.id,
            date: {
              gte: parseLocalDate(prevStartISO)!,
              lte: parseLocalDate(endISO)!,
            },
          },
          select: {
            date: true,
            amountCents: true,
            category: { select: { name: true, kind: true } },
          },
        });

        const inSpan = (iso: string, from: string, to: string) =>
          iso >= from && iso <= to;
        const sum = (from: string, to: string, kind: "INCOME" | "EXPENSE") =>
          rows
            .filter(
              (row) =>
                row.category.kind === kind &&
                inSpan(toISODate(row.date), from, to),
            )
            .reduce((total, row) => total + row.amountCents, 0);

        const incomeCents = sum(startISO, endISO, "INCOME");
        const expenseCents = sum(startISO, endISO, "EXPENSE");
        const prevIncomeCents = sum(prevStartISO, prevEndISO, "INCOME");
        const prevExpenseCents = sum(prevStartISO, prevEndISO, "EXPENSE");

        const days = Array.from({ length: 7 }, (_, i) => {
          const date = addDaysISO(startISO, i);
          const dayIncome = sum(date, date, "INCOME");
          const dayExpense = sum(date, date, "EXPENSE");
          return {
            date,
            incomeCents: dayIncome,
            income: fmt(dayIncome),
            expenseCents: dayExpense,
            expense: fmt(dayExpense),
          };
        });

        const byCategory = new Map<string, number>();
        for (const row of rows) {
          if (row.category.kind !== "EXPENSE") continue;
          if (!inSpan(toISODate(row.date), startISO, endISO)) continue;
          byCategory.set(
            row.category.name,
            (byCategory.get(row.category.name) ?? 0) + row.amountCents,
          );
        }

        return {
          label: formatSpan({ from: startISO, to: endISO }, todayISO),
          from: startISO,
          to: endISO,
          incomeCents,
          income: fmt(incomeCents),
          expenseCents,
          expense: fmt(expenseCents),
          netCents: incomeCents - expenseCents,
          net: fmt(incomeCents - expenseCents),
          entryCount: rows.filter((row) =>
            inSpan(toISODate(row.date), startISO, endISO),
          ).length,
          previousWeek: {
            from: prevStartISO,
            to: prevEndISO,
            incomeCents: prevIncomeCents,
            income: fmt(prevIncomeCents),
            expenseCents: prevExpenseCents,
            expense: fmt(prevExpenseCents),
            netCents: prevIncomeCents - prevExpenseCents,
            net: fmt(prevIncomeCents - prevExpenseCents),
          },
          days,
          topExpenseCategories: [...byCategory.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([category, totalCents]) => ({
              category,
              totalCents,
              total: fmt(totalCents),
            })),
        };
      },
    }),

    getMonthlyStats: tool({
      description:
        "Monthly statistics for the user: income, expenses and net for one month, spending by category, the comparison against the same stretch last month, recent entries, and the last six months' in-vs-out trend. Use for 'this month', 'last month' or monthly summary questions. Read-only — report the figures as returned.",
      inputSchema: z.object({ month: monthField }),
      execute: async ({ month }) => {
        const span = monthSpan(user, month);
        if (isToolError(span)) return span;
        const overview = await getBudgetOverview(
          user,
          parseLocalDate(span.startISO)!,
          todayLocal(user.timezone),
        );
        return {
          month: overview.monthLabel,
          monthISO: overview.monthISO,
          isCurrentMonth: overview.current,
          daysElapsed: overview.daysElapsed,
          incomeCents: overview.incomeCents,
          income: fmt(overview.incomeCents),
          expenseCents: overview.expenseCents,
          expense: fmt(overview.expenseCents),
          netCents: overview.incomeCents - overview.expenseCents,
          net: fmt(overview.incomeCents - overview.expenseCents),
          entryCount: overview.entryCount,
          spendingByCategory: overview.spending.map((row) => ({
            category: row.category.name,
            totalCents: row.totalCents,
            total: fmt(row.totalCents),
          })),
          comparison: {
            label: overview.compare.label,
            previousIncome: fmt(overview.compare.incomeCents),
            previousExpense: fmt(overview.compare.expenseCents),
          },
          recentEntries: overview.recent.map((entry) => ({
            date: toISODate(entry.date),
            amountCents: entry.amountCents,
            amount: fmt(entry.amountCents),
            category: entry.category.name,
            note: entry.note,
          })),
          lastSixMonths: overview.months.map((m) => ({
            month: m.label,
            income: fmt(m.incomeCents),
            expense: fmt(m.expenseCents),
          })),
        };
      },
    }),

    getMonthlyExpenses: tool({
      description:
        "The user's expense entries for one month: total spent, count, spending by category, the biggest expense, and the newest entries (up to 50, with hasMore when there are more). Use for 'what did I spend on…' or listing a month's expenses. Read-only. To see only one category or account, filter the returned entries — or ask getMonthlyStats for totals.",
      inputSchema: z.object({ month: monthField }),
      execute: async ({ month }) => {
        const span = monthSpan(user, month);
        if (isToolError(span)) return span;
        const ledger = await getLedger(
          user,
          "EXPENSE",
          {
            range: "custom",
            from: span.startISO,
            to: span.endISO,
            categoryId: null,
            accountId: null,
            q: "",
            sort: "newest",
            limit: 50,
          },
          toISODate(todayLocal(user.timezone)),
        );
        return {
          month: formatMonthLong(span.startISO),
          from: span.startISO,
          to: span.endISO,
          totalCents: ledger.totalCents,
          total: fmt(ledger.totalCents),
          count: ledger.count,
          hasMore: ledger.hasMore,
          byCategory: ledger.byCategory.map((row) => ({
            category: row.category.name,
            totalCents: row.totalCents,
            total: fmt(row.totalCents),
            count: row.count,
          })),
          biggest: ledger.biggest
            ? {
                amountCents: ledger.biggest.amountCents,
                amount: fmt(ledger.biggest.amountCents),
                title: ledger.biggest.title,
                date: toISODate(ledger.biggest.date),
              }
            : null,
          entries: ledger.entries.map((entry) => ({
            id: entry.id,
            date: toISODate(entry.date),
            amountCents: entry.amountCents,
            amount: fmt(entry.amountCents),
            category: entry.category.name,
            note: entry.note,
            account: entry.account?.name ?? null,
            budget: entry.budget?.name ?? null,
          })),
        };
      },
    }),

    getPeriodBreakdown: tool({
      description:
        "The drill-down breakdown for one calendar period — a day, week, month, quarter or year — with offset 0 = the current period, -1 = the previous one, -2 = before that. Returns the period's income/expense/net totals, spending and income by category, and the actual dated entries (newest first, up to 100) with amounts, categories, notes, accounts and budgets. Use kind to see incomes only, expenses only, or both. Use this whenever the user wants the entries behind a period ('yesterday's spending', 'last quarter's income', 'this year so far') — for narrative summaries and trends prefer getWeeklyStats/getMonthlyStats instead.",
      inputSchema: z.object({
        period: z
          .enum(["day", "week", "month", "quarter", "year"])
          .describe("The calendar period to break down."),
        offset: z
          .number()
          .int()
          .min(-400)
          .max(31)
          .optional()
          .describe(
            "Periods from the current one: 0 (or omit) = current, -1 = previous, -2 = two ago. For period 'day', -1 is yesterday.",
          ),
        kind: z
          .enum(["INCOME", "EXPENSE", "BOTH"])
          .optional()
          .describe(
            "INCOME for money in only, EXPENSE for money out only, BOTH (default) for both sides separately.",
          ),
      }),
      execute: async ({ period, offset, kind }) => {
        const span = periodSpan(user, period, offset ?? 0);
        const todayISO = toISODate(todayLocal(user.timezone));
        const kindFilter = kind === "BOTH" || kind === undefined ? undefined : kind;
        const dateWhere = {
          gte: parseLocalDate(span.from)!,
          lte: parseLocalDate(span.to)!,
        };
        const whereFor = (k: "INCOME" | "EXPENSE") => ({
          userId: user.id,
          date: dateWhere,
          category: { kind: k } as const,
        });
        const wantIncome = kindFilter !== "EXPENSE";
        const wantExpense = kindFilter !== "INCOME";
        const entryCap = 100;

        const [incomeAgg, expenseAgg, byCategoryRows, entryRows] = await Promise.all([
          prisma.moneyTransaction.aggregate({
            where: whereFor("INCOME"),
            _sum: { amountCents: true },
            _count: { _all: true },
          }),
          prisma.moneyTransaction.aggregate({
            where: whereFor("EXPENSE"),
            _sum: { amountCents: true },
            _count: { _all: true },
          }),
          prisma.moneyTransaction.groupBy({
            by: ["categoryId"],
            where: {
              userId: user.id,
              date: dateWhere,
              ...(kindFilter && { category: { kind: kindFilter } }),
            },
            _sum: { amountCents: true },
            _count: { _all: true },
            orderBy: { _sum: { amountCents: "desc" } },
          }),
          prisma.moneyTransaction.findMany({
            where: {
              userId: user.id,
              date: dateWhere,
              ...(kindFilter && { category: { kind: kindFilter } }),
            },
            include: {
              category: { select: { name: true, kind: true } },
              account: { select: { name: true } },
              budget: { select: { name: true } },
            },
            orderBy: [{ date: "desc" }, { createdAt: "desc" }],
            take: entryCap + 1,
          }),
        ]);

        const categoryIds = byCategoryRows.map((row) => row.categoryId);
        const categoryRows =
          categoryIds.length === 0
            ? []
            : await prisma.moneyCategory.findMany({
                where: { id: { in: categoryIds } },
                select: { id: true, name: true, kind: true },
              });
        const categoryById = new Map(categoryRows.map((c) => [c.id, c]));

        const byKind = (k: "INCOME" | "EXPENSE") =>
          byCategoryRows
            .filter((row) => categoryById.get(row.categoryId)?.kind === k)
            .map((row) => ({
              category: categoryById.get(row.categoryId)?.name ?? "Unknown",
              totalCents: row._sum.amountCents ?? 0,
              total: fmt(row._sum.amountCents ?? 0),
              count: row._count._all,
            }));

        const incomeCents = wantIncome ? (incomeAgg._sum.amountCents ?? 0) : null;
        const expenseCents = wantExpense ? (expenseAgg._sum.amountCents ?? 0) : null;
        const fmtOrNull = (cents: number | null) => (cents === null ? null : fmt(cents));
        const entryCount =
          (wantIncome ? incomeAgg._count._all : 0) +
          (wantExpense ? expenseAgg._count._all : 0);

        return {
          period,
          offset: offset ?? 0,
          kind: kindFilter ?? "BOTH",
          label: formatSpan(span, todayISO),
          from: span.from,
          to: span.to,
          incomeCents,
          income: fmtOrNull(incomeCents),
          expenseCents,
          expense: fmtOrNull(expenseCents),
          netCents:
            incomeCents !== null && expenseCents !== null
              ? incomeCents - expenseCents
              : null,
          net:
            incomeCents !== null && expenseCents !== null
              ? fmt(incomeCents - expenseCents)
              : null,
          entryCount,
          incomeByCategory: wantIncome ? byKind("INCOME") : [],
          expenseByCategory: wantExpense ? byKind("EXPENSE") : [],
          entriesTruncated: entryRows.length > entryCap,
          entries: entryRows.slice(0, entryCap).map((entry) => ({
            id: entry.id,
            date: toISODate(entry.date),
            amountCents: entry.amountCents,
            amount: fmt(entry.amountCents),
            kind: entry.category.kind,
            category: entry.category.name,
            note: entry.note,
            account: entry.account?.name ?? null,
            budget: entry.budget?.name ?? null,
          })),
        };
      },
    }),

    listIOUs: tool({
      description:
        "List the user's IOUs (money promised between the user and other people): what others owe them and what they owe others, with totals, amounts, dates, notes and ids, settled ones marked. Call this FIRST whenever the user mentions owing or being owed, or wants to settle or remove an IOU, and use the exact id or counterparty from it.",
      inputSchema: z.object({}),
      execute: async () => {
        const { iOwe, owedToMe } = await getDebts(user);
        const row = (d: Awaited<ReturnType<typeof getDebts>>["iOwe"]["rows"][number]) => ({
          id: d.id,
          counterparty: d.counterparty,
          amountCents: d.amountCents,
          amount: fmt(d.amountCents),
          date: toISODate(d.date),
          note: d.note,
          settled: d.settled,
        });
        return {
          owedToMe: {
            label: "They owe you",
            totalCents: owedToMe.totalCents,
            total: fmt(owedToMe.totalCents),
            rows: owedToMe.rows.map(row),
          },
          iOwe: {
            label: "You owe them",
            totalCents: iOwe.totalCents,
            total: fmt(iOwe.totalCents),
            rows: iOwe.rows.map(row),
          },
        };
      },
    }),

    addIOU: tool({
      description:
        "Add an IOU: money promised before it moves. Use direction OWED_TO_ME when someone owes the user ('Ali owes me Rs 2,000'), I_OWE when the user owes someone ('I owe Ali Rs 500'). Requires the user's approval in the UI before anything is saved. Amount is in PKR rupees. Omit date for today.",
      inputSchema: z.object({
        counterparty: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .describe("The person on the other side, as the user named them, e.g. 'Ali' or 'the landlord'."),
        direction: z
          .enum(["OWED_TO_ME", "I_OWE"])
          .describe(
            "OWED_TO_ME = they owe the user. I_OWE = the user owes them.",
          ),
        amount: rupees,
        date: dateField,
        note: z
          .string()
          .max(200)
          .optional()
          .describe("What it was for, if the user gave one."),
      }),
      execute: async (input): Promise<IouWriteResult> => {
        const amountCents = Math.round(input.amount * 100);
        if (amountCents < 1 || amountCents > MAX_AMOUNT_CENTS) {
          return {
            ok: false,
            error: `Amount ${input.amount} PKR is out of range (max Rs ${MAX_AMOUNT_CENTS / 100}).`,
          };
        }
        const date = input.date
          ? parseLocalDate(input.date)
          : todayLocal(user.timezone);
        if (!date) {
          return {
            ok: false,
            error: `"${input.date}" is not a valid date. Use YYYY-MM-DD, or omit it for today.`,
          };
        }
        const created = await prisma.moneyDebt.create({
          data: {
            userId: user.id,
            direction: input.direction,
            counterparty: input.counterparty.trim().slice(0, 80),
            amountCents,
            note: input.note?.trim() ? input.note.trim().slice(0, 200) : null,
            date,
          },
          select: {
            id: true,
            counterparty: true,
            direction: true,
            amountCents: true,
            date: true,
            note: true,
          },
        });
        revalidateBudgetViews();
        return {
          ok: true,
          action: "added",
          ...iouSummary({ ...created, settledAt: null }),
        };
      },
    }),

    settleIOU: tool({
      description:
        "Cross an IOU off as settled ('Ali paid me back', 'I paid Ali back') — the record stays, marked settled, like the app's own settle. For deleting an IOU outright use removeIOU instead. Requires the user's approval in the UI. Identify the IOU by the exact id or counterparty from listIOUs; if the name matches several open IOUs the tool reports them back instead of guessing.",
      inputSchema: z.object({
        iou: z
          .string()
          .min(1)
          .describe(
            "The IOU's id, or the counterparty's exact name from listIOUs, e.g. 'Ali'.",
          ),
      }),
      execute: async ({ iou }): Promise<IouWriteResult> => {
        const resolved = await resolveIou(user.id, iou, "settle");
        if (isToolError(resolved)) return resolved;
        await prisma.moneyDebt.updateMany({
          where: { id: resolved.id, userId: user.id, settledAt: null },
          data: { settledAt: new Date() },
        });
        revalidateBudgetViews();
        return {
          ok: true,
          action: "settled",
          ...iouSummary(resolved),
        };
      },
    }),

    removeIOU: tool({
      description:
        "Permanently delete an IOU row ('remove/delete that IOU entirely') — unlike settleIOU this leaves no trace. Requires the user's approval in the UI. Identify the IOU by the exact id or counterparty from listIOUs; if the name matches several IOUs the tool reports them back instead of guessing. Only choose this when the user clearly wants it gone for good, not merely settled.",
      inputSchema: z.object({
        iou: z
          .string()
          .min(1)
          .describe(
            "The IOU's id, or the counterparty's exact name from listIOUs, e.g. 'Ali'.",
          ),
      }),
      execute: async ({ iou }): Promise<IouWriteResult> => {
        const resolved = await resolveIou(user.id, iou, "remove");
        if (isToolError(resolved)) return resolved;
        await prisma.moneyDebt.deleteMany({
          where: { id: resolved.id, userId: user.id },
        });
        revalidateBudgetViews();
        return {
          ok: true,
          action: "removed",
          ...iouSummary(resolved),
        };
      },
    }),
  };
}

export type BudgetTools = ReturnType<typeof createBudgetTools>;
export type ChatTools = InferUITools<BudgetTools>;
/** The message shape the chatbot sheet renders (typed tool parts). */
export type ChatMessage = UIMessage<never, UIDataTypes, ChatTools>;
