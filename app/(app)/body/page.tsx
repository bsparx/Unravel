import type { ComponentProps } from "react";
import Link from "next/link";
import { Settings2 } from "lucide-react";

import { InfoTip } from "@/components/info-tip";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { bodyEnabled, getFasting } from "@/lib/body-data";
import { enabledBodyTabs, type BodyEnabled, type BodyTab } from "@/lib/body-tabs";
import { prisma } from "@/lib/db";
import { toISODate, todayLocal } from "@/lib/dates";
import type { User } from "@/lib/generated/prisma/client";
import { getMedicines } from "@/lib/medicines-data";
import {
  describeSchedule,
  exercisesSchedule as resolveExercisesSchedule,
  resolveDayTabs,
  schedulePredicate,
} from "@/lib/practice-schedule";
import { historySince, scheduledByWeekdays, tend } from "@/lib/tending";

import { BodyBoard } from "./_components/body-board";
import { ExercisesView } from "./_components/exercises-view";

export const metadata = { title: "Body" };

export type ExercisesData = ComponentProps<typeof ExercisesView>;

/**
 * Body's sections, each switchable in Settings: corrective exercises,
 * fasting (intermittent or Islamic), and medicines (daily checklist for
 * active prescriptions). Only what's on is loaded.
 */
export default async function BodyPage({ searchParams }: PageProps<"/body">) {
  const user = await requireUser();
  const enabled = bodyEnabled(user);
  const [params, exercises, fasting, medicines] = await Promise.all([
    searchParams,
    enabled.exercises ? loadExercises(user) : null,
    enabled.fasting ? getFasting(user) : null,
    enabled.medicines ? getMedicines(user) : null,
  ]);
  const raw = Array.isArray(params.tab) ? params.tab[0] : params.tab;

  const enabledTabs = enabledBodyTabs(enabled);
  const exercisesActiveToday = exercises
    ? exercises.tending.todayScheduled ||
      (user.bodyExercisesScheduleMode !== "alternating" && exercises.routineId === null)
    : false;
  const fastingActiveToday = fasting
    ? fasting.tending.todayScheduled || Boolean(fasting.open)
    : false;
  const scheduledToday: Record<BodyTab, boolean> = {
    exercises: exercisesActiveToday,
    fasting: fastingActiveToday,
    medicines: enabled.medicines,
  };
  const { activeTabs, offDayTabs, initialTab } = resolveDayTabs(
    enabledTabs,
    (tab) => scheduledToday[tab],
    raw,
  );

  const exercisesLabel = exercises
    ? exercises.routineId === null && user.bodyExercisesScheduleMode !== "alternating"
      ? "Routine days"
      : describeSchedule(resolveExercisesSchedule(user, exercises.daysOfWeek))
    : "Routine days";
  const scheduleLabels: Record<BodyTab, string> = {
    exercises: exercisesLabel,
    fasting: fasting?.scheduleLabel ?? "Every day",
    medicines: "Every day",
  };

  const activeEnabled: BodyEnabled = {
    exercises: activeTabs.includes("exercises"),
    fasting: activeTabs.includes("fasting"),
    medicines: activeTabs.includes("medicines"),
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-8 md:px-8 md:py-12">
      <header className="mb-8">
        <h1 className="text-display">
          Body <InfoTip term="body" className="ml-1" />
        </h1>
        {enabledTabs.length > 0 && activeTabs.length > 0 && (
          <p className="text-muted-foreground mt-2 max-w-prose text-body">{intro(activeEnabled)}</p>
        )}
      </header>

      {enabledTabs.length > 0 ? (
        <BodyBoard
          initialTab={initialTab}
          activeTabs={activeTabs}
          offDayTabs={offDayTabs}
          scheduleLabels={scheduleLabels}
          exercises={exercises}
          fasting={fasting}
          medicines={medicines}
        />
      ) : (
        <div className="border-border mx-auto max-w-md rounded-2xl border border-dashed px-6 py-14 text-center">
          <p className="font-display text-2xl">Body is switched off</p>
          <p className="text-muted-foreground mt-2 text-body">
            Exercises, fasting and medicines can each be turned on in Settings, together or on their own.
          </p>
          <Button asChild className="mt-6 rounded-full">
            <Link href="/settings#body">
              <Settings2 className="size-4" aria-hidden />
              Choose sections
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}

function intro(enabled: BodyEnabled): string {
  const parts: string[] = [];
  if (enabled.exercises) parts.push("your week of exercises");
  if (enabled.fasting) parts.push("the hours you eat in");
  if (enabled.medicines) parts.push("your daily medicines");
  if (parts.length === 0) return "";
  if (parts.length === 1) {
    return enabled.fasting && !enabled.exercises && !enabled.medicines
      ? "The hours you eat in, and the fasts between."
      : `${parts[0][0].toUpperCase()}${parts[0].slice(1)}.`;
  }
  const head = parts.slice(0, -1).join(", ");
  const joined = `${head}, and ${parts[parts.length - 1]}`;
  return `${joined[0].toUpperCase()}${joined.slice(1)}.`;
}

async function loadExercises(user: User): Promise<ExercisesData> {
  const [exercises, routine, checkoffs] = await Promise.all([
    prisma.exercise.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.exerciseRoutine.findFirst({
      where: { userId: user.id },
      include: { exercises: { include: { exercise: true } } },
    }),
    // Every check-off day ever logged, for the Exercises scene (lib/tending.ts).
    prisma.exerciseCheckoff.findMany({
      where: { userId: user.id },
      select: { date: true, exerciseId: true },
    }),
  ]);

  const today = todayLocal(user.timezone);
  const todayISO = toISODate(today);
  const dayLabel = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  const countsByDay = new Map<string, number>();
  const checkedTodayIds: string[] = [];
  for (const row of checkoffs) {
    const iso = toISODate(row.date);
    countsByDay.set(iso, (countsByDay.get(iso) ?? 0) + 1);
    if (iso === todayISO) checkedTodayIds.push(row.exerciseId);
  }

  const daysOfWeek = routine?.daysOfWeek ?? [];
  // Exercises schedules by its routine's training days — unless Settings put
  // it on an every-other-day run anchored on a fixed epoch day.
  const schedule = resolveExercisesSchedule(user, daysOfWeek);
  const isScheduled =
    schedule.mode === "alternating"
      ? schedulePredicate(schedule)
      : daysOfWeek.length > 0
        ? scheduledByWeekdays(daysOfWeek)
        : () => false;

  const tending = tend(
    historySince(
      todayISO,
      countsByDay.keys(),
      (date) => dayLabel.format(date),
      isScheduled,
    ),
  );

  const dayNotes = Object.fromEntries(
    [...countsByDay].map(([iso, count]) => [
      iso,
      `${count} ${count === 1 ? "exercise" : "exercises"}`,
    ]),
  );

  const detail = (exercise: (typeof exercises)[number]) => ({
    id: exercise.id,
    name: exercise.name,
    equipment: exercise.equipment,
    goal: exercise.goal,
    type: exercise.type,
    difficulty: exercise.difficulty,
    bodyParts: exercise.bodyParts,
    instructions: exercise.instructions,
    prescription: exercise.prescription,
    videoUrl: exercise.videoUrl,
  });

  return {
    // The week's "today" chip. Server-computed because a weekday doesn't
    // change mid-session, so there's nothing to hydrate-mismatch.
    todayDow: today.getUTCDay(),
    sceneEnabled: user.bodyExercisesSceneEnabled,
    tending,
    dayNotes,
    checkedTodayIds,
    routineId: routine?.id ?? null,
    equipment: routine?.equipment ?? "MIX",
    difficulty: routine?.difficulty ?? "CHALLENGING",
    focusParts: routine?.focusParts ?? [],
    daysOfWeek,
    dayTypes: routine?.dayTypes ?? [],
    slots:
      routine?.exercises.map((slot) => ({
        dayOfWeek: slot.dayOfWeek,
        position: slot.position,
        swapped: slot.swapped,
        exercise: detail(slot.exercise),
      })) ?? [],
    catalog: exercises.map(detail),
  };
}
