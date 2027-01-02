"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isValidTimeZone, toISODate, todayLocal } from "@/lib/dates";
import {
  PRACTICE_SCHEDULE_COLUMNS,
  choiceToSchedule,
  encodeExercisesAnchor,
  type JsonSchedulablePractice,
  type ScheduleChoice,
} from "@/lib/practice-schedule";
import {
  generateDesktopToken,
  sanitizeDeviceLabel,
} from "@/lib/desktop-auth-utils";
import {
  type ActionState,
  cuid,
  fieldErrorsFrom,
  formValues,
  settingsSchema,
} from "@/lib/validation";

/** A picker choice out of its hidden JSON field, or null when it isn't one.
 *  Lenient on purpose — see the fasting note in `updateSettings`. */
function safeParseChoice(raw: string): ScheduleChoice | null {
  try {
    const value = JSON.parse(raw) as ScheduleChoice;
    if (value?.mode !== "weekdays" && value?.mode !== "alternating") return null;
    const days = (value.daysOfWeek ?? []).filter(
      (d) => Number.isInteger(d) && d >= 0 && d <= 6,
    );
    return {
      mode: value.mode,
      daysOfWeek: [...new Set(days)].sort((a, b) => a - b),
      startOffset: value.startOffset === 1 ? 1 : 0,
    };
  } catch {
    return null;
  }
}

export async function updateSettings(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const values = formValues(formData);

  // Checkboxes are simply absent when unchecked.
  for (const key of [
    "autoStartBreaks",
    "autoStartNextFocus",
    "soundEnabled",
    "hapticsEnabled",
    "returnAlertsEnabled",
    "prayerRemindersEnabled",
    "mindWoopEnabled",
    "mindDisputationEnabled",
    "mindGratitudeEnabled",
    "mindDuaEnabled",
    "mindMeditationEnabled",
    "mindReadingEnabled",
    "mindBrainDumpEnabled",
    "mindJournalEnabled",
    "mindMantraEnabled",
    "heartRecitationEnabled",
    "bodyExercisesEnabled",
    "bodyFastingEnabled",
    "bodyMedicinesEnabled",
    "bodyExercisesSceneEnabled",
    "bodyFastingSceneEnabled",
    "skillDevelopmentEnabled",
    "skillFrogEnabled",
    "skillCookingEnabled",
    "endingSummaryEnabled",
    "frogAtClose",
  ]) {
    values[key] = values[key] === "on" || values[key] === "true";
  }

  const parsed = settingsSchema.safeParse(values);

  if (!parsed.success) {
    return {
      status: "error",
      message: "Some of that didn't look right.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }

  const input = parsed.data;

  // The fasting schedule choice rides the same hidden-field shape as the
  // others but isn't part of settingsSchema (its weekdays already are, as
  // fastDaysOfWeek) — parse it here, leniently: a malformed one leaves the
  // fasting schedule where it was rather than failing the whole save.
  const fastChoiceRaw = values.fastSchedule;
  const fastChoice: ScheduleChoice | null =
    typeof fastChoiceRaw === "string" ? safeParseChoice(fastChoiceRaw) : null;

  if (!isValidTimeZone(input.timezone)) {
    return {
      status: "error",
      message: "That timezone isn't one this browser knows about.",
      fieldErrors: { timezone: "Pick one from the list." },
    };
  }

  if (input.fastEatStart === input.fastEatEnd) {
    return {
      status: "error",
      message: "The eating window needs to open and close at different times.",
      fieldErrors: { fastEatEnd: "Pick a different closing time." },
    };
  }

  if (input.longBreakMinutes < input.shortBreakMinutes) {
    return {
      status: "error",
      message: "A long break should be at least as long as a short one.",
      fieldErrors: { longBreakMinutes: "Make this the longer of the two." },
    };
  }

  // Practice schedules: picker choices become stored schedules anchored on
  // the user's own today, so an alternating run's parity is the one the
  // picker previewed. A practice that arrived unchecked (switched off, so
  // no picker rendered) keeps the schedule it had.
  const todayISO = toISODate(todayLocal(input.timezone));
  const scheduleData: Record<string, unknown> = {};
  const jsonPractices: {
    practice: JsonSchedulablePractice;
    choice: ScheduleChoice | undefined;
  }[] = [
    { practice: "braindump", choice: input.mindBrainDumpSchedule },
    { practice: "journal", choice: input.mindJournalSchedule },
    { practice: "meditate", choice: input.mindMeditationSchedule },
    { practice: "reading", choice: input.mindReadingSchedule },
    { practice: "wishes", choice: input.mindWoopSchedule },
    { practice: "disputations", choice: input.mindDisputationSchedule },
    { practice: "mantra", choice: input.mindMantraSchedule },
    { practice: "gratitude", choice: input.mindGratitudeSchedule },
    { practice: "dua", choice: input.mindDuaSchedule },
    { practice: "recitation", choice: input.heartRecitationSchedule },
    { practice: "development", choice: input.skillDevelopmentSchedule },
    { practice: "frog", choice: input.skillFrogSchedule },
  ];
  for (const { practice, choice } of jsonPractices) {
    if (choice) {
      scheduleData[PRACTICE_SCHEDULE_COLUMNS[practice]] = choiceToSchedule(choice, todayISO);
    }
  }
  // Fasting keeps its weekdays in fastDaysOfWeek; this save writes both the
  // mode and the picked weekdays when in weekdays mode, and in alternating
  // mode the anchor instead. Without a choice the mode is untouched too (the
  // form always sends one when fasting is on, and carries the opening choice
  // when it's off).
  const fastSchedule = fastChoice ? choiceToSchedule(fastChoice, todayISO) : null;
  const fastData: Record<string, unknown> = {};
  if (fastSchedule) {
    fastData.fastScheduleMode = fastSchedule.mode;
    if (fastSchedule.mode === "alternating") {
      fastData.fastAlternatingAnchor = fastSchedule.anchor;
    } else {
      fastData.fastAlternatingAnchor = null;
      fastData.fastDaysOfWeek = fastSchedule.daysOfWeek;
    }
  }
  // Exercises: weekdays live in the routine; in alternating mode we store the
  // anchor as a fixed epoch day in bodyExercisesScheduleStartOffset so parity
  // stays anchored across days rather than sliding with "today".
  const exercisesStartValue =
    input.bodyExercisesScheduleMode === "alternating"
      ? encodeExercisesAnchor(todayISO, input.bodyExercisesScheduleStartOffset)
      : 0;

  await prisma.user.update({
    where: { id: user.id },
    data: {
      timezone: input.timezone,
      weekStart: input.weekStart,
      pomodoroSeconds: input.pomodoroMinutes * 60,
      shortBreakSeconds: input.shortBreakMinutes * 60,
      longBreakSeconds: input.longBreakMinutes * 60,
      longBreakEvery: input.longBreakEvery,
      autoStartBreaks: input.autoStartBreaks,
      autoStartNextFocus: input.autoStartNextFocus,
      soundEnabled: input.soundEnabled,
      hapticsEnabled: input.hapticsEnabled,
      returnAlertsEnabled: input.returnAlertsEnabled,
      prayerRemindersEnabled: input.prayerRemindersEnabled,
      prayerCity: input.prayerCity ?? null,
      mindWoopEnabled: input.mindWoopEnabled,
      mindDisputationEnabled: input.mindDisputationEnabled,
      mindGratitudeEnabled: input.mindGratitudeEnabled,
      mindDuaEnabled: input.mindDuaEnabled,
      mindMeditationEnabled: input.mindMeditationEnabled,
      mindReadingEnabled: input.mindReadingEnabled,
      mindBrainDumpEnabled: input.mindBrainDumpEnabled,
      mindJournalEnabled: input.mindJournalEnabled,
      mindMantraEnabled: input.mindMantraEnabled,
      heartRecitationEnabled: input.heartRecitationEnabled,
      gratitudeTemplate: input.gratitudeTemplate,
      gratitudeCount: input.gratitudeCount,
      duaTemplate: input.duaTemplate,
      duaCount: input.duaCount,
      bodyExercisesEnabled: input.bodyExercisesEnabled,
      bodyFastingEnabled: input.bodyFastingEnabled,
      bodyMedicinesEnabled: input.bodyMedicinesEnabled,
      bodyExercisesSceneEnabled: input.bodyExercisesSceneEnabled,
      bodyFastingSceneEnabled: input.bodyFastingSceneEnabled,
      skillDevelopmentEnabled: input.skillDevelopmentEnabled,
      skillFrogEnabled: input.skillFrogEnabled,
      skillCookingEnabled: input.skillCookingEnabled,
      endingSummaryEnabled: input.endingSummaryEnabled,
      frogAtClose: input.frogAtClose,
      statsWindowDays: input.statsWindowDays,
      fastKind: input.fastKind,
      fastEatStart: input.fastEatStart,
      fastEatEnd: input.fastEatEnd,
      fastDaysOfWeek: input.fastDaysOfWeek,
      bodyExercisesScheduleMode: input.bodyExercisesScheduleMode,
      bodyExercisesScheduleStartOffset: exercisesStartValue,
      ...scheduleData,
      ...fastData,
    },
  });

  revalidatePath("/", "layout");
  return { status: "success", message: "Settings saved." };
}

/**
 * Called once from the client on first load, while the timezone is still the
 * UTC default. Never overwrites a zone the user chose themselves.
 */
export async function adoptBrowserTimezone(timezone: string): Promise<void> {
  const user = await requireUser();

  if (user.timezone !== "UTC") return;
  if (!isValidTimeZone(timezone)) return;

  await prisma.user.update({
    where: { id: user.id },
    data: { timezone },
  });

  revalidatePath("/", "layout");
}

type ResetResult = { ok: true } | { ok: false; message: string };

/**
 * Reset all progress: every logged day and every minute on the clock, and
 * nothing else. Habits, schedules, projects, tags, money and the rest of the
 * structure stand exactly as they are.
 *
 * The blast radius is exactly two tables. Every tally, streak and "missed day"
 * is derived from these rows at read time — there are no counters anywhere to
 * rewrite — so deleting the history zeroes the numbers.
 *
 * FocusSession goes first on purpose: its `occurrenceId` is SetNull, so
 * deleting occurrences alone would orphan sessions that still bill time on
 * /stats (the trap `deleteHabit` documents). SessionInterval cascades from
 * the sessions, so two deletes are the whole job.
 *
 * The typed confirmation in the UI is friction, not security. The guard here
 * is the user's own session and the userId on every delete.
 */
export async function resetAllProgress(): Promise<ResetResult> {
  const user = await requireUser();

  try {
    await prisma.$transaction(
      [
        prisma.focusSession.deleteMany({ where: { userId: user.id } }),
        prisma.taskOccurrence.deleteMany({ where: { userId: user.id } }),
      ],
      // Two bulk deletes over the HTTP pooler can spend ~400ms each; the
      // default 5s budget is tight enough to trip P2028.
      { timeout: 20_000 },
    );
  } catch {
    return { ok: false, message: "Nothing was reset. Try again." };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function createManualDesktopToken(
  rawLabel: string,
): Promise<
  | { status: "success"; rawToken: string; label: string }
  | { status: "error"; message: string }
> {
  const user = await requireUser();
  const label = sanitizeDeviceLabel(rawLabel);
  const { rawToken, tokenHash, prefix } = generateDesktopToken();

  try {
    await prisma.desktopApiToken.create({
      data: {
        userId: user.id,
        label,
        tokenHash,
        prefix,
      },
    });
  } catch {
    return { status: "error", message: "Could not create a token right now." };
  }

  revalidatePath("/settings");
  return { status: "success", rawToken, label };
}

export async function revokeDesktopToken(id: string): Promise<void> {
  const user = await requireUser();
  const parsed = cuid.safeParse(id);
  if (!parsed.success) return;

  await prisma.desktopApiToken.updateMany({
    where: { id: parsed.data, userId: user.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  revalidatePath("/settings");
}
