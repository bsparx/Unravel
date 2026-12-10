"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from "ai";
import { Check, MessageCircle, Mic, RotateCcw, Send, Square, X } from "lucide-react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { ChatMessage } from "@/lib/chat-tools";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { encodeWavPcm16 } from "@/lib/wav";

/** The transcription model accepts at most 59 seconds of audio per request. */
const MAX_RECORDING_SECONDS = 59;

/**
 * Decode whatever MediaRecorder produced (webm/opus in Chrome — which the
 * transcription model rejects outright — mp4 in Safari, ogg in Firefox) and
 * re-encode it as mono 16kHz WAV, the format the model always accepts.
 * Rendering through a 16kHz OfflineAudioContext resamples for free.
 */
async function toMonoWav16k(blob: Blob): Promise<Blob> {
  const decoded = await new OfflineAudioContext(2, 1, 16000).decodeAudioData(
    await blob.arrayBuffer(),
  );
  const renderCtx = new OfflineAudioContext(
    1,
    Math.max(1, Math.ceil(decoded.duration * 16000)),
    16000,
  );
  const source = renderCtx.createBufferSource();
  source.buffer = decoded;
  source.connect(renderCtx.destination);
  source.start();
  return encodeWavPcm16(await renderCtx.startRendering());
}

const SUGGESTIONS = [
  "Show my budgets and what's left in each",
  "How did this week go?",
  "Break down this quarter — income and expenses",
  "Who owes me money?",
] as const;

type MessagePart = ChatMessage["parts"][number];

/** Rupees in, the app's own formatting out — the approval card reads like the ledger. */
function moneyLabel(amountRupees: number): string {
  return formatMoney(Math.round(amountRupees * 100));
}

/** A tool-level failure handed back as `{ ok: false, error }`, if that's what it is. */
function toolError(output: unknown): string | null {
  if (
    typeof output === "object" &&
    output !== null &&
    "ok" in output &&
    (output as { ok?: unknown }).ok === false
  ) {
    const error = (output as { error?: unknown }).error;
    return typeof error === "string" ? error : "Something failed.";
  }
  return null;
}

/**
 * Markdown elements, sized for a chat bubble rather than a document: tight
 * rhythm, small headings, GFM tables that scroll sideways instead of
 * blowing out the sheet. Raw HTML is never rendered (react-markdown's
 * default), so model output can't inject markup.
 */
const MARKDOWN_COMPONENTS: Components = {
  p: ({ children }) => <p className="my-1 first:mt-0 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  del: ({ children }) => <del className="line-through opacity-70">{children}</del>,
  h1: ({ children }) => <h1 className="mt-2.5 mb-1 text-base font-semibold first:mt-0">{children}</h1>,
  h2: ({ children }) => <h2 className="mt-2.5 mb-1 text-[0.95rem] font-semibold first:mt-0">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-2 mb-1 text-sm font-semibold first:mt-0">{children}</h3>,
  h4: ({ children }) => <h4 className="mt-2 mb-1 text-sm font-semibold first:mt-0">{children}</h4>,
  ul: ({ children }) => <ul className="my-1 list-disc space-y-0.5 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="my-1 list-decimal space-y-0.5 pl-5">{children}</ol>,
  li: ({ className, children }) => (
    <li className={cn("my-0.5 [&>p]:my-0", className?.includes("task-list-item") && "list-none")}>
      {children}
    </li>
  ),
  input: ({ checked }) => (
    <input
      type="checkbox"
      checked={checked}
      readOnly
      className="accent-current mr-1.5 align-middle"
    />
  ),
  blockquote: ({ children }) => (
    <blockquote className="border-current/30 my-1.5 border-l-2 pl-2.5 opacity-80 [&>p]:my-0.5">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-current/20 my-2" />,
  code: ({ className, children }) => (
    <code className={cn("bg-foreground/10 rounded px-1 py-0.5 font-mono text-[0.8125rem] break-words", className)}>
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="bg-foreground/10 my-2 overflow-x-auto rounded-lg p-2.5 text-[0.8125rem] [&_code]:bg-transparent [&_code]:p-0">
      {children}
    </pre>
  ),
  a: ({ href, children }) => {
    const external = href?.startsWith("http");
    return (
      <a
        href={href}
        {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
        className="underline underline-offset-2"
      >
        {children}
      </a>
    );
  },
  table: ({ children }) => (
    <div className="my-2 overflow-x-auto">
      <table className="w-full border-collapse text-[0.8125rem]">{children}</table>
    </div>
  ),
  th: ({ style, children }) => (
    <th style={style} className="border-current/20 border px-2 py-1 text-left font-semibold">
      {children}
    </th>
  ),
  td: ({ style, children }) => (
    <td style={style} className="border-current/20 border px-2 py-1">
      {children}
    </td>
  ),
};

function MarkdownMessage({ text }: { text: string }) {
  return (
    <Markdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
      {text}
    </Markdown>
  );
}

function isApprovalRequested(part: MessagePart): boolean {
  return (
    "state" in part &&
    part.state === "approval-requested" &&
    !part.approval.isAutomatic
  );
}

/**
 * The man in the middle: what the model wants to save, in plain ledger terms,
 * with Approve/Deny. Nothing reaches the database until Approve is tapped;
 * Deny sends an approval-denied result the model then acknowledges.
 */
function MoneyApprovalCard({
  kindLabel,
  part,
  onRespond,
}: {
  kindLabel: "expense" | "income";
  part: Extract<MessagePart, { type: "tool-addExpense" | "tool-addIncome" }>;
  onRespond: (id: string, approved: boolean) => void;
}) {
  if (part.state === "approval-requested") {
    const input = part.input;
    const lines: [string, string][] = [
      ["Amount", moneyLabel(input.amount)],
      ["Category", input.category],
      ["Account", input.account ?? "Default account"],
      ...(part.type === "tool-addExpense"
        ? [["Budget", part.input.budget ?? "No budget"] as [string, string]]
        : []),
      ["Date", input.date ?? "Today"],
      ...(input.note ? [["Note", input.note] as [string, string]] : []),
    ];
    return (
      <div className="w-full max-w-[92%] rounded-2xl rounded-bl-md border border-primary/40 bg-card px-3.5 py-3 shadow-sm">
        <p className="text-sm font-medium">
          Add this {kindLabel}?
        </p>
        {part.approval.requestReason && (
          <p className="text-muted-foreground mt-0.5 text-label">
            {part.approval.requestReason}
          </p>
        )}
        <dl className="mt-2 space-y-1">
          {lines.map(([term, value]) => (
            <div key={term} className="flex items-baseline justify-between gap-3 text-sm">
              <dt className="text-muted-foreground text-label">{term}</dt>
              <dd className="text-right font-medium break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 flex gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => onRespond(part.approval.id, true)}
          >
            <Check className="size-3.5" aria-hidden />
            Approve
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onRespond(part.approval.id, false)}
          >
            Deny
          </Button>
        </div>
      </div>
    );
  }

  if (part.state === "approval-responded") {
    return (
      <p className="text-muted-foreground text-label">
        {part.approval.approved
          ? `Approved — adding the ${kindLabel}…`
          : `Denied — the ${kindLabel} was not added.`}
      </p>
    );
  }

  if (part.state === "output-denied") {
    return (
      <p className="text-muted-foreground text-label">
        Not added — you denied it.
      </p>
    );
  }

  if (part.state === "output-available") {
    const output = part.output;
    if (!output.ok) {
      return (
        <p role="alert" className="text-destructive text-label">
          Couldn&apos;t add the {kindLabel}: {output.error}
        </p>
      );
    }
    return (
      <div className="bg-muted/60 flex w-full max-w-[92%] items-start gap-2 rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm">
        <Check className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          Added {output.amount} {output.kind} · {output.categoryName}
          {output.budgetName
            ? ` · ${output.budgetName}: ${output.budgetRemaining} left`
            : ""}
        </p>
      </div>
    );
  }

  // input-streaming / input-available: proposed, approval not yet on screen.
  return (
    <p className="text-muted-foreground animate-pulse text-label">
      Preparing a {kindLabel} for your approval…
    </p>
  );
}

function BudgetsCard({
  part,
}: {
  part: Extract<MessagePart, { type: "tool-listBudgets" }>;
}) {
  if (part.state === "output-available") {
    const { budgets } = part.output;
    if (budgets.length === 0) {
      return (
        <p className="text-muted-foreground text-label">
          No budgets yet — nothing to list.
        </p>
      );
    }
    return (
      <div className="bg-muted/60 w-full max-w-[92%] space-y-1.5 rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm">
        {budgets.map((budget) => (
          <div key={budget.id} className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-medium">{budget.name}</span>
            <span className="text-muted-foreground shrink-0 text-label">
              {budget.spent} of {budget.amount} · {budget.remaining} left
            </span>
          </div>
        ))}
      </div>
    );
  }
  if (part.state === "output-error") {
    return (
      <p role="alert" className="text-destructive text-label">
        Couldn&apos;t list your budgets.
      </p>
    );
  }
  return (
    <p className="text-muted-foreground animate-pulse text-label">
      Checking your budgets…
    </p>
  );
}

function ToolCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-muted/60 w-full max-w-[92%] rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm">
      {children}
    </div>
  );
}

function StatLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-muted-foreground text-label">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

function WeeklyStatsCard({ part }: { part: Extract<MessagePart, { type: "tool-getWeeklyStats" }> }) {
  if (part.state === "output-available") {
    const errorText = toolError(part.output);
    if (errorText) {
      return <p role="alert" className="text-destructive text-label">{errorText}</p>;
    }
    const o = part.output as Exclude<typeof part.output, { ok: false }>;
    return (
      <ToolCard>
        <p className="text-muted-foreground mb-1.5 text-label">{o.label}</p>
        <div className="space-y-1">
          <StatLine label="Came in" value={o.income} />
          <StatLine label="Went out" value={o.expense} />
          <StatLine label="Net" value={o.net} />
          <StatLine
            label={`Last week net (${o.previousWeek.from} to ${o.previousWeek.to})`}
            value={o.previousWeek.net}
          />
        </div>
      </ToolCard>
    );
  }
  if (part.state === "output-error") {
    return <p role="alert" className="text-destructive text-label">Couldn&apos;t get weekly stats.</p>;
  }
  return <p className="text-muted-foreground animate-pulse text-label">Checking this week…</p>;
}

function MonthlyStatsCard({ part }: { part: Extract<MessagePart, { type: "tool-getMonthlyStats" }> }) {
  if (part.state === "output-available") {
    const errorText = toolError(part.output);
    if (errorText) {
      return <p role="alert" className="text-destructive text-label">{errorText}</p>;
    }
    const o = part.output as Exclude<typeof part.output, { ok: false }>;
    return (
      <ToolCard>
        <p className="text-muted-foreground mb-1.5 text-label">
          {o.month} · {o.entryCount} {o.entryCount === 1 ? "entry" : "entries"}
          {o.isCurrentMonth ? " so far" : ""}
        </p>
        <div className="space-y-1">
          <StatLine label="Came in" value={o.income} />
          <StatLine label="Went out" value={o.expense} />
          <StatLine label="Net" value={o.net} />
        </div>
      </ToolCard>
    );
  }
  if (part.state === "output-error") {
    return <p role="alert" className="text-destructive text-label">Couldn&apos;t get monthly stats.</p>;
  }
  return <p className="text-muted-foreground animate-pulse text-label">Checking this month…</p>;
}

function MonthlyExpensesCard({ part }: { part: Extract<MessagePart, { type: "tool-getMonthlyExpenses" }> }) {
  if (part.state === "output-available") {
    const errorText = toolError(part.output);
    if (errorText) {
      return <p role="alert" className="text-destructive text-label">{errorText}</p>;
    }
    const o = part.output as Exclude<typeof part.output, { ok: false }>;
    return (
      <ToolCard>
        <p className="text-muted-foreground mb-1.5 text-label">
          Expenses · {o.month}
        </p>
        <div className="space-y-1">
          <StatLine label="Total spent" value={o.total} />
          <StatLine label="Entries" value={String(o.count)} />
          {o.byCategory.slice(0, 3).map((row) => (
            <StatLine key={row.category} label={row.category} value={row.total} />
          ))}
          {o.biggest && <StatLine label={`Biggest: ${o.biggest.title}`} value={o.biggest.amount} />}
        </div>
      </ToolCard>
    );
  }
  if (part.state === "output-error") {
    return <p role="alert" className="text-destructive text-label">Couldn&apos;t list expenses.</p>;
  }
  return <p className="text-muted-foreground animate-pulse text-label">Listing expenses…</p>;
}

function PeriodBreakdownCard({ part }: { part: Extract<MessagePart, { type: "tool-getPeriodBreakdown" }> }) {
  if (part.state === "output-available") {
    const o = part.output;
    if (o.entries.length === 0) {
      return (
        <ToolCard>
          <p className="text-muted-foreground mb-1.5 text-label">
            {o.label} · nothing logged
          </p>
          <div className="space-y-1">
            {o.income !== null && <StatLine label="Came in" value={o.income} />}
            {o.expense !== null && <StatLine label="Went out" value={o.expense} />}
            {o.net !== null && <StatLine label="Net" value={o.net} />}
          </div>
        </ToolCard>
      );
    }
    return (
      <ToolCard>
        <p className="text-muted-foreground mb-1.5 text-label">
          {o.label} · {o.entryCount} {o.entryCount === 1 ? "entry" : "entries"}
          {o.entriesTruncated ? " (showing newest 100)" : ""}
        </p>
        <div className="space-y-1">
          {o.income !== null && <StatLine label="Came in" value={o.income} />}
          {o.expense !== null && <StatLine label="Went out" value={o.expense} />}
          {o.net !== null && <StatLine label="Net" value={o.net} />}
        </div>
        <div className="border-current/15 mt-2 space-y-1 border-t pt-2">
          {o.entries.slice(0, 6).map((entry) => (
            <div key={entry.id} className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
              <span className="min-w-0 truncate">
                <span className="text-muted-foreground tabular-nums">{entry.date.slice(5)}</span>{" "}
                {entry.category}
                {entry.note ? <span className="text-muted-foreground"> · {entry.note}</span> : null}
              </span>
              <span className="shrink-0 tabular-nums">
                {entry.kind === "INCOME" ? "+" : "−"}
                {entry.amount}
              </span>
            </div>
          ))}
          {o.entryCount > 6 && (
            <p className="text-muted-foreground text-label">
              …and {o.entryCount - 6} more in this period
            </p>
          )}
        </div>
      </ToolCard>
    );
  }
  if (part.state === "output-error") {
    return <p role="alert" className="text-destructive text-label">Couldn&apos;t get that breakdown.</p>;
  }
  return <p className="text-muted-foreground animate-pulse text-label">Breaking it down…</p>;
}

function IouListCard({ part }: { part: Extract<MessagePart, { type: "tool-listIOUs" }> }) {
  if (part.state === "output-available") {
    const o = part.output;
    const lines = [
      ...o.owedToMe.rows.map((r) => ({ ...r, tag: "owes you" })),
      ...o.iOwe.rows.map((r) => ({ ...r, tag: "you owe" })),
    ];
    if (lines.length === 0) {
      return <p className="text-muted-foreground text-label">No IOUs — nobody owes anybody.</p>;
    }
    return (
      <ToolCard>
        <div className="space-y-1.5">
          {lines.map((row) => (
            <div key={row.id} className="flex items-baseline justify-between gap-3">
              <span className={cn("min-w-0 truncate font-medium", row.settled && "text-muted-foreground line-through")}>
                {row.counterparty}
                <span className="text-muted-foreground ml-1.5 text-label no-underline">
                  {row.tag}{row.settled ? " · crossed off" : ""}
                </span>
              </span>
              <span className="shrink-0 tabular-nums">{row.amount}</span>
            </div>
          ))}
        </div>
      </ToolCard>
    );
  }
  if (part.state === "output-error") {
    return <p role="alert" className="text-destructive text-label">Couldn&apos;t list IOUs.</p>;
  }
  return <p className="text-muted-foreground animate-pulse text-label">Checking IOUs…</p>;
}

function ApprovalButtons({
  id,
  onRespond,
}: {
  id: string;
  onRespond: (id: string, approved: boolean) => void;
}) {
  return (
    <div className="mt-3 flex gap-2">
      <Button type="button" size="sm" onClick={() => onRespond(id, true)}>
        <Check className="size-3.5" aria-hidden />
        Approve
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={() => onRespond(id, false)}>
        Deny
      </Button>
    </div>
  );
}

type ApprovalState =
  | { state: "input-streaming" }
  | { state: "input-available" }
  | { state: "approval-requested" }
  | { state: "approval-responded"; approval: { approved: boolean } }
  | { state: "output-denied" }
  | { state: "output-available" }
  | { state: "output-error" };

/**
 * The shared shell of an approval card: a title, the reason the server
 * attached, the details as ledger-style rows, and Approve/Deny.
 */
function ApprovalShell({
  title,
  reason,
  rows,
  approvalId,
  onRespond,
  danger,
}: {
  title: string;
  reason?: string;
  rows: [string, string][];
  approvalId: string;
  onRespond: (id: string, approved: boolean) => void;
  danger?: boolean;
}) {
  return (
    <div
      className={cn(
        "w-full max-w-[92%] rounded-2xl rounded-bl-md border bg-card px-3.5 py-3 shadow-sm",
        danger ? "border-destructive/50" : "border-primary/40",
      )}
    >
      <p className="text-sm font-medium">{title}</p>
      {reason && <p className="text-muted-foreground mt-0.5 text-label">{reason}</p>}
      <dl className="mt-2 space-y-1">
        {rows.map(([term, value]) => (
          <div key={term} className="flex items-baseline justify-between gap-3 text-sm">
            <dt className="text-muted-foreground text-label">{term}</dt>
            <dd className="text-right font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <ApprovalButtons id={approvalId} onRespond={onRespond} />
    </div>
  );
}

/** The line after Approve/Deny, before the tool's result lands. */
function ApprovalProgress({
  part,
  working,
  denied,
}: {
  part: ApprovalState;
  working: string;
  denied: string;
}) {
  if (part.state === "approval-responded") {
    return (
      <p className="text-muted-foreground text-label">
        {part.approval.approved ? working : denied}
      </p>
    );
  }
  if (part.state === "output-denied") {
    return <p className="text-muted-foreground text-label">{denied}</p>;
  }
  return <p className="text-muted-foreground animate-pulse text-label">Preparing this for your approval…</p>;
}

/** The teal check line after a write succeeded. */
function SuccessLine({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-muted/60 flex w-full max-w-[92%] items-start gap-2 rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm">
      <Check className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

function CreateBudgetApprovalCard({
  part,
  onRespond,
}: {
  part: Extract<MessagePart, { type: "tool-createBudget" }>;
  onRespond: (id: string, approved: boolean) => void;
}) {
  if (part.state === "approval-requested") {
    const input = part.input;
    return (
      <ApprovalShell
        title="Create this budget?"
        reason={part.approval.requestReason}
        rows={[
          ["Name", input.name],
          ["Amount", moneyLabel(input.amount)],
          ["From", input.startsOn],
          ["To", input.endsOn],
        ]}
        approvalId={part.approval.id}
        onRespond={onRespond}
      />
    );
  }
  if (part.state === "output-available") {
    const o = part.output;
    if (!o.ok) {
      return <p role="alert" className="text-destructive text-label">Couldn&apos;t create the budget: {o.error}</p>;
    }
    return (
      <SuccessLine>
        Created budget <strong>{o.name}</strong> · {o.amount} · {o.startsOn} – {o.endsOn}.
      </SuccessLine>
    );
  }
  return (
    <ApprovalProgress
      part={part}
      working="Approved — creating the budget…"
      denied="Denied — the budget was not created."
    />
  );
}

function EditBudgetApprovalCard({
  part,
  onRespond,
}: {
  part: Extract<MessagePart, { type: "tool-editBudget" }>;
  onRespond: (id: string, approved: boolean) => void;
}) {
  if (part.state === "approval-requested") {
    const input = part.input;
    const rows: [string, string][] = [["Budget", input.budget]];
    if (input.name !== undefined) rows.push(["New name", input.name]);
    if (input.amount !== undefined) rows.push(["New amount", moneyLabel(input.amount)]);
    if (input.startsOn !== undefined) rows.push(["New start", input.startsOn]);
    if (input.endsOn !== undefined) rows.push(["New end", input.endsOn]);
    return (
      <ApprovalShell
        title="Change this budget?"
        reason={part.approval.requestReason}
        rows={rows}
        approvalId={part.approval.id}
        onRespond={onRespond}
      />
    );
  }
  if (part.state === "output-available") {
    const o = part.output;
    if (!o.ok) {
      return <p role="alert" className="text-destructive text-label">Couldn&apos;t change the budget: {o.error}</p>;
    }
    return (
      <SuccessLine>
        Budget <strong>{o.name}</strong> is now {o.amount} · {o.startsOn} – {o.endsOn} ·{" "}
        {o.spent} spent, {o.remaining} left.
        {o.unassignedCount > 0 &&
          ` ${o.unassignedCount} expense${o.unassignedCount === 1 ? "" : "s"} fell outside the new dates and were unassigned (kept).`}
      </SuccessLine>
    );
  }
  return (
    <ApprovalProgress
      part={part}
      working="Approved — updating the budget…"
      denied="Denied — the budget is unchanged."
    />
  );
}

function DeleteBudgetApprovalCard({
  part,
  onRespond,
}: {
  part: Extract<MessagePart, { type: "tool-deleteBudget" }>;
  onRespond: (id: string, approved: boolean) => void;
}) {
  if (part.state === "approval-requested") {
    return (
      <ApprovalShell
        danger
        title="Delete this budget?"
        reason={part.approval.requestReason}
        rows={[["Budget", part.input.budget]]}
        approvalId={part.approval.id}
        onRespond={onRespond}
      />
    );
  }
  if (part.state === "output-available") {
    const o = part.output;
    if (!o.ok) {
      return <p role="alert" className="text-destructive text-label">Couldn&apos;t delete the budget: {o.error}</p>;
    }
    return (
      <SuccessLine>
        Deleted budget <strong>{o.name}</strong>.
        {o.unassignedCount > 0 &&
          ` ${o.unassignedCount} expense${o.unassignedCount === 1 ? "" : "s"} kept, now unassigned.`}
      </SuccessLine>
    );
  }
  return (
    <ApprovalProgress
      part={part}
      working="Approved — deleting the budget…"
      denied="Denied — the budget still exists."
    />
  );
}

function EditExpenseApprovalCard({
  part,
  onRespond,
}: {
  part: Extract<MessagePart, { type: "tool-editExpense" }>;
  onRespond: (id: string, approved: boolean) => void;
}) {
  if (part.state === "approval-requested") {
    const input = part.input;
    const rows: [string, string][] = [];
    if (input.description) rows.push(["Expense", input.description]);
    rows.push(["Entry", `${input.expenseId.slice(0, 12)}…`]);
    if (input.amount !== undefined) rows.push(["New amount", moneyLabel(input.amount)]);
    if (input.category) rows.push(["New category", input.category]);
    if (input.account) rows.push(["New account", input.account]);
    if (input.budget !== undefined)
      rows.push([
        "Budget",
        ["none", "no", "null", "remove"].includes(input.budget.trim().toLowerCase())
          ? "Remove from budget"
          : input.budget,
      ]);
    if (input.date) rows.push(["New date", input.date]);
    if (input.note !== undefined) rows.push(["Note", input.note || "(clear it)"]);
    return (
      <ApprovalShell
        title="Change this expense?"
        reason={part.approval.requestReason}
        rows={rows}
        approvalId={part.approval.id}
        onRespond={onRespond}
      />
    );
  }
  if (part.state === "output-available") {
    const o = part.output;
    if (!o.ok) {
      return <p role="alert" className="text-destructive text-label">Couldn&apos;t change the expense: {o.error}</p>;
    }
    return (
      <SuccessLine>
        Expense updated: {o.amount} · {o.categoryName}
        {o.budgetName ? ` · ${o.budgetName}` : ""}
        {o.budgetRemoved ? " · removed from its budget" : ""} · {o.date}
        {o.note ? ` · “${o.note}”` : ""}.
      </SuccessLine>
    );
  }
  return (
    <ApprovalProgress
      part={part}
      working="Approved — updating the expense…"
      denied="Denied — the expense is unchanged."
    />
  );
}

function IouApprovalCard({
  part,
  onRespond,
}: {
  part: Extract<MessagePart, { type: "tool-addIOU" }>;
  onRespond: (id: string, approved: boolean) => void;
}) {
  if (part.state === "approval-requested") {
    const input = part.input;
    const lines: [string, string][] = [
      ["Amount", moneyLabel(input.amount)],
      ["Counterparty", input.counterparty],
      ["Direction", input.direction === "OWED_TO_ME" ? "They owe you" : "You owe them"],
      ["Date", input.date ?? "Today"],
      ...(input.note ? [["Note", input.note] as [string, string]] : []),
    ];
    return (
      <div className="w-full max-w-[92%] rounded-2xl rounded-bl-md border border-primary/40 bg-card px-3.5 py-3 shadow-sm">
        <p className="text-sm font-medium">Add this IOU?</p>
        {part.approval.requestReason && (
          <p className="text-muted-foreground mt-0.5 text-label">{part.approval.requestReason}</p>
        )}
        <dl className="mt-2 space-y-1">
          {lines.map(([term, value]) => (
            <div key={term} className="flex items-baseline justify-between gap-3 text-sm">
              <dt className="text-muted-foreground text-label">{term}</dt>
              <dd className="text-right font-medium break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <ApprovalButtons id={part.approval.id} onRespond={onRespond} />
      </div>
    );
  }
  if (part.state === "approval-responded") {
    return (
      <p className="text-muted-foreground text-label">
        {part.approval.approved ? "Approved — adding the IOU…" : "Denied — the IOU was not added."}
      </p>
    );
  }
  if (part.state === "output-denied") {
    return <p className="text-muted-foreground text-label">Not added — you denied it.</p>;
  }
  if (part.state === "output-available") {
    const o = part.output;
    if (!o.ok) {
      return <p role="alert" className="text-destructive text-label">Couldn&apos;t add the IOU: {o.error}</p>;
    }
    return (
      <div className="bg-muted/60 flex w-full max-w-[92%] items-start gap-2 rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm">
        <Check className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
        <p>Added IOU: {o.counterparty} — {o.amount} ({o.directionLabel}).</p>
      </div>
    );
  }
  return <p className="text-muted-foreground animate-pulse text-label">Preparing an IOU for your approval…</p>;
}

function IouRefApprovalCard({
  part,
  ask,
  onRespond,
}: {
  part: Extract<MessagePart, { type: "tool-settleIOU" | "tool-removeIOU" }>;
  ask: string;
  onRespond: (id: string, approved: boolean) => void;
}) {
  if (part.state === "approval-requested") {
    return (
      <div className="w-full max-w-[92%] rounded-2xl rounded-bl-md border border-primary/40 bg-card px-3.5 py-3 shadow-sm">
        <p className="text-sm font-medium">{ask}</p>
        {part.approval.requestReason && (
          <p className="text-muted-foreground mt-0.5 text-label">{part.approval.requestReason}</p>
        )}
        <dl className="mt-2 space-y-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <dt className="text-muted-foreground text-label">IOU</dt>
            <dd className="text-right font-medium break-words">{part.input.iou}</dd>
          </div>
        </dl>
        <ApprovalButtons id={part.approval.id} onRespond={onRespond} />
      </div>
    );
  }
  if (part.state === "approval-responded") {
    return (
      <p className="text-muted-foreground text-label">
        {part.approval.approved ? "Approved — doing it…" : "Denied — nothing changed."}
      </p>
    );
  }
  if (part.state === "output-denied") {
    return <p className="text-muted-foreground text-label">Not done — you denied it.</p>;
  }
  if (part.state === "output-available") {
    const o = part.output;
    if (!o.ok) {
      return <p role="alert" className="text-destructive text-label">Couldn&apos;t do that: {o.error}</p>;
    }
    return (
      <div className="bg-muted/60 flex w-full max-w-[92%] items-start gap-2 rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm">
        <Check className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          {o.action === "settled"
            ? `Crossed off ${o.counterparty} — ${o.amount} settled.`
            : `Removed ${o.counterparty}'s IOU — ${o.amount} deleted.`}
        </p>
      </div>
    );
  }
  return <p className="text-muted-foreground animate-pulse text-label">Preparing this for your approval…</p>;
}

/**
 * The chatbot: the budget secretary. A floating toggle button (where the old
 * "Write something down" button sat) opening a shadcn Sheet from the right.
 *
 * Mounted only by the budget layout, so it exists on `/budget` and its
 * sections and nowhere else — it only ever talks about money. Messages live
 * in this component (in memory only; nothing is persisted), so closing and
 * reopening the sheet keeps the thread while you stay in Budget.
 *
 * Writes are human-in-the-loop: addExpense/addIncome and the IOU writes
 * arrive as approval-requested tool parts, render as confirmation cards, and
 * only run on the server after Approve (`sendAutomaticallyWhen` resubmits
 * the thread with the approval attached). Reads run freely.
 *
 * Voice input records with MediaRecorder, transcribes server-side
 * (MAI-Transcribe 2.5) and drops the text into the box — never auto-sends.
 */
export function Chatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/chat" }),
    [],
  );
  const {
    messages,
    sendMessage,
    addToolApprovalResponse,
    status,
    error,
    stop,
    regenerate,
    clearError,
    setMessages,
  } = useChat<ChatMessage>({
    transport,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });

  const busy = status === "submitted" || status === "streaming";
  const pendingApproval = messages.some((message) =>
    message.parts.some(isApprovalRequested),
  );

  // ---------------------------------------------------------------- voice
  // Record → transcribe (MAI-Transcribe 2.5 via /api/chat/transcribe) →
  // drop the text into the box. It never submits: the user edits and sends.
  const [voiceState, setVoiceState] = useState<"idle" | "recording" | "transcribing">("idle");
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const voiceCancelledRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Capability, without a setState-in-effect: server snapshot is false (no
  // button in SSR HTML), the client snapshot decides on hydration.
  const voiceSupported = useSyncExternalStore(
    () => () => {},
    () =>
      typeof navigator !== "undefined" &&
      "mediaDevices" in navigator &&
      typeof MediaRecorder !== "undefined",
    () => false,
  );

  const cleanupVoice = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
  };

  // Leaving the sheet (or the app) mid-recording must not leave the mic live.
  useEffect(
    () => () => {
      voiceCancelledRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      cleanupVoice();
    },
    [],
  );

  const startRecording = async () => {
    if (voiceState !== "idle" || busy || pendingApproval) return;
    setVoiceError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setVoiceError("Microphone access was denied. Allow it in your browser settings, then try again.");
      return;
    }

    const mimeType = [
      "audio/mp4",
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/ogg;codecs=opus",
      "",
    ].find((candidate) => candidate === "" || MediaRecorder.isTypeSupported(candidate)) ?? "";

    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    chunksRef.current = [];
    voiceCancelledRef.current = false;
    recorderRef.current = recorder;
    streamRef.current = stream;

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      cleanupVoice();
      setRecordingSeconds(0);
      if (voiceCancelledRef.current) {
        setVoiceState("idle");
        return;
      }
      void (async () => {
        const type = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type });
        chunksRef.current = [];
        if (blob.size === 0) {
          setVoiceState("idle");
          setVoiceError("No audio was captured — try again.");
          return;
        }
        setVoiceState("transcribing");
        try {
          // Normalize to WAV first (the model rejects webm/opus); if decoding
          // ever fails, fall back to uploading the recording as-is.
          let upload: Blob = blob;
          let fileName = `recording.${type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm"}`;
          try {
            upload = await toMonoWav16k(blob);
            fileName = "recording.wav";
          } catch {
            // Keep the original container; some browsers' mp4 records fine.
          }
          const form = new FormData();
          form.append("file", new File([upload], fileName, { type: upload.type }));
          const res = await fetch("/api/chat/transcribe", { method: "POST", body: form });
          const data: unknown = await res.json().catch(() => null);
          if (!res.ok) {
            const serverError =
              data && typeof data === "object" && "error" in data
                ? String((data as { error: unknown }).error ?? "")
                : "";
            throw new Error(serverError || "Could not transcribe that audio. Try again.");
          }
          const text =
            data && typeof data === "object" && "text" in data
              ? String((data as { text: unknown }).text ?? "").trim()
              : "";
          if (!text) {
            setVoiceError("No speech detected — try again, closer to the microphone.");
          } else {
            // Into the box, NOT sent: the user edits and presses Send.
            setInput((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
            inputRef.current?.focus();
          }
        } catch (e) {
          // Our own route's messages are safe and specific (e.g. the 59s cap);
          // a raw TypeError just means the network never answered.
          setVoiceError(
            e instanceof Error && !(e instanceof TypeError) && e.message
              ? e.message
              : "Could not transcribe that. Check your connection and try again.",
          );
        } finally {
          setVoiceState("idle");
        }
      })();
    };

    recorder.start();
    setVoiceState("recording");
    setRecordingSeconds(0);
    timerRef.current = setInterval(() => {
      setRecordingSeconds((s) => {
        if (s + 1 >= MAX_RECORDING_SECONDS) {
          // The model caps audio at 59 seconds: finish gracefully at the
          // limit instead of recording audio that can only be rejected.
          if (recorderRef.current && recorderRef.current.state !== "inactive") {
            recorderRef.current.stop();
          }
          return s;
        }
        return s + 1;
      });
    }, 1000);
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    voiceCancelledRef.current = true;
    stopRecording();
  };

  const voiceActive = voiceState !== "idle";

  // Keep the newest message in view as the reply streams in.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, status, open]);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const text = input.trim();
    if (!text || busy || pendingApproval || voiceActive) return;
    clearError();
    setInput("");
    void sendMessage({ text });
  };

  /** Approve/deny a proposed write; the thread resubmits automatically. */
  const respond = (id: string, approved: boolean) =>
    void addToolApprovalResponse({ id, approved });

  const ask = (text: string) => {
    if (busy || pendingApproval || voiceActive) return;
    clearError();
    setInput("");
    void sendMessage({ text });
  };

  const newChat = () => {
    if (voiceState === "recording") cancelRecording();
    void stop();
    clearError();
    setMessages([]);
    inputRef.current?.focus();
  };

  const renderPart = (message: ChatMessage, part: MessagePart, index: number) => {
    const key = `${message.id}-${index}`;

    if (part.type === "text") {
      if (!part.text) return null;
      const isUser = message.role === "user";
      return (
        <div key={key} className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
          <div
            className={cn(
              "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm break-words",
              isUser
                ? "bg-primary text-primary-foreground rounded-br-md"
                : "bg-muted text-foreground rounded-bl-md",
            )}
          >
            <MarkdownMessage text={part.text} />
          </div>
        </div>
      );
    }

    if (part.type === "tool-listBudgets") {
      return (
        <div key={key} className="flex w-full justify-start">
          <BudgetsCard part={part} />
        </div>
      );
    }

    if (part.type === "tool-addExpense" || part.type === "tool-addIncome") {
      return (
        <div key={key} className="flex w-full justify-start">
          <MoneyApprovalCard
            kindLabel={part.type === "tool-addExpense" ? "expense" : "income"}
            part={part}
            onRespond={(id, approved) =>
              void addToolApprovalResponse({ id, approved })
            }
          />
        </div>
      );
    }

    const readCards: Record<string, React.ReactNode> = {
      "tool-getWeeklyStats": <WeeklyStatsCard part={part as Extract<MessagePart, { type: "tool-getWeeklyStats" }>} />,
      "tool-getMonthlyStats": <MonthlyStatsCard part={part as Extract<MessagePart, { type: "tool-getMonthlyStats" }>} />,
      "tool-getMonthlyExpenses": <MonthlyExpensesCard part={part as Extract<MessagePart, { type: "tool-getMonthlyExpenses" }>} />,
      "tool-getPeriodBreakdown": <PeriodBreakdownCard part={part as Extract<MessagePart, { type: "tool-getPeriodBreakdown" }>} />,
      "tool-listIOUs": <IouListCard part={part as Extract<MessagePart, { type: "tool-listIOUs" }>} />,
    };
    if (part.type in readCards) {
      return (
        <div key={key} className="flex w-full justify-start">
          {readCards[part.type]}
        </div>
      );
    }

    const budgetWriteCards: Record<string, React.ReactNode> = {
      "tool-createBudget": <CreateBudgetApprovalCard part={part as Extract<MessagePart, { type: "tool-createBudget" }>} onRespond={respond} />,
      "tool-editBudget": <EditBudgetApprovalCard part={part as Extract<MessagePart, { type: "tool-editBudget" }>} onRespond={respond} />,
      "tool-deleteBudget": <DeleteBudgetApprovalCard part={part as Extract<MessagePart, { type: "tool-deleteBudget" }>} onRespond={respond} />,
      "tool-editExpense": <EditExpenseApprovalCard part={part as Extract<MessagePart, { type: "tool-editExpense" }>} onRespond={respond} />,
    };
    if (part.type in budgetWriteCards) {
      return (
        <div key={key} className="flex w-full justify-start">
          {budgetWriteCards[part.type]}
        </div>
      );
    }

    if (part.type === "tool-addIOU") {
      return (
        <div key={key} className="flex w-full justify-start">
          <IouApprovalCard
            part={part}
            onRespond={(id, approved) =>
              void addToolApprovalResponse({ id, approved })
            }
          />
        </div>
      );
    }

    if (part.type === "tool-settleIOU" || part.type === "tool-removeIOU") {
      return (
        <div key={key} className="flex w-full justify-start">
          <IouRefApprovalCard
            part={part}
            ask={
              part.type === "tool-settleIOU"
                ? "Cross off this IOU as settled?"
                : "Remove this IOU permanently?"
            }
            onRespond={(id, approved) =>
              void addToolApprovalResponse({ id, approved })
            }
          />
        </div>
      );
    }

    return null;
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={open ? "Close chatbot" : "Open chatbot"}
          className={cn(
            "bg-primary text-primary-foreground focus-visible:ring-ring fixed right-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-50 grid size-12 place-items-center rounded-lg shadow-sm transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
            // On mobile the mini timer badge stacks above this corner; on
            // desktop the badge lives up top, so the corner is ours.
            "md:right-6 md:bottom-6",
          )}
        >
          <MessageCircle className="size-5" aria-hidden />
        </button>
      </SheetTrigger>

      <SheetContent
        side="right"
        // Desktop: 38% of the viewport wide. The data-[side=right]: variants
        // matter — they are the same variant stack as the Sheet's defaults
        // (w-3/4, sm:max-w-sm), so tailwind-merge drops those instead of the
        // higher-specificity defaults silently capping the width at ~15%.
        className="flex h-full w-full flex-col gap-0 p-0 data-[side=right]:w-[90vw] data-[side=right]:sm:w-[38vw] data-[side=right]:sm:max-w-none sm:min-w-[26rem]"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          inputRef.current?.focus();
        }}
      >
        <SheetHeader className="border-b px-4 py-3">
          <div className="flex items-center justify-between gap-2 pr-10">
            <div className="min-w-0">
              <SheetTitle>Assistant</SheetTitle>
              <SheetDescription>
                Your budget secretary — budgets, stats, expenses, income and
                IOUs. Saves only after you approve.
              </SheetDescription>
            </div>
            {messages.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={newChat}
                className="shrink-0"
              >
                <RotateCcw className="size-3.5" aria-hidden />
                New chat
              </Button>
            )}
          </div>
        </SheetHeader>

        <div
          ref={listRef}
          aria-live="polite"
          className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4"
        >
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <p className="text-muted-foreground max-w-60 text-sm">
                Ask about your money — budgets, this week or month, expenses,
                income, or who owes whom.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => ask(suggestion)}
                    className="border-border hover:bg-muted focus-visible:ring-ring rounded-full border px-3 py-1.5 text-label transition-colors focus-visible:ring-2 focus-visible:outline-none"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <div key={message.id} className="space-y-2">
                {message.parts.map((part, index) => renderPart(message, part, index))}
              </div>
            ))
          )}

          {status === "submitted" && (
            <p className="text-muted-foreground animate-pulse text-label">
              Thinking…
            </p>
          )}
        </div>

        <div className="border-t px-4 py-3">
          {error && (
            <div
              role="alert"
              className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-label text-destructive"
            >
              <span>Couldn&apos;t get a reply. Try again.</span>
              <button
                type="button"
                onClick={() => {
                  clearError();
                  void regenerate();
                }}
                className="shrink-0 font-medium underline underline-offset-4 focus-visible:outline-none"
              >
                Retry
              </button>
            </div>
          )}

          <form onSubmit={submit} className="flex items-end gap-2">
            <label htmlFor="chatbot-input" className="sr-only">
              Message the assistant
            </label>
            <Textarea
              id="chatbot-input"
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  submit();
                }
              }}
              rows={1}
              maxLength={4000}
              placeholder="Message the assistant…"
              className="min-h-11 max-h-32 flex-1 resize-none"
            />
            {voiceState === "recording" ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={cancelRecording}
                  aria-label="Cancel recording"
                  className="shrink-0"
                >
                  <X className="size-4" aria-hidden />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  onClick={stopRecording}
                  aria-label="Finish recording and transcribe"
                  className="shrink-0"
                >
                  <Square className="size-4" aria-hidden />
                </Button>
              </>
            ) : (
              <>
                {voiceState === "transcribing" ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    loading
                    disabled
                    aria-label="Transcribing your recording"
                    className="shrink-0"
                  />
                ) : (
                  voiceSupported && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => void startRecording()}
                      disabled={busy || pendingApproval}
                      aria-label="Record a voice message"
                      className="shrink-0"
                    >
                      <Mic className="size-4" aria-hidden />
                    </Button>
                  )
                )}
                {busy ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => void stop()}
                    aria-label="Stop generating"
                    className="shrink-0"
                  >
                    <Square className="size-4" aria-hidden />
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    size="icon"
                    disabled={!input.trim() || pendingApproval || voiceActive}
                    aria-label="Send message"
                    className="shrink-0"
                  >
                    <Send className="size-4" aria-hidden />
                  </Button>
                )}
              </>
            )}
          </form>
          {voiceError && (
            <p role="alert" className="text-destructive mt-2 text-label">
              {voiceError}
            </p>
          )}
          <p className="text-muted-foreground mt-2 text-micro">
            {pendingApproval
              ? "Approve or deny the change above to continue."
              : voiceState === "recording"
                ? `Recording ${Math.floor(recordingSeconds / 60)}:${String(recordingSeconds % 60).padStart(2, "0")} / 0:${MAX_RECORDING_SECONDS} — tap ■ to transcribe into the box, ✕ to discard.`
                : voiceState === "transcribing"
                  ? "Transcribing your recording…"
                  : "Enter to send · Shift+Enter for a new line. Expenses, income and IOU changes are saved only after you approve them."}
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
