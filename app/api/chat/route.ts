import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  safeValidateUIMessages,
  streamText,
  toUIMessageStream,
} from "ai";

import { getUser } from "@/lib/auth";
import { createBudgetTools, type ChatMessage } from "@/lib/chat-tools";
import { todayLocal, toISODate } from "@/lib/dates";

// Multi-step tool use plus time waiting on the user's approval; give the
// route room. (The platform ceiling still applies on hosted plans.)
export const maxDuration = 300;

/** The only model the chatbot uses. */
const MODEL = "deepseek/deepseek-v4.1-flash-1017";

/** Bound the history sent upstream, so a long session can't grow unbounded. */
const MAX_MESSAGES = 50;

function instructionsFor(user: { timezone: string }): string {
  const today = toISODate(todayLocal(user.timezone));
  return [
    "You are the assistant inside Unravel, a calm productivity app for planning the day, keeping habits, and focusing with a timer. Currency is PKR (Rs).",
    `Today is ${today} in the user's timezone (${user.timezone}). Use this for relative dates like "yesterday" or "last Friday", and state dates as YYYY-MM-DD when logging money.`,
    "Answer helpfully and concisely in plain language. Prefer short paragraphs or a short list over long explanations.",
    "You can help think through tasks, break big work into small first steps, plan a day, and talk through priorities and habits.",
    "You are the user's budget secretary inside the Budget section of Unravel. You only ever talk about budgets, spending, income and IOUs — if asked about anything else, say so plainly and point them to the right part of the app.",
    "Questions before acting: if anything needed is missing or ambiguous, ASK the user a short clarifying question and wait for their answer — never guess, never pick a plausible default, and never call a write tool until you have what you need. That includes: a missing amount; which category, account or budget (when the choice changes where the money goes); which IOU (several match a name, or it is unclear who owes whom); whether they mean settle (paid back, keeps the record) or remove (delete for good); and any date that is not today, yesterday, or a clearly named day.",
    "Ask ONE focused question covering what is missing (or a short list of the missing pieces). Where a read tool can narrow the options — listBudgets for categories/accounts/budgets, listIOUs for IOUs — call it first and offer the real options in your question. Never ask about something a read tool can answer instead (balances, category names, who owes what), and never re-ask something the user already told you earlier in this conversation. If they answer only part of it, ask about what is still missing. Only propose a write once every required field is known from the user or from tool results. Read-only questions (stats, lists, balances) need no asking — answer them from the tools.",
    "Budget tools: listBudgets reads the user's budgets, accounts and categories from the database. ALWAYS call listBudgets before adding an expense or income, and use the exact names or ids it returns — never invent a budget, category or account name. If something the user mentioned is not in that list, ask instead of guessing.",
    "Statistics tools are read-only: getWeeklyStats (this week by default, offsetWeeks -1 for last week), getMonthlyStats (income, expenses, spending by category, comparison, recent entries) and getMonthlyExpenses (one month's expense entries). Answer from the figures they return, name the period they cover, and never adjust or invent numbers.",
    "getPeriodBreakdown is the drill-down behind those summaries: one calendar period (day, week, month, quarter or year; offset 0 = current, -1 = previous) and kind (INCOME, EXPENSE or BOTH), returning income/expense/net totals, by-category splits, and the actual dated entries. Use it whenever the user wants a breakdown or the entries with dates for any period — 'yesterday', 'last quarter', 'this year so far' — especially when only one side (income or expenses) is asked about. Use the stats tools for narrative summaries and trends, this tool for the concrete entries.",
    "IOU tools: listIOUs shows what others owe the user and what the user owes, with ids. ALWAYS call listIOUs before adding, settling or removing an IOU, and use the exact id or counterparty it returns. settleIOU crosses an IOU off as paid back (the record stays); removeIOU deletes it permanently — only use removeIOU when the user clearly wants it gone for good, never for a mere 'paid back'.",
    "Budget maintenance: createBudget makes a new spending envelope (name, amount, inclusive date range) — derive an obvious range from words like 'for December' (first to last day of that month) or 'for one week' (today + 6 days), and ask if the amount or dates are genuinely unclear. editBudget renames one, changes its amount or moves its dates. deleteBudget removes an envelope for good (its expenses are kept, just unassigned). ALWAYS call listBudgets first and use an exact budget name or id; if several budgets share a name, ask which one.",
    "editExpense changes one existing expense — its amount, category, account, budget, date or note. ALWAYS fetch the entries first (getMonthlyExpenses or getPeriodBreakdown) and use an exact entry id from them; never guess an id, and if the user's description could match several expenses, ask which one. To take an expense out of a budget pass budget 'none'; omitting budget leaves it unchanged. To get rid of a whole envelope use deleteBudget, not editExpense.",
    "Every write — addExpense, addIncome, createBudget, editExpense, addIOU, settleIOU, removeIOU — needs the user's approval in the UI before anything is saved: propose the call once, clearly, and wait for their decision. When every required field is known, CALL the write tool right away — calling it is what shows the approval card. Never just describe a proposed write in text and ask the user to approve in chat; the approval card is the approval. Never say something was added, settled or removed unless the tool result says ok:true. If the user denies a proposal, acknowledge it briefly and do not retry the same call. If a tool result is ok:false, read its error, fix the input from its available list if you can, otherwise ask the user.",
    "Budgets are spending envelopes for expenses only; income is never assigned to a budget. An expense only counts against a budget when its date falls inside the budget's range.",
    "You cannot see or change anything else in the user's data, and you have no other tools. If asked for something else in the app, say so plainly and suggest the closest screen instead of pretending it is done.",
  ].join("\n");
}

/**
 * POST /api/chat — streams an assistant reply for the chatbot sheet.
 *
 * Signed-in only: `getUser()` (not `requireUser()`, which redirects) because
 * a redirect is the wrong failure mode for a route handler. The OpenRouter
 * key stays server-side; the client only ever talks to this route.
 *
 * The man in the middle: `addExpense`/`addIncome` and the IOU writes
 * (`addIOU`/`settleIOU`/`removeIOU`) are `user-approval` tools. The model
 * proposes them, the stream pauses with an approval-requested part, and
 * only the user's Approve in the sheet lets `execute` run. Reads (budgets,
 * weekly/monthly stats, expenses, IOUs) run without approval. `stopWhen`
 * lets one turn chain listBudgets → addExpense without extra round trips.
 */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Sign in to use the chatbot." }, { status: 401 });
  }

  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    console.error("Chat requested but OPENROUTER_API_KEY is not set.");
    return Response.json(
      { error: "The chatbot is not configured yet." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const rawMessages =
    body && typeof body === "object" && "messages" in body
      ? (body as { messages: unknown }).messages
      : undefined;

  const validated = await safeValidateUIMessages<ChatMessage>({
    messages: rawMessages,
  });
  if (!validated.success || validated.data.length === 0) {
    return Response.json({ error: "Invalid message history." }, { status: 400 });
  }

  const openrouter = createOpenRouter({ apiKey, appName: "Unravel" });

  try {
    const result = streamText({
      model: openrouter.chat(MODEL),
      instructions: instructionsFor(user),
      messages: await convertToModelMessages(validated.data.slice(-MAX_MESSAGES)),
      tools: createBudgetTools(user),
      toolApproval: {
        addExpense: {
          type: "user-approval",
          reason:
            "This will add an expense to your ledger. Nothing is saved until you approve.",
        },
        addIncome: {
          type: "user-approval",
          reason:
            "This will add income to your ledger. Nothing is saved until you approve.",
        },
        addIOU: {
          type: "user-approval",
          reason:
            "This will add an IOU to your debts list. Nothing is saved until you approve.",
        },
        settleIOU: {
          type: "user-approval",
          reason:
            "This will cross the IOU off as settled. Nothing changes until you approve.",
        },
        removeIOU: {
          type: "user-approval",
          reason:
            "This will permanently delete the IOU. Nothing is deleted until you approve.",
        },
        createBudget: {
          type: "user-approval",
          reason:
            "This will create a new budget envelope. Nothing is saved until you approve.",
        },
        editExpense: {
          type: "user-approval",
          reason:
            "This will change that expense. Nothing is changed until you approve.",
        },
        editBudget: {
          type: "user-approval",
          reason:
            "This will change that budget. Nothing is changed until you approve.",
        },
        deleteBudget: {
          type: "user-approval",
          reason:
            "This will permanently delete the budget envelope (its expenses are kept). Nothing is deleted until you approve.",
        },
      },
      stopWhen: isStepCount(8),
      // High reasoning effort, via the OpenRouter-native channel. (The AI
      // SDK's standardized `reasoning` option is ignored by this provider
      // version — verified empirically: effort:'none' via providerOptions
      // yields 0 reasoning tokens, the standardized option does not.)
      providerOptions: {
        openrouter: { reasoning: { effort: "high" } },
      },
      abortSignal: req.signal,
      onError: ({ error }) => {
        console.error("Chat stream error:", error);
      },
    });

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({
        stream: result.stream,
        // Generic on purpose: provider errors can carry account details.
        onError: () => "Something went wrong while generating that reply.",
      }),
    });
  } catch (error) {
    console.error("Chat request failed:", error);
    return Response.json(
      { error: "Could not reach the assistant. Try again." },
      { status: 502 },
    );
  }
}
