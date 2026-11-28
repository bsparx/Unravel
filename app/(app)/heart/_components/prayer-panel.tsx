"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { toast } from "sonner";

import { togglePrayer } from "@/app/(app)/prayers/actions";
import { InfoTip } from "@/components/info-tip";
import { SceneCard } from "@/components/scenes/scene-card";
import { TaskCheckbox } from "@/components/task-checkbox";
import { Button } from "@/components/ui/button";
import { formatMinuteOfDay } from "@/lib/block-math";
import type { PrayerHabitView } from "@/lib/heart-data";
import type { PrayerKind } from "@/lib/generated/prisma/client";
import { PRAYER_LABELS, type KazaDay, type KazaLedger, type PrayerMark } from "@/lib/prayer-math";
import type { PrayerItem } from "@/lib/prayers";
import { cn } from "@/lib/utils";

/** Past days shown before "Show older". */
const KAZA_ROWS = 7;

/**
 * The prayer tab: the lamplit town, kept by each day all five are prayed,
 * then today's five, Fajr to Isha, each with its window. A prayer is
 * checkable inside its own window, or afterwards once it closes: a "late"
 * row takes a check, so a prayer prayed late is still recorded. Upcoming
 * rows stay locked. The day turns over when Isha's window closes, 30
 * minutes before the next Fajr.
 *
 * Under them, kaza: every closed day's five, kept, with the missed ones
 * still to make up. Prayer is the one practice whose lost day can be won
 * back: a prayer made up counts for its own day, and a day with all five
 * in lights the town like any other.
 */
export function PrayerPanel({ view }: { view: PrayerHabitView }) {
  const { cycle, tending, kaza } = view;

  return (
    <div className="space-y-6">
      <SceneCard tab="prayer" tending={tending} />

      {!cycle ? (
        <p className="text-muted-foreground border-border/80 rounded-2xl border border-dashed px-4 py-8 text-center text-label">
          Prayer times are unavailable right now. They&apos;ll come back the next time the page loads.
        </p>
      ) : (
        <section aria-labelledby="prayer-today" className="border-border bg-card rounded-2xl border px-5 py-4 sm:px-6">
          <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="prayer-today" className="font-display flex items-center gap-1 text-xl">
              Today&apos;s prayers <InfoTip term="prayer" />
            </h2>
            <p className="text-muted-foreground text-micro tabular-nums">
              {cycle.items.filter((item) => item.status === "done").length} of {cycle.items.length} ·{" "}
              <Link href="/settings#heart" className="hover:text-foreground underline-offset-4 hover:underline">
                {cycle.city}
              </Link>
            </p>
          </div>
          <ul>
            {cycle.items.map((item) => (
              <PrayerRow key={item.prayer} item={item} dateISO={cycle.dateISO} />
            ))}
          </ul>
        </section>
      )}

      <KazaSection ledger={kaza} />
    </div>
  );
}

function KazaSection({ ledger }: { ledger: KazaLedger }) {
  const [showAll, setShowAll] = useState(false);
  if (ledger.days.length === 0) return null;

  const days = showAll ? ledger.days : ledger.days.slice(0, KAZA_ROWS);
  const hidden = ledger.days.length - days.length;

  return (
    <section aria-labelledby="prayer-kaza" className="border-border bg-card rounded-2xl border px-5 py-4 sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="prayer-kaza" className="font-display flex items-center gap-1 text-xl">
          Kaza <InfoTip term="kaza" />
        </h2>
        <p className="text-muted-foreground text-micro tabular-nums">
          {ledger.owed > 0 ? `${ledger.owed} to make up` : "Nothing to make up"}
        </p>
      </div>
      <p className="text-muted-foreground mt-1 max-w-prose text-label">
        Every day&apos;s five, kept. A prayer missed on a past day can be made up any time: pray it, then tap it. Once
        all five of a day are in, the day counts for the town again.
      </p>
      <ul aria-hidden className="text-muted-foreground mt-3 flex flex-wrap gap-x-4 gap-y-1 text-micro">
        <li className="flex items-center gap-1.5">
          <span className="bg-muted size-2.5 rounded-full" /> Prayed on the day
        </li>
        <li className="flex items-center gap-1.5">
          <span className="border-primary/60 bg-primary/15 size-2.5 rounded-full border" /> Made up
        </li>
        <li className="flex items-center gap-1.5">
          <span className="border-input size-2.5 rounded-full border border-dashed" /> Still owed
        </li>
      </ul>

      <ul className="mt-2">
        {days.map((day) => (
          <KazaRow key={day.dateISO} day={day} />
        ))}
      </ul>

      {hidden > 0 && (
        <Button variant="ghost" size="sm" className="text-muted-foreground -ml-2.5 mt-1" onClick={() => setShowAll(true)}>
          Show {hidden} older {hidden === 1 ? "day" : "days"}
        </Button>
      )}
    </section>
  );
}

function KazaRow({ day }: { day: KazaDay }) {
  return (
    <li className="border-border/60 border-b py-2.5 last:border-b-0 sm:flex sm:items-center sm:gap-4">
      <p className="mb-1.5 text-label tabular-nums sm:mb-0 sm:w-28 sm:shrink-0">
        {day.label}
        {day.owed === 0 && <span className="sr-only"> (all five in)</span>}
      </p>
      <ul className="grid flex-1 grid-cols-5 gap-1.5">
        {day.marks.map(({ prayer, mark }) => (
          <li key={prayer} className="min-w-0">
            <KazaChip dateISO={day.dateISO} dayLabel={day.label} prayer={prayer} mark={mark} />
          </li>
        ))}
      </ul>
    </li>
  );
}

const CHIP = "flex min-h-11 w-full min-w-0 items-center justify-center gap-1 rounded-xl px-1 text-micro";

/**
 * One prayer of a closed day. Prayed on the day, it's the record and stays
 * still. Owed, a tap makes it up; made up, a tap takes it back. The server
 * decides it's a kaza from the day, not from anything sent from here.
 */
function KazaChip({
  dateISO,
  dayLabel,
  prayer,
  mark,
}: {
  dateISO: string;
  dayLabel: string;
  prayer: PrayerKind;
  mark: PrayerMark;
}) {
  const label = PRAYER_LABELS[prayer];
  const [pending, startTransition] = useTransition();
  const [madeUp, setMadeUp] = useOptimistic(mark === "kaza");

  if (mark === "prayed") {
    return (
      <span className={cn(CHIP, "bg-muted text-muted-foreground")}>
        <Check className="hidden size-3 shrink-0 sm:block" aria-hidden />
        <span className="truncate">{label}</span>
        <span className="sr-only">, prayed on {dayLabel}</span>
      </span>
    );
  }

  const toggle = () => {
    startTransition(async () => {
      setMadeUp(!madeUp);
      try {
        const formData = new FormData();
        formData.set("prayer", prayer);
        formData.set("date", dateISO);
        await togglePrayer(formData);
      } catch {
        toast.error(`Couldn't mark ${label} made up. Please try again.`);
      }
    });
  };

  return (
    <button
      type="button"
      aria-pressed={madeUp}
      aria-label={`${label}, ${dayLabel}: ${madeUp ? "made up" : "owed"}`}
      aria-busy={pending}
      disabled={pending}
      onClick={toggle}
      className={cn(
        CHIP,
        "border transition-colors focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-[3px] disabled:opacity-60",
        madeUp
          ? "border-primary/60 bg-primary/15 text-foreground hover:bg-primary/20"
          : "border-input text-muted-foreground hover:border-primary/60 hover:text-foreground border-dashed",
      )}
    >
      {madeUp && <Check className="hidden size-3 shrink-0 sm:block" aria-hidden />}
      <span className="truncate">{label}</span>
    </button>
  );
}

function PrayerRow({ item, dateISO }: { item: PrayerItem; dateISO: string }) {
  const checkable = item.status === "active" || item.status === "missed";

  // Returns the action's promise: TaskCheckbox holds its own transition open
  // on it, which is what keeps the pending ring showing for the round trip.
  const handleToggle = async (next: boolean) => {
    if (next && !checkable) return;
    const formData = new FormData();
    formData.set("prayer", item.prayer);
    formData.set("date", dateISO);
    await togglePrayer(formData);
  };

  const range = (
    <>
      <span className="tabular-nums">{formatMinuteOfDay(item.startMin)}</span>
      <span aria-hidden>–</span>
      <span className="tabular-nums">{formatMinuteOfDay(item.endMin % 1440)}</span>
      {item.endMin > 1440 && (
        <span className="text-muted-foreground/70" aria-hidden>
          {" "}+1
        </span>
      )}
    </>
  );

  const tag =
    item.status === "active" ? (
      <span className="text-primary font-medium">now</span>
    ) : item.status === "upcoming" ? (
      <span className="text-muted-foreground/70">later</span>
    ) : item.status === "missed" ? (
      <span className="text-muted-foreground/70">late</span>
    ) : (
      <span className="text-muted-foreground/70">done</span>
    );

  return (
    <li className="group pending-sweep border-border/60 border-b last:border-b-0">
      <div className="flex items-center gap-3 py-2.5">
        {item.status === "done" || checkable ? (
          <TaskCheckbox done={item.status === "done"} label={`Prayed ${item.label}`} onToggle={handleToggle} />
        ) : (
          <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-input opacity-50">
            <Check className="size-3 opacity-0" strokeWidth={3} />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p className={cn("text-body", item.status === "done" && "text-muted-foreground")}>{item.label}</p>
          <p
            className={cn(
              "text-muted-foreground text-micro tabular-nums",
              (item.status === "upcoming" || item.status === "missed") && "opacity-70",
            )}
          >
            {range}
          </p>
        </div>

        {tag}
      </div>
    </li>
  );
}
