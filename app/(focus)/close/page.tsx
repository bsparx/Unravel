import { getStatsRange } from "@/app/(app)/stats/_lib/queries";
import { requireUser } from "@/lib/auth";
import { parseCloseStep } from "@/lib/close-ritual";
import {
  addDays,
  formatFullDate,
  toISODate,
  todayLocal,
} from "@/lib/dates";
import { prisma } from "@/lib/db";
import { clampFrogCount } from "@/lib/frogs";
import { getFrogDays } from "@/lib/frogs-data";
import {
  ENDING_SUMMARY_LOOKBACK_DAYS,
  parseMissedNotes,
} from "@/lib/ending-summary";

import { StepEndingSummary } from "./_components/step-ending-summary";
import {
  StepFrogs,
  StepHandoff,
  StepWorry,
} from "./_components/steps";

export const metadata = { title: "Close the day" };

export default async function ClosePage({
  searchParams,
}: PageProps<"/close">) {
  const user = await requireUser();

  // Next 16: searchParams is a Promise. The step lives here rather than in
  // state so the back button works, a refresh doesn't restart the ritual, and
  // a notification can deep-link straight to a step.
  const params = await searchParams;
  const includeSummary = user.endingSummaryEnabled;
  // Tomorrow's frogs are a step unless they're chosen on the day instead.
  const includeFrogs = user.frogAtClose;
  const step = parseCloseStep(
    Array.isArray(params.step) ? params.step[0] : params.step,
    includeSummary,
    includeFrogs,
  );

  const today = todayLocal(user.timezone);
  const tomorrow = addDays(today, 1);
  const todayLabel = formatFullDate(today);

  if (step === "summary") {
    const from = addDays(today, -(ENDING_SUMMARY_LOOKBACK_DAYS - 1));
    const [range, existing] = await Promise.all([
      getStatsRange(user, from, today),
      prisma.endingSummary.findUnique({
        where: { userId_date: { userId: user.id, date: today } },
        select: {
          keepDoing: true,
          tryTomorrow: true,
          avoid: true,
          missedNotes: true,
        },
      }),
    ]);

    return (
      <StepEndingSummary
        todayISO={toISODate(today)}
        todayLabel={todayLabel}
        items={range.items}
        days={range.days.map((day) => ({
          iso: day.iso,
          weekday: day.weekday,
          productiveSeconds: day.productiveSeconds,
          items: day.items,
        }))}
        initial={{
          keepDoing: existing?.keepDoing ?? "",
          tryTomorrow: existing?.tryTomorrow ?? "",
          avoid: existing?.avoid ?? "",
          missedNotes: parseMissedNotes(existing?.missedNotes),
        }}
        alreadySaved={Boolean(existing)}
        includeFrogs={includeFrogs}
      />
    );
  }

  if (step === "one-thing") {
    // When Ending Summary is off, still show unfinished habits on /close so the
    // user can jump back or note why they slipped.
    const [[day], todayRange, existing] = await Promise.all([
      getFrogDays(user, [tomorrow]),
      includeSummary ? Promise.resolve(null) : getStatsRange(user, today, today),
      includeSummary
        ? Promise.resolve(null)
        : prisma.endingSummary.findUnique({
            where: { userId_date: { userId: user.id, date: today } },
            select: { missedNotes: true },
          }),
    ]);

    return (
      <StepFrogs
        day={day}
        count={clampFrogCount(user.frogCount)}
        dateLabel={todayLabel}
        includeSummary={includeSummary}
        todayItems={todayRange?.items}
        todayRecord={todayRange?.days[0] ?? null}
        initialMissedNotes={parseMissedNotes(existing?.missedNotes)}
      />
    );
  }

  if (step === "worry") {
    const existing = await prisma.journalEntry.findUnique({
      where: {
        userId_date_kind: { userId: user.id, date: today, kind: "WORRY" },
      },
      select: { body: true },
    });
    return (
      <StepWorry
        initial={existing?.body ?? ""}
        dateLabel={todayLabel}
        includeSummary={includeSummary}
        includeFrogs={includeFrogs}
      />
    );
  }

  const [tomorrowFrogs] = await getFrogDays(user, [tomorrow]);
  return (
    <StepHandoff
      frogs={tomorrowFrogs.frogs.map((frog) => frog.title)}
      dateLabel={todayLabel}
      includeSummary={includeSummary}
      includeFrogs={includeFrogs}
    />
  );
}
