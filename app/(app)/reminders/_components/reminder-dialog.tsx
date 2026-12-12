"use client";

import { useActionState, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ReminderType } from "@/lib/generated/prisma/client";
import {
  DEFAULT_REMIND_IN,
  DEFAULT_REMIND_RENEW,
  describeCycle,
  MAX_REMIND_DAYS,
  SUBSCRIPTION_CYCLES,
  type SubscriptionCycle,
} from "@/lib/subscriptions";
import { cn } from "@/lib/utils";
import { idleState } from "@/lib/validation";

import {
  createReminder,
  deleteReminder,
  toggleReminderCancelled,
  updateReminder,
} from "../actions";

export type ReminderDraft = {
  id?: string;
  type: ReminderType;
  title: string;
  /** YYYY-MM-DD shown in the form: the day, or a subscription's next renewal. */
  nextISO: string;
  /**
   * YYYY-MM-DD actually stored. Sent back unchanged when neither the date nor
   * the cycle is touched, so a 31st-of-the-month anchor doesn't collapse onto a clamped
   * 28 Feb just because the form was saved in February.
   */
  anchorISO: string;
  amountCents: number;
  cycle: SubscriptionCycle;
  accountEmail: string;
  remindDaysBefore: number;
  note: string;
  cancelled: boolean;
};

const TYPES: { value: ReminderType; label: string }[] = [
  { value: "PLAIN", label: "Reminder" },
  { value: "SUBSCRIPTION", label: "Subscription" },
];

/** Cents -> the decimal string the form edits. "125050" -> "1250.50". */
function rupeesInput(amountCents: number): string {
  if (amountCents === 0) return "";
  return amountCents % 100 === 0
    ? String(amountCents / 100)
    : (amountCents / 100).toFixed(2);
}

function choiceClass(active: boolean) {
  return cn(
    "focus-visible:ring-ring rounded-md border px-2 py-1.5 text-label transition-colors focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98]",
    active
      ? "border-primary bg-accent"
      : "border-border text-muted-foreground hover:border-primary/40",
  );
}

/**
 * Add or edit a reminder. A plain one asks for a task and a day; a
 * subscription also asks for its money. Same contract as the budget dialogs:
 * keyed by the draft at the call site, plain `useState` initialisers, no
 * effect copying props.
 */
export function ReminderDialog({
  draft,
  onClose,
}: {
  draft: ReminderDraft;
  onClose: () => void;
}) {
  const editing = Boolean(draft.id);
  const [state, formAction, pending] = useActionState(
    editing ? updateReminder : createReminder,
    idleState,
  );

  const [type, setType] = useState<ReminderType>(draft.type);
  const [title, setTitle] = useState(draft.title);
  const [amountText, setAmountText] = useState(() =>
    rupeesInput(draft.amountCents),
  );
  const [cycle, setCycle] = useState<SubscriptionCycle>(draft.cycle);
  const [date, setDate] = useState(draft.nextISO);
  const [email, setEmail] = useState(draft.accountEmail);
  const [remind, setRemind] = useState(String(draft.remindDaysBefore));
  const [note, setNote] = useState(draft.note);

  const isSubscription = type === "SUBSCRIPTION";

  // Each type opens at its own default lead time; switching type resets it.
  // Editing never switches type, so the stored value stands.
  const pickType = (next: ReminderType) => {
    setType(next);
    setRemind(
      String(next === "SUBSCRIPTION" ? DEFAULT_REMIND_RENEW : DEFAULT_REMIND_IN),
    );
  };

  useEffect(() => {
    if (state.status === "success") {
      toast.success(state.message ?? "Saved.");
      onClose();
    } else if (state.status === "error" && !state.fieldErrors) {
      toast.error(state.message);
    }
  }, [state, onClose]);

  const error = (field: string) =>
    state.status === "error" ? state.fieldErrors?.[field] : undefined;

  const withId = async (action: (formData: FormData) => Promise<void>) => {
    const formData = new FormData();
    formData.set("id", draft.id!);
    await action(formData);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">
            {editing ? `Edit ${draft.title}` : "New reminder"}
          </DialogTitle>
          <DialogDescription>
            {isSubscription
              ? "What it is, what it costs, and when it next renews."
              : "A task, and the day it's for."}
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-4">
          {draft.id && <input type="hidden" name="id" value={draft.id} />}
          {!editing && <input type="hidden" name="type" value={type} />}
          {isSubscription && (
            <input type="hidden" name="cycle" value={cycle} />
          )}
          <input
            type="hidden"
            name="date"
            value={
              date === draft.nextISO && cycle === draft.cycle
                ? draft.anchorISO
                : date
            }
          />

          {!editing && (
            <fieldset className="space-y-1.5">
              <legend className="mb-1.5 text-label font-medium">Type</legend>
              <div className="grid grid-cols-2 gap-1.5">
                {TYPES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => pickType(option.value)}
                    aria-pressed={type === option.value}
                    className={choiceClass(type === option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="reminder-title">
              {isSubscription ? "Name" : "Task"}
            </Label>
            <Input
              id="reminder-title"
              name="title"
              autoComplete="off"
              autoFocus={!editing}
              maxLength={80}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={
                isSubscription ? "Netflix, iCloud, gym…" : "Dentist appointment"
              }
            />
            {error("title") && (
              <p role="alert" className="text-destructive text-label">
                {error("title")}
              </p>
            )}
          </div>

          {isSubscription && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="reminder-amount">Renewal price</Label>
                <div className="relative">
                  <span className="text-muted-foreground absolute top-1/2 left-3 -translate-y-1/2 text-label">
                    Rs
                  </span>
                  <Input
                    id="reminder-amount"
                    name="amount"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={12}
                    value={amountText}
                    onChange={(event) => setAmountText(event.target.value)}
                    placeholder="1100"
                    className="pl-10 font-mono tabular-nums"
                  />
                </div>
                {error("amount") && (
                  <p role="alert" className="text-destructive text-label">
                    {error("amount")}
                  </p>
                )}
              </div>

              <fieldset className="space-y-1.5">
                <legend className="mb-1.5 text-label font-medium">
                  Billed
                </legend>
                <div className="grid grid-cols-3 gap-1.5">
                  {SUBSCRIPTION_CYCLES.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setCycle(option)}
                      aria-pressed={cycle === option}
                      className={choiceClass(cycle === option)}
                    >
                      {describeCycle(option)}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="reminder-date">
                {isSubscription ? "Next renewal" : "Date"}
              </Label>
              <Input
                id="reminder-date"
                type="date"
                required
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
              {error("date") && (
                <p role="alert" className="text-destructive text-label">
                  {error("date")}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reminder-remind">Remind me</Label>
              <div className="relative">
                <Input
                  id="reminder-remind"
                  name="remindDaysBefore"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_REMIND_DAYS}
                  value={remind}
                  onChange={(event) => setRemind(event.target.value)}
                  className="pr-24 font-mono tabular-nums"
                />
                <span className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-label">
                  days before
                </span>
              </div>
              {error("remindDaysBefore") && (
                <p role="alert" className="text-destructive text-label">
                  {error("remindDaysBefore")}
                </p>
              )}
            </div>
          </div>

          {isSubscription && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="reminder-email">Account email</Label>
                <Input
                  id="reminder-email"
                  name="accountEmail"
                  type="email"
                  autoComplete="off"
                  maxLength={120}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Which account it's billed to"
                />
                {error("accountEmail") && (
                  <p role="alert" className="text-destructive text-label">
                    {error("accountEmail")}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reminder-note">Note</Label>
                <Input
                  id="reminder-note"
                  name="note"
                  maxLength={200}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Optional. Family plan, card ending 4412…"
                />
              </div>
            </>
          )}

          <DialogFooter className="gap-2 sm:justify-between">
            {draft.id ? (
              <div className="flex gap-1">
                <ConfirmDialog
                  title={`Delete ${draft.title}?`}
                  description={
                    isSubscription
                      ? "It's removed completely. To stop tracking it but keep the record, mark it cancelled instead."
                      : "It's removed for good."
                  }
                  confirmLabel="Delete it"
                  onConfirm={async () => {
                    await withId(deleteReminder);
                    toast.success("Deleted.");
                    onClose();
                  }}
                  trigger={(open) => (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={open}
                      className="text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden />
                      Delete
                    </Button>
                  )}
                />
                {isSubscription && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await withId(toggleReminderCancelled);
                      toast.success(
                        draft.cancelled ? "Reactivated." : "Marked cancelled.",
                      );
                      onClose();
                    }}
                  >
                    {draft.cancelled ? "Reactivate" : "Mark cancelled"}
                  </Button>
                )}
              </div>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                Close
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : editing ? "Save" : "Add"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
