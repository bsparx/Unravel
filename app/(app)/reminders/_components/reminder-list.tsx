"use client";

import { useState } from "react";
import { CalendarClock, Plus } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { formatDateWithWeekday, toISODate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { ReminderView } from "@/lib/reminders-data";
import {
  DEFAULT_REMIND_IN,
  describeCycle,
  renewalLabel,
} from "@/lib/subscriptions";
import { cn } from "@/lib/utils";

import { ReminderDialog, type ReminderDraft } from "./reminder-dialog";

/**
 * The page body. Read top to bottom in the order they matter: what's due now,
 * what's still coming, then the past and cancelled ones folded away.
 */
export function ReminderList({
  rows,
  todayISO,
  headline,
}: {
  rows: ReminderView[];
  todayISO: string;
  headline: string;
}) {
  const [draft, setDraft] = useState<ReminderDraft | null>(null);
  const today = new Date(`${todayISO}T00:00:00Z`);

  const due = rows.filter((row) => row.due);
  const later = rows.filter(
    (row) => !row.due && !row.past && !row.subscription?.cancelled,
  );
  const past = rows.filter((row) => row.past);
  const cancelled = rows.filter((row) => row.subscription?.cancelled);

  const openNew = () =>
    setDraft({
      type: "PLAIN",
      title: "",
      amountCents: 0,
      cycle: "MONTHLY",
      nextISO: todayISO,
      anchorISO: todayISO,
      accountEmail: "",
      remindDaysBefore: DEFAULT_REMIND_IN,
      note: "",
      cancelled: false,
    });

  const openEdit = (row: ReminderView) => {
    const sub = row.subscription;
    setDraft({
      id: row.id,
      type: row.type,
      title: row.title,
      amountCents: sub?.amountCents ?? 0,
      cycle: sub?.cycle ?? "MONTHLY",
      nextISO: toISODate(row.next),
      anchorISO: toISODate(row.date),
      accountEmail: sub?.accountEmail ?? "",
      remindDaysBefore: row.remindDaysBefore,
      note: sub?.note ?? "",
      cancelled: sub?.cancelled ?? false,
    });
  };

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-display">Reminders</h1>
          <p className="text-muted-foreground mt-1 max-w-[65ch] text-label">
            {headline}
          </p>
        </div>
        <Button onClick={openNew} className="active:scale-[0.98]">
          <Plus className="size-4" aria-hidden />
          Add
        </Button>
      </header>

      {rows.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No reminders yet"
          description="Add a task with its day, like a dentist appointment, or a subscription with its price and renewal. Your Day page shows each one when it's due."
          action={
            <Button size="sm" onClick={openNew}>
              <Plus className="size-4" aria-hidden />
              Add a reminder
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {due.length > 0 && (
            <section
              aria-labelledby="coming-up"
              className="border-border border-l-destructive bg-card rounded-lg border border-l-4"
            >
              <h2
                id="coming-up"
                className="text-title text-destructive flex items-center gap-2 border-b px-4 py-3"
              >
                <CalendarClock className="size-4" aria-hidden />
                Coming up
              </h2>
              <ul className="divide-y">
                {due.map((row) => (
                  <Row
                    key={row.id}
                    row={row}
                    when={renewalLabel(row.next, today)}
                    urgent={row.daysUntil <= 1}
                    onEdit={openEdit}
                  />
                ))}
              </ul>
            </section>
          )}

          {later.length > 0 && (
            <section
              aria-labelledby="upcoming"
              className="border-border bg-card rounded-lg border"
            >
              <h2 id="upcoming" className="text-title border-b px-4 py-3">
                {due.length > 0 ? "Later" : "Upcoming"}
              </h2>
              <ul className="divide-y">
                {later.map((row) => (
                  <Row
                    key={row.id}
                    row={row}
                    when={formatDateWithWeekday(row.next)}
                    onEdit={openEdit}
                  />
                ))}
              </ul>
            </section>
          )}

          {past.length > 0 && (
            <details className="group border-border rounded-lg border">
              <summary className="text-muted-foreground hover:text-foreground focus-visible:ring-ring cursor-pointer rounded-lg px-4 py-3 text-label transition-colors focus-visible:ring-2 focus-visible:outline-none">
                Past ({past.length})
              </summary>
              <ul className="divide-y border-t">
                {past.map((row) => (
                  <Row
                    key={row.id}
                    row={row}
                    when={formatDateWithWeekday(row.next)}
                    onEdit={openEdit}
                  />
                ))}
              </ul>
            </details>
          )}

          {cancelled.length > 0 && (
            <details className="group border-border rounded-lg border">
              <summary className="text-muted-foreground hover:text-foreground focus-visible:ring-ring cursor-pointer rounded-lg px-4 py-3 text-label transition-colors focus-visible:ring-2 focus-visible:outline-none">
                Cancelled ({cancelled.length})
              </summary>
              <ul className="divide-y border-t">
                {cancelled.map((row) => (
                  <Row
                    key={row.id}
                    row={row}
                    when="Cancelled"
                    onEdit={openEdit}
                  />
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      {draft && (
        <ReminderDialog
          key={draft.id ?? "new"}
          draft={draft}
          onClose={() => setDraft(null)}
        />
      )}
    </>
  );
}

function Row({
  row,
  when,
  urgent = false,
  onEdit,
}: {
  row: ReminderView;
  /** The right-hand date line: relative when soon, a date otherwise. */
  when: string;
  urgent?: boolean;
  onEdit: (row: ReminderView) => void;
}) {
  const sub = row.subscription;
  const cancelled = sub?.cancelled ?? false;

  return (
    <li>
      <button
        type="button"
        onClick={() => onEdit(row)}
        className="hover:bg-accent/40 focus-visible:ring-ring flex w-full items-center gap-4 px-4 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
      >
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "text-title block truncate",
              cancelled && "text-muted-foreground line-through",
            )}
          >
            {row.title}
          </span>
          {sub && (
            <span className="text-muted-foreground block truncate text-micro">
              {sub.accountEmail ?? "No account email"}
            </span>
          )}
        </span>

        <span className="shrink-0 text-right">
          {sub && (
            <span
              className={cn(
                "block font-mono text-title tabular-nums",
                cancelled && "text-muted-foreground line-through",
              )}
            >
              {formatMoney(sub.amountCents)}
            </span>
          )}
          <span
            className={cn(
              "block text-micro",
              urgent ? "text-destructive font-medium" : "text-muted-foreground",
            )}
          >
            {sub && !cancelled ? `${describeCycle(sub.cycle)} · ${when}` : when}
          </span>
        </span>
      </button>
    </li>
  );
}
