/**
 * Checks over the correctness-critical pure logic: timezone day-bucketing,
 * habit recurrence and streaks, the interval planner, and the wall-clock
 * elapsed calculation. These are the parts that are easy to get subtly wrong
 * and hard to notice, so they are exercised in isolation.
 *
 * Run with `pnpm verify`.
 */

import assert from "node:assert/strict";

import { BODY_TABS, enabledBodyTabs } from "@/lib/body-tabs";
import {
  countTodayDoses,
  currentMedicineSlot,
  daysLeftLabel,
  isMedicineActiveOn,
  summarizeDoses,
} from "@/lib/medicines";
import {
  MEDITATIONS,
  breathAt,
  dhikrAt,
  dhikrSteps,
  dhikrTotal,
  findMeditation,
  normalizeOptions,
  optionsValid,
  plannedSeconds,
  promptAt,
  sessionLength,
} from "@/lib/meditations";
import { MIND_TABS } from "@/lib/mind-tabs";
import { HEART_TABS, enabledHeartTabs } from "@/lib/heart-tabs";
import {
  DEFAULT_SET,
  RECITATIONS,
  RECITATION_TOPICS,
  REQUIRED_IDS,
  arabicDigits,
  findRecitation,
  hadithFor,
  sourcesFor,
  itemTotal,
  positionIn,
  readSet,
  recitationMatchesQuery,
  sessionItem,
} from "@/lib/recitations";
import {
  DESKTOP_TOKEN_PREFIX,
  computePkceChallenge,
  desktopExchangeSchema,
  desktopSettingsPatchSchema,
  desktopStartSessionSchema,
  desktopTimerActionSchema,
  desktopToggleTaskSchema,
  extractBearerToken,
  generateDesktopAuthCode,
  generateDesktopToken,
  hashDesktopSecret,
  isValidAuthNonce,
  sanitizeDeviceLabel,
  validateLoopbackPort,
  verifyPkceChallenge,
} from "@/lib/desktop-auth-utils";
import { BISMILLAH, TEXTS } from "@/lib/recitation-texts";
import { GUIDES, GUIDE_KEYS } from "@/lib/practice-guides";
import {
  BRAIN_DUMP_DEFAULT_SECONDS,
  BRAIN_DUMP_MAX_SECONDS,
  BRAIN_DUMP_MIN_SECONDS,
  DISPUTATION_SECONDS,
  READING_DEFAULT_SECONDS,
  RECITATION_SECONDS,
  WOOP_SECONDS,
  brainDumpDaySeconds,
  brainDumpEntrySeconds,
  disputationPracticeSeconds,
  journalPracticeDuration,
  meditationPracticeSeconds,
  readingDayDuration,
  readingEntryDuration,
  prayerPracticeSeconds,
  recitationPracticeSeconds,
  woopPracticeSeconds,
} from "@/lib/practice-time";
import { SCENE_KEYS } from "@/lib/scenes";
import {
  FROG_PRACTICES,
  MAX_FROGS,
  PRACTICE_INFO,
  countFrogs,
  frogDayKept,
  frogKey,
  frogProgress,
  isFrogPractice,
  placeOnPond,
} from "@/lib/frogs";
import { SANDBAGS, SCENES, sceneCaption, stageIdsAt, type SceneKey } from "@/lib/scenes";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GardenScene } from "@/components/meditation/garden-scene";
import { BalloonScene } from "@/components/scenes/balloon-scene";
import { CourtyardScene } from "@/components/scenes/courtyard-scene";
import { GroveScene } from "@/components/scenes/grove-scene";
import { LibraryScene } from "@/components/scenes/library-scene";
import { LighthouseScene } from "@/components/scenes/lighthouse-scene";
import { OasisScene } from "@/components/scenes/oasis-scene";
import { OrchardScene } from "@/components/scenes/orchard-scene";
import { PondScene } from "@/components/scenes/pond-scene";
import { RiverScene } from "@/components/scenes/river-scene";
import { StationScene } from "@/components/scenes/station-scene";
import { StudyScene } from "@/components/scenes/study-scene";
import type { SceneProps } from "@/components/scenes/scene-frame";
import { SummitScene } from "@/components/scenes/summit-scene";
import { TownScene } from "@/components/scenes/town-scene";
import { VillageScene } from "@/components/scenes/village-scene";
import {
  EVERY_DAY_SCHEDULE,
  WEEKDAYS_MON_FIRST,
  choiceToSchedule,
  describeSchedule,
  encodeExercisesAnchor,
  exercisesSchedule,
  isScheduledOn,
  isScheduledOnISO,
  nextScheduledDays,
  normalizeSchedule,
  practiceSchedule,
  resolveDayTabs,
  schedulePredicate,
  scheduleToChoice,
  weekdaysSchedule,
  type PracticeSchedule,
} from "@/lib/practice-schedule";
import {
  STRIP_DAYS,
  TEND_DAYS,
  historySince,
  scheduledByWeekdays,
  step as tendStep,
  tend,
  type TendDay,
} from "@/lib/tending";
import {
  bookSchema,
  brainDumpSchema,
  customMantraSchema,
  mantraSetSchema,
  meditationSessionSchema,
  readingLogSchema,
} from "@/lib/validation";
import {
  CUSTOM_MANTRA_PREFIX,
  DEFAULT_MANTRA_SET,
  MANTRAS,
  MANTRA_MAX_ITEMS,
  evaluateMantraTyping,
  findMantra,
  mantraMatchesQuery,
  readMantraSet,
} from "@/lib/mantras";
import { clock, dumpLines, isBedtime, suggestedKind, taskTitle, wordCount } from "@/lib/brain-dump";
import {
  BOOK_COVER_KEYS,
  checkLogDate,
  checkLogRange,
  coverFor,
  isBookCover,
  notesByDate,
  notesInOrder,
  positionLabel,
  positionOf,
  progressOf,
  rangeLabel,
  toMarkdown,
} from "@/lib/reading";
import { instantToLocalInput, localInputToInstant, localToInstant } from "@/lib/dates";
import {
  CALENDAR_PANEL_COOKIE,
  CALENDAR_PANEL_MAX_AGE,
  formatCalendarPanelCookie,
  parseCalendarPanelCookie,
} from "@/app/(app)/calendar/_lib/panel-cookie";
import {
  computeWidgetPosition,
  endTimeOptions,
  formatEndMinuteLabel,
  isoToPickerDate,
  pickerDateToISO,
  startTimeOptions,
} from "@/app/(app)/calendar/_lib/block-widget";
import {
  bucketIndex,
  bucketUnit,
  DEFAULT_QUERY,
  foldCategories,
  formatSpan,
  ledgerSearch,
  makeBuckets,
  monthLedgerHref,
  parseLedgerQuery,
  previousSpan,
  resolveSpan,
  shiftMonthsISO,
} from "@/app/(app)/budget/_lib/ledger";
import {
  FAST_PROTOCOLS,
  dailyTotals,
  describeFastDays,
  eatMinutes,
  fastDoneDays,
  fastMinutes,
  fastProgress,
  formatHM,
  islamicDayFor,
  islamicEnd,
  islamicMinutes,
  islamicStripWindow,
  normalizeFastDays,
  normalizeWindow,
  phaseAt,
  protocolOf,
  validateFastTimes,
  windowFor,
  windowRatio,
} from "@/lib/fasting";
import {
  endingSummarySchema,
  exerciseCheckoffSchema,
  fastPlanSchema,
  fastUpdateSchema,
} from "@/lib/validation";
import {
  computeEndingSummaryComparison,
  countEndingSummaryNotes,
  formatDeltaDuration,
  formatDeltaPercent,
  hasEndingSummaryNotes,
  incompleteTodayItems,
  parseMissedNotes,
  trackableItemHref,
} from "@/lib/ending-summary";
import {
  ENDING_SUMMARY_ITEM_ID,
  HEART_PRACTICE_LABELS,
  SKILL_PRACTICE_LABELS,
  partitionDayItems,
  skillItemId,
} from "@/lib/stats-summary";
import { enabledSkillBoardTabs, enabledSkillTabs } from "@/lib/skill-tabs";
import { formatMinutes, methodSteps, recipeMatchesQuery } from "@/lib/cooking";
import {
  TIERS,
  TIERLIST_HABITS,
  TIERLIST_HABIT_IDS,
  emptyTierlist,
  normalizeTierlist,
  nudgeHabit,
  placeHabit,
  rankedCount,
  tierOfHabit,
  tierlistsEqual,
  unsetHabits,
} from "@/lib/tierlist";
import { tierlistSchema } from "@/lib/validation";
import { mindJournalSchema } from "@/lib/validation";
import {
  JOURNAL_PROMPTS,
  journalExcerpt,
  journalMatchesQuery,
  journalWordCount,
  nextJournalPrompt,
} from "@/lib/journal";
import { mindJournalDayDuration, MIND_JOURNAL_DEFAULT_SECONDS } from "@/lib/practice-time";
import { HabitLogo } from "@/app/(app)/settings/tierlist/_components/habit-logos";

import { activePalette, isEveningHour } from "@/lib/theme";
import { reminderSchema, subscriptionSchema, medicineSchema, toggleMedicineDoseSchema, recipeSchema } from "@/lib/validation";
import {
  isRenewingSoon,
  monthlyCostCents,
  nextRenewal,
  renewalLabel,
} from "@/lib/subscriptions";

import {
  addDays,
  dayOfWeek,
  formatClock,
  formatDuration,
  formatRelativeDate,
  parseLocalDate,
  startOfLocalDay,
  toISODate,
  toLocalDate,
} from "@/lib/dates";
import {
  computeStreak,
  describeRecurrence,
  expectedDatesBetween,
  isDueOn,
  wasMissedOn,
} from "@/lib/recurrence";
import { tickIsStale } from "@/lib/habit-steps";
import {
  adjustedOvertime,
  arcProgress,
  buildIntervalPlan,
  clampLoggedSeconds,
  dualScale,
  endsAutomatically,
  hasIntervals,
  hasProgressIndicator,
  intervalOverrunSeconds,
  intervalTickFractions,
  isBreakKind,
  liveElapsedMs,
  loggedElapsedSeconds,
  macroProgress,
  MAX_INTERVALS,
  MAX_LOGGED_SECONDS,
  microProgress,
  nextRoundExtension,
  overtimeProgress,
  perFocusSeconds,
  planFocusSeconds,
  planMacroProgress,
  planTotalSeconds,
  readoutSeconds,
  sessionKind,
  suggestIntervals,
  WORK_MODES,
} from "@/lib/timer-math";
import {
  abutsNeighbour,
  tightCount,
  transitionMinutes,
  transitionsForDay,
  type TransitionBlock,
} from "@/lib/transitions";
import { breaksWorthReporting, summariseBreaks } from "@/lib/break-stats";
import { balanceRatio, describeBalance, recoveryShare } from "@/lib/balance";
import {
  autoDayTypes,
  FOCUS_BODY_PARTS,
  focusHits,
  generateRoutine,
  reachablePool,
  summarizeWeek,
  type PinnedSlot,
  type PoolExercise,
  type RoutineDayType,
} from "@/lib/exercise-routine";
import { parseQuickAdd } from "@/lib/quick-parse";
import {
  PRAYERS,
  fullPrayerDays,
  kazaLedger,
  parseTimings,
  prayerDayHasTurned,
  prayerWindows,
} from "@/lib/prayer-math";
import {
  closeSteps,
  nextCloseStep,
  parseCloseStep,
} from "@/lib/close-ritual";
import {
  buildQuestTimeline,
  pickHeroQuest,
  questProgress,
  type AvailablePool,
} from "@/lib/day-quests";
import type { TodayItem } from "@/lib/tasks";
import type { CalendarBlock } from "@/lib/time-blocks";
import {
  blockLabel,
  blockProgressParts,
  blockTaskSummary,
  claimedMinutes,
  CHIP_PAD_Y_PX,
  clampSpan,
  TIGHT_CHIP_PAD_Y_PX,
  conflictsWith,
  findFreeSlot,
  FOOTER_PAD_PX,
  formatMinuteOfDay,
  fitTaskLines,
  HEADER_PX,
  layoutBlockBody,
  LIST_GAP_PX,
  META_PX,
  freeSlots,
  layoutColumns,
  mergeSpans,
  MIN_BLOCK_MINUTES,
  overlaps,
  parseMinuteOfDay,
  PLAN_CUE_MINUTES,
  PLAN_DEFAULT_MINUTES,
  snap,
  spanOfLength,
  TASK_LINE_PX,
} from "@/lib/block-math";
import { planMinutes } from "@/lib/plan-drag";
import {
  allBeatsDone,
  beatCount,
  beatIndexAt,
  beatStates,
  beatWindow,
  dayRelation,
  doneBeatIndices,
  isBeatMinutes,
} from "@/lib/block-beats";
import { resolveTheme, systemTheme, THEMES } from "@/lib/theme";
import {
  anchorTitleOf,
  chainOf,
  cueEdges,
  cueLengthMinutes,
  cueSpanFor,
  describeCue,
  describeStack,
  wouldCycle,
} from "@/lib/habit-cue";
import {
  claimDone,
  dayStatus,
  describeBar,
  formatLogged,
  minutesFromSeconds,
  recreditedProgress,
  wentBeyond,
} from "@/lib/habit-bar";
import {
  EASY_FIRST_STEP_SECONDS,
  firstStep,
  isGentleStart,
  nextStep,
  stepProgress,
} from "@/lib/steps";
import {
  startHereHabit,
  START_HERE_LOOKAHEAD_MINUTES,
} from "@/lib/habit-timeline";
import {
  buildTimerHref,
  parseTimerParams,
  toTimerMode,
} from "@/lib/timer-url";
import {
  BODY_EXERCISES_ITEM_ID,
  calendarWeeks,
  completionLevel,
  DEFAULT_STATS_WINDOW_DAYS,
  DESKTOP_STATS_WINDOW_DAYS,
  filterSelectedIds,
  indexStatsPrayerChecks,
  normalizeStatsWindowDays,
  orderedWeekdayLabels,
  resolveStatsWindow,
  statsPrayerSourceDate,
  statsWindowLabels,
  summarizeDay,
  summarizeRange,
  WINDOW_DAYS,
  type StatsDayRecord,
  type TrackableItem,
} from "@/lib/stats-summary";
import {
  BODY_PARTS,
  disputationSchema,
  practiceEntrySchema,
  practiceTemplateSchema,
  settingsSchema,
  wishSchema,
  devLogSchema,
  devTopicsSchema,
} from "@/lib/validation";
import {
  DEV_LANGUAGES,
  DEV_LANGUAGE_KEYS,
  findModule,
  isDevLanguage,
  languageOfTopic,
  languageProgress,
  modulesOf,
  nextModule,
  slugify,
  topicIdsOf,
} from "@/lib/dev-roadmaps";
import { SKILL_TABS } from "@/lib/skill-tabs";
import {
  DUA_TEMPLATES,
  GRATITUDE_TEMPLATES,
  buildPracticeItems,
  clampCount,
  fieldId,
  findTemplate,
  groupItems,
  readItems,
  stepComplete,
  templateOrDefault,
} from "@/lib/practices";
import { beliefShift, hasDispute } from "@/lib/disputation";
import { formatIfThen, woopClause } from "@/lib/woop";
import { bodyPartLabel } from "@/lib/exercise-labels";
import {
  BACK_ANCHORS,
  BACK_REGIONS,
  FRONT_ANCHORS,
  FRONT_REGIONS,
  MAPPED_PARTS,
  type MuscleRegion,
} from "@/app/(app)/body/_components/body-map-paths";

let passed = 0;
const check = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
};

console.log("\ndates — timezone bucketing");

check("an instant late on the 28th in Karachi is the 28th, not the 29th", () => {
  // 2026-07-28 20:00 in Karachi (UTC+5) is 15:00Z the same day.
  const instant = new Date("2026-07-28T15:00:00.000Z");
  assert.equal(toISODate(toLocalDate(instant, "Asia/Karachi")), "2026-07-28");
});

check("the same instant is still the 28th in UTC", () => {
  const instant = new Date("2026-07-28T15:00:00.000Z");
  assert.equal(toISODate(toLocalDate(instant, "UTC")), "2026-07-28");
});

check("22:00 UTC is already tomorrow in Karachi", () => {
  const instant = new Date("2026-07-28T22:00:00.000Z");
  assert.equal(toISODate(toLocalDate(instant, "Asia/Karachi")), "2026-07-29");
});

check("02:00 UTC is still yesterday in Los Angeles", () => {
  const instant = new Date("2026-07-28T02:00:00.000Z");
  assert.equal(toISODate(toLocalDate(instant, "America/Los_Angeles")), "2026-07-27");
});

check("addDays across a US DST boundary stays exact", () => {
  // 2026-03-08 is the US spring-forward. UTC-midnight arithmetic must not skew.
  const before = parseLocalDate("2026-03-07")!;
  assert.equal(toISODate(addDays(before, 1)), "2026-03-08");
  assert.equal(toISODate(addDays(before, 2)), "2026-03-09");
});

check("dayOfWeek matches the real calendar", () => {
  // 2026-07-28 is a Tuesday.
  assert.equal(dayOfWeek(parseLocalDate("2026-07-28")!), 2);
  assert.equal(dayOfWeek(parseLocalDate("2026-08-02")!), 0); // Sunday
});

check("parseLocalDate rejects junk", () => {
  assert.equal(parseLocalDate("not-a-date"), null);
  assert.equal(parseLocalDate("2026-7-8"), null);
});

console.log("\nhabit steps — the daily reset boundary");

// PKT is UTC+5 with no DST: 00:00 on the 28th in Karachi is 19:00Z on the
// 27th, so the reset running at 00:30 PKT cuts off at 2026-07-27T19:00:00Z.
const resetRun = new Date("2026-07-27T19:30:00.000Z"); // 00:30 PKT, Aug 28
const karachiMidnight = new Date("2026-07-27T19:00:00.000Z");

check("a tick at 23:59 PKT is stale at the 00:30 PKT reset run", () => {
  const ticked = new Date("2026-07-27T18:59:00.000Z"); // 23:59 PKT, Aug 27
  assert.ok(tickIsStale(ticked, "Asia/Karachi", resetRun));
  assert.ok(ticked.getTime() < karachiMidnight.getTime());
});

check("a tick at 00:05 PKT survives the 00:30 PKT reset run", () => {
  const ticked = new Date("2026-07-27T19:05:00.000Z"); // 00:05 PKT, Aug 28
  assert.equal(tickIsStale(ticked, "Asia/Karachi", resetRun), false);
});

check("a tick exactly at midnight is not stale", () => {
  assert.equal(tickIsStale(karachiMidnight, "Asia/Karachi", resetRun), false);
});

check("the same run resets Karachi but not Los Angeles", () => {
  // 2026-07-27T18:59Z is 23:59 PKT on the 27th (yesterday for Karachi) but
  // only 11:59 PDT on the 27th (still today for LA). Same tick, same cron
  // run: reset for one, kept for the other.
  const ticked = new Date("2026-07-27T18:59:00.000Z");
  assert.equal(tickIsStale(ticked, "Asia/Karachi", resetRun), true);
  assert.equal(tickIsStale(ticked, "America/Los_Angeles", resetRun), false);
});

check("a zone rolls over only at its own midnight", () => {
  // 2026-07-28T06:00Z is 23:00 PDT on the 27th: LA's day is still the 27th,
  // so an 08:01 PDT tick survives while one from the 26th does not.
  const run = new Date("2026-07-28T06:00:00.000Z"); // 23:00 PDT, Jul 27
  const todayTick = new Date("2026-07-27T15:01:00.000Z"); // 08:01 PDT, Jul 27
  const yesterdayTick = new Date("2026-07-27T05:00:00.000Z"); // 22:00 PDT, Jul 26
  assert.equal(tickIsStale(todayTick, "America/Los_Angeles", run), false);
  assert.equal(tickIsStale(yesterdayTick, "America/Los_Angeles", run), true);
});

check("startOfLocalDay lands on the real start-of-day instant", () => {
  assert.equal(
    startOfLocalDay("Asia/Karachi", resetRun).getTime(),
    karachiMidnight.getTime(),
  );
  assert.equal(
    startOfLocalDay("UTC", new Date("2026-07-28T10:00:00.000Z")).toISOString(),
    "2026-07-28T00:00:00.000Z",
  );
  // August is PDT (UTC-7), so LA's day starts at 07:00Z.
  assert.equal(
    startOfLocalDay("America/Los_Angeles", new Date("2026-07-28T12:00:00.000Z")).toISOString(),
    "2026-07-28T07:00:00.000Z",
  );
});

check("startOfLocalDay is DST-correct on both transition days", () => {
  // 2026-03-08 is US spring-forward: midnight is still EST (UTC-5).
  assert.equal(
    startOfLocalDay("America/New_York", new Date("2026-03-08T12:00:00.000Z")).toISOString(),
    "2026-03-08T05:00:00.000Z",
  );
  // 2026-11-01 is fall-back: the day starts at 00:00 EDT (UTC-4) — 04:00Z.
  assert.equal(
    startOfLocalDay("America/New_York", new Date("2026-11-01T12:00:00.000Z")).toISOString(),
    "2026-11-01T04:00:00.000Z",
  );
});

check("the instant form and the bucket form always agree", () => {
  // The cron pushes `completedAt < startOfLocalDay` into SQL; the pure
  // predicate buckets both sides. They must never diverge — sweep across
  // zones, DST boundaries and both sides of midnight.
  const zones = ["Asia/Karachi", "America/New_York", "UTC"];
  const nows = [
    new Date("2026-07-27T19:30:00.000Z"),
    new Date("2026-03-08T03:30:00.000Z"),
    new Date("2026-11-01T05:30:00.000Z"),
  ];
  for (const zone of zones) {
    for (const now of nows) {
      for (const tick of [
        new Date("2026-03-07T02:00:00.000Z"),
        new Date("2026-03-08T04:30:00.000Z"),
        new Date("2026-03-08T12:00:00.000Z"),
        new Date("2026-07-27T19:00:00.000Z"),
        new Date("2026-10-31T23:30:00.000Z"),
        new Date("2026-11-01T04:30:00.000Z"),
        new Date("2026-11-02T12:00:00.000Z"),
      ]) {
        assert.equal(
          tickIsStale(tick, zone, now),
          tick.getTime() < startOfLocalDay(zone, now).getTime(),
          `${tick.toISOString()} @ ${zone}, now ${now.toISOString()}`,
        );
      }
    }
  }
});

check("the reset predicate ignores the runtime timezone", () => {
  const savedTz = process.env.TZ;
  process.env.TZ = "America/Los_Angeles";
  try {
    assert.ok(tickIsStale(new Date("2026-07-27T18:59:00.000Z"), "Asia/Karachi", resetRun));
    assert.equal(tickIsStale(new Date("2026-07-28T10:00:00.000Z"), "Asia/Karachi", resetRun), false);
  } finally {
    if (savedTz === undefined) delete process.env.TZ;
    else process.env.TZ = savedTz;
  }
});

console.log("\ndates — formatting");

check("formatClock pads and switches to hours", () => {
  assert.equal(formatClock(1500), "25:00");
  assert.equal(formatClock(65), "1:05");
  assert.equal(formatClock(3933), "1:05:33");
  assert.equal(formatClock(0), "0:00");
});

check("formatDuration reads like prose", () => {
  assert.equal(formatDuration(30), "30s");
  assert.equal(formatDuration(1200), "20m");
  assert.equal(formatDuration(3600), "1h");
  assert.equal(formatDuration(4800), "1h 20m");
});

check("formatRelativeDate names the near days", () => {
  const today = parseLocalDate("2026-07-28")!;
  assert.equal(formatRelativeDate(today, today), "Today");
  assert.equal(formatRelativeDate(addDays(today, 1), today), "Tomorrow");
  assert.equal(formatRelativeDate(addDays(today, -1), today), "Yesterday");
  assert.equal(formatRelativeDate(addDays(today, -3), today), "3 days overdue");
});

console.log("\nrecurrence — the sparse model");

const monWedFri = {
  daysOfWeek: [1, 3, 5],
  startDate: parseLocalDate("2026-07-01")!,
  endDate: null,
};

check("a Mon/Wed/Fri habit is due on Wednesday", () => {
  assert.equal(isDueOn(monWedFri, parseLocalDate("2026-07-29")!), true); // Wed
});

check("...and is not due on Tuesday", () => {
  assert.equal(isDueOn(monWedFri, parseLocalDate("2026-07-28")!), false); // Tue
});

check("...and is not due before it started", () => {
  assert.equal(isDueOn(monWedFri, parseLocalDate("2026-06-29")!), false); // a Monday
});

check("...and stops after endDate", () => {
  const ended = { ...monWedFri, endDate: parseLocalDate("2026-07-10")! };
  assert.equal(isDueOn(ended, parseLocalDate("2026-07-13")!), false); // Monday after
});

check("expectedDatesBetween counts only due days", () => {
  const dates = expectedDatesBetween(
    monWedFri,
    parseLocalDate("2026-07-06")!,
    parseLocalDate("2026-07-12")!,
  );
  assert.deepEqual(dates.map(toISODate), ["2026-07-06", "2026-07-08", "2026-07-10"]);
});

check("a missed Tuesday does not break a Mon/Wed/Fri streak", () => {
  const today = parseLocalDate("2026-07-31")!; // Friday
  const history = new Map<string, "DONE" | "SKIPPED">([
    ["2026-07-20", "DONE"],
    ["2026-07-22", "DONE"],
    ["2026-07-24", "DONE"],
    ["2026-07-27", "DONE"],
    ["2026-07-29", "DONE"],
  ]);
  const streak = computeStreak(monWedFri, history, today);
  // Today (Friday) is not yet a miss, so the five prior due days all count.
  assert.equal(streak.current, 5);
});

check("a missed due day does break the streak", () => {
  const today = parseLocalDate("2026-07-31")!;
  const history = new Map<string, "DONE" | "SKIPPED">([
    ["2026-07-20", "DONE"],
    ["2026-07-22", "DONE"],
    // 2026-07-24 (Fri) missed
    ["2026-07-27", "DONE"],
    ["2026-07-29", "DONE"],
  ]);
  assert.equal(computeStreak(monWedFri, history, today).current, 2);
});

check("an explicit skip holds the streak without extending it", () => {
  const today = parseLocalDate("2026-07-31")!;
  const history = new Map<string, "DONE" | "SKIPPED">([
    ["2026-07-20", "DONE"],
    ["2026-07-22", "DONE"],
    ["2026-07-24", "SKIPPED"],
    ["2026-07-27", "DONE"],
    ["2026-07-29", "DONE"],
  ]);
  assert.equal(computeStreak(monWedFri, history, today).current, 4);
});

check("a due day with no DONE was missed — and only that day matters", () => {
  const yesterday = parseLocalDate("2026-07-30")!; // Thursday, due for a daily habit
  const dailyRule = {
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    startDate: parseLocalDate("2026-07-01")!,
    endDate: null,
  };
  assert.equal(
    wasMissedOn(dailyRule, new Map<string, "DONE" | "SKIPPED">(), yesterday),
    true,
  );
  // A hundred-day gap reads the same as a one-day gap: only yesterday is asked.
  assert.equal(
    wasMissedOn(
      dailyRule,
      new Map<string, "DONE" | "SKIPPED">([["2026-07-01", "DONE"]]),
      yesterday,
    ),
    true,
  );
});

check("wasMissedOn is false for DONE, SKIPPED, and non-due days", () => {
  // Friday the 31st is today in the streak tests above, so the 29th is a
  // Wednesday (due for a Mon/Wed/Fri rule) and the 30th a Thursday (not due).
  const monWedFri = {
    daysOfWeek: [1, 3, 5],
    startDate: parseLocalDate("2026-07-01")!,
    endDate: null,
  };

  // Done on a day that was actually due.
  assert.equal(
    wasMissedOn(
      monWedFri,
      new Map<string, "DONE" | "SKIPPED">([["2026-07-29", "DONE"]]),
      parseLocalDate("2026-07-29")!,
    ),
    false,
  );
  // Skipped on purpose — not a miss.
  assert.equal(
    wasMissedOn(
      monWedFri,
      new Map<string, "DONE" | "SKIPPED">([["2026-07-29", "SKIPPED"]]),
      parseLocalDate("2026-07-29")!,
    ),
    false,
  );
  // Not due on the day in question (Thursday the 30th).
  assert.equal(
    wasMissedOn(
      monWedFri,
      new Map<string, "DONE" | "SKIPPED">(),
      parseLocalDate("2026-07-30")!,
    ),
    false,
  );
  // A habit that started today can't have been missed yesterday.
  const startedToday = {
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    startDate: parseLocalDate("2026-07-30")!,
    endDate: null,
  };
  assert.equal(
    wasMissedOn(
      startedToday,
      new Map<string, "DONE" | "SKIPPED">(),
      parseLocalDate("2026-07-29")!,
    ),
    false,
  );
});

check("describeRecurrence uses the names people say", () => {
  assert.equal(describeRecurrence([0, 1, 2, 3, 4, 5, 6]), "Every day");
  assert.equal(describeRecurrence([1, 2, 3, 4, 5]), "Weekdays");
  assert.equal(describeRecurrence([0, 6]), "Weekends");
  assert.equal(describeRecurrence([1, 3, 5]), "Mon, Wed, Fri");
});

console.log("\ntimer — plan building");

const settings = {
  focusSeconds: 1500,
  shortBreakSeconds: 300,
  longBreakSeconds: 900,
  longBreakEvery: 4,
};

check("basic mode is one block, no breaks", () => {
  const plan = buildIntervalPlan({
    mode: "BASIC",
    targetSeconds: 1200,
    intervals: 1,
    ...settings,
  });
  assert.equal(plan.length, 1);
  assert.equal(plan[0].kind, "FOCUS");
  assert.equal(plan[0].targetSeconds, 1200);
});

check("a 20-minute task is one pomodoro, not zero", () => {
  assert.equal(suggestIntervals(1200, 1500), 1);
});

check("a 60-minute task suggests two 25-minute pomodoros", () => {
  assert.equal(suggestIntervals(3600, 1500), 2);
});

check("pomodoro interleaves breaks and never ends on one", () => {
  const plan = buildIntervalPlan({
    mode: "POMODORO",
    targetSeconds: 3600,
    intervals: 3,
    ...settings,
  });
  assert.deepEqual(
    plan.map((i) => i.kind),
    ["FOCUS", "SHORT_BREAK", "FOCUS", "SHORT_BREAK", "FOCUS"],
  );
  assert.equal(plan.at(-1)!.kind, "FOCUS");
});

check("focus time in the plan matches the target", () => {
  const plan = buildIntervalPlan({
    mode: "POMODORO",
    targetSeconds: 3600,
    intervals: 3,
    ...settings,
  });
  assert.equal(planFocusSeconds(plan), 3600);
});

check("a long break lands after every fourth focus block", () => {
  const plan = buildIntervalPlan({
    mode: "POMODORO",
    targetSeconds: 5 * 1500,
    intervals: 5,
    ...settings,
  });
  assert.deepEqual(
    plan.map((i) => i.kind),
    [
      "FOCUS", "SHORT_BREAK",
      "FOCUS", "SHORT_BREAK",
      "FOCUS", "SHORT_BREAK",
      "FOCUS", "LONG_BREAK",
      "FOCUS",
    ],
  );
});

check("pomodoro flow interleaves breaks like pomodoro while never auto-stopping", () => {
  const plan = buildIntervalPlan({
    mode: "FLOW",
    targetSeconds: 6000, // 4 x 25m baseline
    intervals: 4,
    ...settings,
  });
  assert.deepEqual(
    plan.map((i) => i.kind),
    [
      "FOCUS", "SHORT_BREAK",
      "FOCUS", "SHORT_BREAK",
      "FOCUS", "SHORT_BREAK",
      "FOCUS",
    ],
  );
  assert.equal(planFocusSeconds(plan), 6000);
  assert.equal(perFocusSeconds({ targetSeconds: 6000, intervals: 4 }), 1500);
  assert.equal(hasIntervals("FLOW"), true);
  assert.equal(hasIntervals("POMODORO"), true);
  assert.equal(hasIntervals("BASIC"), false);
  assert.equal(hasIntervals("RECOVERY"), false);
  assert.equal(endsAutomatically("FLOW"), false);

  // A single-round Pomodoro Flow is still one focus block with no forced break.
  const single = buildIntervalPlan({
    mode: "FLOW",
    targetSeconds: 1500,
    intervals: 1,
    ...settings,
  });
  assert.equal(single.length, 1);
  assert.equal(single[0].targetSeconds, 1500);
});

check("pomodoro flow can append another round with short or long break", () => {
  const ext1 = nextRoundExtension({
    mode: "FLOW",
    targetSeconds: 1500,
    intervals: 1,
    ...settings,
  });
  assert.deepEqual(ext1, {
    intervals: 2,
    targetSeconds: 3000,
    breakKind: "SHORT_BREAK",
    breakSeconds: 300,
  });

  // After the 4th focus round, extending opens a long break.
  const ext4 = nextRoundExtension({
    mode: "FLOW",
    targetSeconds: 4 * 1500,
    intervals: 4,
    ...settings,
  });
  assert.deepEqual(ext4, {
    intervals: 5,
    targetSeconds: 5 * 1500,
    breakKind: "LONG_BREAK",
    breakSeconds: 900,
  });

  // Strict Pomodoro and ceiling-hit Flow do not append rounds.
  assert.equal(
    nextRoundExtension({
      mode: "POMODORO",
      targetSeconds: 1500,
      intervals: 1,
      ...settings,
    }),
    null,
  );
  assert.equal(
    nextRoundExtension({
      mode: "FLOW",
      targetSeconds: MAX_INTERVALS * 1500,
      intervals: MAX_INTERVALS,
      ...settings,
    }),
    null,
  );
});

check("interval-aware macro progress holds cleanly at the tick during flow overtime", () => {
  // 2 x 25m focus + 5m break = 55m total (3300s).
  const plan = buildIntervalPlan({
    mode: "FLOW",
    targetSeconds: 3000,
    intervals: 2,
    ...settings,
  });
  // Flowing 10 extra minutes past Block 1's 25m baseline stays anchored at
  // Block 1's boundary (1800 / 3300 remaining), never stealing from Block 2.
  const atBoundary = planMacroProgress(plan, 0, 1500);
  const tenMinIntoFlow = planMacroProgress(plan, 0, 2100);
  assert.equal(atBoundary, tenMinIntoFlow);
  assert.equal(Math.round(tenMinIntoFlow * 100), 55);

  // Starting Block 2 after the break starts cleanly with Block 2's full slice.
  const startBlock2 = planMacroProgress(plan, 2, 0);
  assert.equal(Math.round(startBlock2 * 100), 45);
});

console.log("\ntimer — the wall clock");

check("elapsed is derived from wall-clock deltas, not ticks", () => {
  const start = 1_000_000;
  const state = { accumulatedMs: 0, runningSince: start };
  // Simulate the tab being frozen for three minutes: no ticks happened at all.
  assert.equal(liveElapsedMs(state, start + 180_000), 180_000);
});

check("a paused clock does not advance", () => {
  const state = { accumulatedMs: 42_000, runningSince: null };
  assert.equal(liveElapsedMs(state, Date.now()), 42_000);
  assert.equal(liveElapsedMs(state, Date.now() + 999_999), 42_000);
});

check("resuming adds to what was already banked", () => {
  const state = { accumulatedMs: 60_000, runningSince: 5_000 };
  assert.equal(liveElapsedMs(state, 35_000), 90_000);
});

check("the arc drains from full to empty and stops there", () => {
  assert.equal(arcProgress(0, 1200), 1);
  assert.equal(arcProgress(600, 1200), 0.5);
  assert.equal(arcProgress(1200, 1200), 0);
  assert.equal(arcProgress(9999, 1200), 0); // clamped, never negative
});

check("the macro container measures the whole plan, breaks included", () => {
  // 3x25 focus with two 5-minute breaks between them: 85 minutes of your
  // afternoon, not the 75 minutes of focus that arcProgress measures.
  const plan = buildIntervalPlan({
    mode: "POMODORO",
    targetSeconds: 4500,
    intervals: 3,
    ...settings,
  });
  assert.equal(planTotalSeconds(plan), 5100);

  assert.equal(macroProgress(0, plan), 1);
  assert.equal(macroProgress(5100, plan), 0);
  assert.equal(macroProgress(99999, plan), 0); // clamped, never negative

  // The distinction that makes the second container worth drawing: at the end
  // of the first pomodoro the macro ring has barely moved.
  assert.equal(Math.round(macroProgress(1500, plan) * 100), 71);
});

check("the micro container measures only the interval you are in", () => {
  const interval = { index: 0, kind: "FOCUS" as const, targetSeconds: 1500 };
  assert.equal(microProgress(0, interval), 1);
  assert.equal(microProgress(750, interval), 0.5);
  assert.equal(microProgress(1500, interval), 0);
  assert.equal(microProgress(9999, interval), 0);
});

check("LOAD-BEARING: neither container fills over a zero target", () => {
  // Recovery's single interval has a target of zero and its plan totals zero.
  // Without these guards rest renders as a fully spent container, and the
  // haptic thresholds both fire the moment it starts.
  const plan = buildIntervalPlan({
    mode: "RECOVERY",
    targetSeconds: 0,
    intervals: 1,
    ...settings,
  });
  assert.equal(macroProgress(0, plan), 0);
  assert.equal(macroProgress(600, plan), 0);
  assert.equal(microProgress(600, plan[0]), 0);
  assert.equal(microProgress(600, undefined), 0);
});

check("both containers are only worth drawing when they differ", () => {
  const single = buildIntervalPlan({
    mode: "BASIC",
    targetSeconds: 1500,
    intervals: 1,
    ...settings,
  });
  const split = buildIntervalPlan({
    mode: "POMODORO",
    targetSeconds: 3000,
    intervals: 2,
    ...settings,
  });

  assert.equal(dualScale(single), false);
  assert.equal(dualScale(split), true);

  // The reason: with one interval the two are the same number, so the second
  // ring would be a duplicate drawn at a different radius.
  assert.equal(macroProgress(750, single), microProgress(750, single[0]));
});

check("overtime only exists past the target", () => {
  assert.equal(overtimeProgress(1199, 1200), 0);
  assert.equal(overtimeProgress(1800, 1200), 0.5);
  assert.equal(overtimeProgress(99999, 1200), 1); // clamped
});

console.log("\nthe task -> timer handoff");

check("a task's link carries its estimate and mode", () => {
  const href = buildTimerHref({
    id: "task_abc",
    estimatedSeconds: 1200,
    defaultMode: "POMODORO",
    plannedIntervals: 2,
  });
  assert.equal(href, "/timer?taskId=task_abc&mode=pomodoro&target=1200&intervals=2");
});

check("there is no autostart parameter anywhere in the link", () => {
  const href = buildTimerHref({
    id: "task_abc",
    estimatedSeconds: 1200,
    defaultMode: "FLOW",
    plannedIntervals: null,
  });
  assert.equal(href.includes("autostart"), false);
  assert.equal(href.includes("start"), false);
});

check("a task with no estimate omits the target so defaults apply", () => {
  const href = buildTimerHref({
    id: "t1",
    estimatedSeconds: null,
    defaultMode: "BASIC",
    plannedIntervals: null,
  });
  assert.equal(href, "/timer?taskId=t1&mode=basic");
});

check("the page round-trips its own link", () => {
  const parsed = parseTimerParams({
    taskId: "task_abc",
    mode: "pomodoro",
    target: "1200",
    intervals: "2",
  });
  assert.deepEqual(parsed, {
    taskId: "task_abc",
    mode: "pomodoro",
    target: 1200,
    intervals: 2,
  });
});

check("pomodoro-flow URL alias resolves to FLOW alongside flow", () => {
  const alias = parseTimerParams({ mode: "pomodoro-flow", target: "1500", intervals: "4" });
  assert.equal(alias.mode, "pomodoro-flow");
  assert.equal(toTimerMode(alias.mode), "FLOW");
  assert.equal(toTimerMode("flow"), "FLOW");
});

check("a hostile query string degrades to no preferences, never a throw", () => {
  assert.deepEqual(parseTimerParams({ mode: "evil", target: "-999999" }), {});
  assert.deepEqual(parseTimerParams({ target: "9999999999" }), {});
  assert.deepEqual(parseTimerParams({}), {});
});

console.log("\nrecovery — the shape of rest");

// The five checks marked LOAD-BEARING below are the ones that would catch the
// recovery bugs: without them, a rest session ends the instant it starts and
// logs its entire duration as overtime. None of it is visible in the UI until
// you have a month of stats, so this is the only place it gets caught.

check("a recovery plan is one open-ended block, not a focus block", () => {
  const plan = buildIntervalPlan({
    mode: "RECOVERY",
    targetSeconds: 0,
    intervals: 1,
    ...settings,
  });
  assert.equal(plan.length, 1);
  assert.equal(plan[0].kind, "RECOVERY");
  assert.equal(plan[0].targetSeconds, 0);
});

check("recovery never ends on its own", () => {
  assert.equal(endsAutomatically("RECOVERY"), false);
});

check("flow never ends on its own either", () => {
  assert.equal(endsAutomatically("FLOW"), false);
});

check("basic and pomodoro do end on their own", () => {
  assert.equal(endsAutomatically("BASIC"), true);
  assert.equal(endsAutomatically("POMODORO"), true);
});

check("recovery draws no progress indicator at all", () => {
  assert.equal(hasProgressIndicator("RECOVERY"), false);
  assert.equal(hasProgressIndicator("BASIC"), true);
});

check("LOAD-BEARING: an arc over a zero target is empty, not full", () => {
  assert.equal(arcProgress(0, 0), 0);
  assert.equal(arcProgress(500, 0), 0);
});

check("LOAD-BEARING: a zero target produces no overtime", () => {
  // Without this, endSession logs every second of rest as time past a goal.
  assert.equal(overtimeProgress(9999, 0), 0);
});

check("a recovery plan has no tick marks", () => {
  const plan = buildIntervalPlan({
    mode: "RECOVERY",
    targetSeconds: 0,
    intervals: 1,
    ...settings,
  });
  assert.deepEqual(intervalTickFractions(plan), []);
});

check("a recovery readout climbs from zero", () => {
  assert.equal(readoutSeconds("RECOVERY", 0, 0), 0);
  assert.equal(readoutSeconds("RECOVERY", 930, 0), 930);
});

check("a basic readout falls to zero and stops there", () => {
  assert.equal(readoutSeconds("BASIC", 0, 1500), 1500);
  assert.equal(readoutSeconds("BASIC", 1400, 1500), 100);
  assert.equal(readoutSeconds("BASIC", 1600, 1500), 0);
});

check("a flow readout falls to zero, then climbs", () => {
  assert.equal(readoutSeconds("FLOW", 1400, 1500), 100);
  assert.equal(readoutSeconds("FLOW", 1600, 1500), 1600);
});

check("recovery is not one of the work shapes", () => {
  assert.equal(WORK_MODES.includes("RECOVERY" as never), false);
  assert.equal(WORK_MODES.length, 3);
});

check("work and recovery are peers, not siblings of pomodoro", () => {
  assert.equal(sessionKind("POMODORO"), "WORK");
  assert.equal(sessionKind("BASIC"), "WORK");
  assert.equal(sessionKind("FLOW"), "WORK");
  assert.equal(sessionKind("RECOVERY"), "RECOVERY");
});

console.log("\nbalance — work against rest");

check("no time logged at all has no ratio, rather than a zero one", () => {
  assert.equal(recoveryShare(0, 0), null);
  assert.equal(balanceRatio(0, 0), null);
});

check("all work and no rest is a share of zero", () => {
  assert.equal(recoveryShare(3600, 0), 0);
});

check("an even day is a half share and a 1:1 ratio", () => {
  assert.equal(recoveryShare(3600, 3600), 0.5);
  assert.equal(balanceRatio(3600, 3600), 1);
});

check("zero recovery has no ratio rather than infinity", () => {
  assert.equal(balanceRatio(3600, 0), null);
});

check("a rest-only day is a ratio of zero, not null", () => {
  assert.equal(balanceRatio(0, 1800), 0);
});

check("the balance sentence never says NaN or Infinity", () => {
  for (const [work, rest] of [
    [0, 0],
    [3600, 0],
    [0, 3600],
    [3600, 3600],
    [7200, 1800],
    [1800, 7200],
  ]) {
    const sentence = describeBalance(work, rest);
    assert.equal(sentence.includes("NaN"), false);
    assert.equal(sentence.includes("Infinity"), false);
    assert.ok(sentence.length > 0);
  }
});

console.log("\ncapture shorthand — parsed at triage, never at capture");

check("a dumped line with shorthand promotes to a parsed task", () => {
  assert.deepEqual(parseQuickAdd("Email the landlord 20m #Admin p1"), {
    title: "Email the landlord",
    minutes: 20,
    projectName: "Admin",
    priority: "P1",
  });
});

check("a dump with no shorthand promotes verbatim", () => {
  assert.deepEqual(parseQuickAdd("call mum"), {
    title: "call mum",
    minutes: null,
    projectName: null,
    priority: "P4",
  });
});

check("shorthand-only input yields no title, so promotion can refuse it", () => {
  assert.equal(parseQuickAdd("20m #Admin p1").title, "");
});

check("hours and minutes combine", () => {
  assert.equal(parseQuickAdd("thing 1h 30m").minutes, 90);
});

check("an absurd estimate is capped rather than accepted", () => {
  assert.equal(parseQuickAdd("thing 999m").minutes, 480);
});

console.log("\nthe close — stepped through the URL");

check("an unknown step falls back to the first, never throws", () => {
  assert.equal(parseCloseStep("nonsense"), "one-thing");
  assert.equal(parseCloseStep(undefined), "one-thing");
  assert.equal(parseCloseStep(["worry"]), "one-thing");
});

check("a real step is preserved, so refresh doesn't restart the ritual", () => {
  assert.equal(parseCloseStep("worry"), "worry");
  // Gratitude moved to /mind; an old deep link starts the ritual over.
  assert.equal(parseCloseStep("gratitude"), "one-thing");
});

check("the three steps advance in order and the last has no next", () => {
  assert.equal(nextCloseStep("one-thing"), "worry");
  assert.equal(nextCloseStep("worry"), "handoff");
  assert.equal(nextCloseStep("handoff"), null);
});

console.log("\ntime blocking — minute arithmetic");

const span = (startMinute: number, endMinute: number) => ({ startMinute, endMinute });

check("touching blocks do not overlap, because the end is exclusive", () => {
  // LOAD-BEARING. If this flips, every back-to-back pair on the calendar
  // renders half width forever, and "the day is double booked" stops meaning
  // anything because it's always true.
  assert.equal(overlaps(span(540, 600), span(600, 660)), false);
  assert.equal(overlaps(span(540, 601), span(600, 660)), true);
  assert.equal(overlaps(span(540, 660), span(560, 600)), true, "fully contained");
  assert.equal(overlaps(span(560, 600), span(540, 660)), true, "the other way round");
});

check("a block cannot be dragged inside out, or to nothing", () => {
  const inverted = clampSpan(600, 540);
  assert.ok(inverted.endMinute > inverted.startMinute);
  assert.ok(inverted.endMinute - inverted.startMinute >= MIN_BLOCK_MINUTES);

  const zero = clampSpan(600, 600);
  assert.equal(zero.endMinute - zero.startMinute, MIN_BLOCK_MINUTES);
});

check("a block dragged past midnight is trimmed, not wrapped", () => {
  const late = spanOfLength(1430, 60);
  assert.equal(late.endMinute, 1440);
  assert.ok(late.startMinute < late.endMinute);
});

check("snapping goes to the nearest quarter hour", () => {
  assert.equal(snap(0), 0);
  assert.equal(snap(7), 0);
  assert.equal(snap(8), 15);
  assert.equal(snap(608), 615);
  assert.equal(snap(-40), 0, "and never below zero");
});

check("overlapping spans merge instead of producing a phantom gap", () => {
  // The bug this guards: a naive pairwise walk reports free time between two
  // blocks that overlap, and the scheduler then books a task into it.
  const merged = mergeSpans([span(540, 660), span(600, 720)]);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0], span(540, 720));
});

check("claimed time counts double bookings once", () => {
  assert.equal(claimedMinutes([span(540, 660), span(600, 720)]), 180);
  assert.equal(claimedMinutes([]), 0);
});

check("free slots are the complement of the busy ones", () => {
  const free = freeSlots([span(540, 600), span(660, 720)], 480, 780);
  assert.deepEqual(free, [span(480, 540), span(600, 660), span(720, 780)]);
});

check("an empty day is one free slot, and a full one is none", () => {
  assert.deepEqual(freeSlots([], 540, 600), [span(540, 600)]);
  assert.deepEqual(freeSlots([span(500, 700)], 540, 600), []);
});

check("scheduling finds the first gap the task actually fits in", () => {
  const day = [span(540, 600), span(615, 700)];
  const slot = findFreeSlot(day, 30, 480);
  assert.ok(slot);
  assert.equal(slot.startMinute, 480, "the gap before the first block");
  assert.equal(slot.endMinute, 510);

  // 45 minutes doesn't fit before 09:00 (only 60 does, but 15 is left after
  // the first block), so it lands after the second.
  const later = findFreeSlot(day, 90, 540);
  assert.ok(later);
  assert.ok(later.startMinute >= 700);
});

check("a full day returns no slot rather than inventing one", () => {
  // LOAD-BEARING. Returning a slot here would silently stack blocks on top of
  // each other, which is exactly how a calendar stops being believed.
  assert.equal(findFreeSlot([span(0, 1440)], 30, 0), null);
  assert.equal(findFreeSlot([span(540, 600)], 120, 540, 600), null);
});

check("a found slot never collides with what's already there", () => {
  const day = [span(540, 600), span(615, 700), span(800, 900)];
  const slot = findFreeSlot(day, 60, 540);
  assert.ok(slot);
  assert.deepEqual(conflictsWith(slot, day.map((s, i) => ({ ...s, id: String(i) }))), []);
});

check("editing a block does not report it as conflicting with itself", () => {
  const blocks = [{ ...span(540, 600), id: "a" }, { ...span(700, 760), id: "b" }];
  assert.equal(conflictsWith(span(540, 600), blocks).length, 1);
  assert.equal(conflictsWith(span(540, 600), blocks, "a").length, 0);
});

check("overlapping blocks are laid out side by side", () => {
  const laid = layoutColumns([
    { ...span(540, 660), id: "a" },
    { ...span(600, 720), id: "b" },
  ]);
  assert.equal(laid.length, 2);
  assert.deepEqual(laid.map((item) => item.columns), [2, 2]);
  assert.deepEqual([...new Set(laid.map((item) => item.column))].sort(), [0, 1]);
});

check("an uncontested block is never narrowed by a busy morning elsewhere", () => {
  const laid = layoutColumns([
    { ...span(540, 660), id: "a" },
    { ...span(600, 720), id: "b" },
    { ...span(900, 960), id: "afternoon" },
  ]);
  const afternoon = laid.find((item) => item.block.id === "afternoon")!;
  assert.equal(afternoon.columns, 1, "clusters break where nothing is running");
});

check("minute-of-day formatting round-trips", () => {
  assert.equal(formatMinuteOfDay(545), "09:05");
  assert.equal(formatMinuteOfDay(0), "00:00");
  assert.equal(formatMinuteOfDay(1440), "00:00", "midnight at the far end");
  assert.equal(parseMinuteOfDay("09:05"), 545);
  assert.equal(parseMinuteOfDay("23:59"), 1439);
});

check("every scheduled block starts at 15 minutes, whatever the estimate", () => {
  // LOAD-BEARING. The whole point of the scheduling path: estimates inform,
  // they don't constrain, and the person adjusts after it lands.
  assert.equal(planMinutes(), 15);
  assert.equal(PLAN_DEFAULT_MINUTES, 15);
  assert.equal(PLAN_CUE_MINUTES, 15);
});

check("there are exactly two palettes, plus following the device", () => {
  // The `.dark` class is the switch every dark: variant, sonner and chart
  // keys off, so dark must resolve to dark and light to light.
  assert.deepEqual([...THEMES].sort(), ["dark", "light", "system"]);
  assert.equal(resolveTheme("dark"), "dark");
  assert.equal(resolveTheme("light"), "light");
  assert.equal(resolveTheme("system"), systemTheme());
});

check("a malformed time is rejected rather than coerced to midnight", () => {
  // Coercing would move someone's block to 00:00 with no error shown.
  assert.equal(parseMinuteOfDay("nonsense"), null);
  assert.equal(parseMinuteOfDay("25:00"), null);
  assert.equal(parseMinuteOfDay("9:5"), null);
  assert.equal(parseMinuteOfDay(""), null);
});

console.log("\nblocks that hold several tasks");

/**
 * The grid's own arithmetic, restated: 2px a minute, floored at one line so a
 * 5-minute block is still a target. Restated here rather than imported so that
 * a change to the grid's scale fails these checks loudly, instead of quietly
 * passing against a number the component no longer uses.
 */
const blockHeightPx = (minutes: number) => Math.max(18, minutes * 2 - 2);

/** The grid's density steps, restated: compact under 45m, tight under 15m. */
const layoutAt = (minutes: number, taskCount: number) =>
  layoutBlockBody({
    heightPx: blockHeightPx(minutes),
    taskCount,
    isCue: false,
    compact: minutes < 45,
    tight: minutes < 15,
  });

check("an unnamed group is called by its progress, not by its count", () => {
  // "3 tasks" said the same thing twice — once as a heading, once as the three
  // lines directly beneath it. The fraction is the one fact the list can't say.
  assert.deepEqual(
    blockProgressParts({ tasks: [{ doneAt: null }, { doneAt: null }] }),
    { done: 0, total: 2 },
  );
  assert.deepEqual(
    blockProgressParts({
      tasks: [{ doneAt: new Date() }, { doneAt: null }, { doneAt: null }],
    }),
    { done: 1, total: 3 },
  );
});

check("a block with nothing in it has no progress to report", () => {
  // "0 of 0" is not a fact, it is a placeholder, and a named block has a name.
  assert.equal(blockProgressParts({ tasks: [] }), null);
});

check("progress counts the block's own ticks, never the task's completion", () => {
  // LOAD-BEARING. These are different claims: a task finished inside a two-hour
  // block is evidence about the block, and the task is a separate record.
  const link = { doneAt: null } as { doneAt: Date | null };
  assert.deepEqual(blockProgressParts({ tasks: [link, link] }), {
    done: 0,
    total: 2,
  });
});

check("a named block keeps its name, whatever is inside it", () => {
  // "Gym" reads better than the three exercises you happen to do there.
  assert.equal(
    blockLabel({
      title: "Gym",
      tasks: [{ title: "Squats" }, { title: "Rows" }],
    }),
    "Gym",
  );
});

check("an unnamed block with one task reads as that task", () => {
  // LOAD-BEARING for continuity: this is what makes a one-task block
  // indistinguishable from the way every block looked before grouping existed.
  assert.equal(
    blockLabel({ title: "", tasks: [{ title: "Draft intro" }] }),
    "Draft intro",
  );
});

check("an unnamed block with several counts them rather than picking one", () => {
  // Naming it after its first task would invent a priority the feature
  // deliberately does not have.
  const label = blockLabel({
    title: "",
    tasks: [{ title: "A" }, { title: "B" }, { title: "C" }],
  });
  assert.equal(label, "3 tasks");
  assert.notEqual(label, "A");
});

check("whitespace is not a name", () => {
  assert.equal(
    blockLabel({ title: "   ", tasks: [{ title: "Draft" }] }),
    "Draft",
  );
});

check("a block with neither a name nor tasks still says something", () => {
  // Reachable only from a row written before the validation rule, but a label
  // of "undefined" on the grid is worse than an honest fallback.
  assert.equal(blockLabel({ title: "", tasks: [] }), "Untitled block");
});

check("the long form truncates with a count, never silently", () => {
  const block = {
    title: "",
    tasks: [
      { title: "A" },
      { title: "B" },
      { title: "C" },
      { title: "D" },
    ],
  };
  assert.equal(blockTaskSummary(block, 2), "A, B +2");
  assert.equal(blockTaskSummary(block, 9), "A, B, C, D");
  assert.equal(blockTaskSummary({ title: "x", tasks: [] }, 2), "");
});

check("a block with room for its tasks draws all of them", () => {
  // The case the whole feature exists for: two hours, three unrelated things.
  const { fit, showMeta } = layoutAt(120, 3);
  assert.equal(fit.showList, true);
  assert.equal(fit.visible, 3);
  assert.equal(fit.hidden, 0);
  assert.equal(showMeta, true, "there is room for the stamp too");
});

check("a 45-minute block trades its time stamp for the third task", () => {
  // LOAD-BEARING, and the bug this check exists for: the budget used to forget
  // the chip's own 8px of padding, so three rows and a stamp were promised more
  // height than the block had and the stamp landed on the last row.
  const withMeta = layoutAt(45, 3);
  assert.equal(withMeta.fit.visible, 3, "all three fit once the stamp yields");
  assert.equal(withMeta.fit.hidden, 0);
  assert.equal(withMeta.showMeta, false, "the stamp gave way, not the task");

  // And the arithmetic that decides it: everything drawn still fits the block.
  const drawn = CHIP_PAD_Y_PX + HEADER_PX + LIST_GAP_PX + 3 * TASK_LINE_PX;
  assert.ok(drawn <= blockHeightPx(45), `${drawn} > ${blockHeightPx(45)}`);
});

check("a short block summarises rather than drawing a clipped list", () => {
  // A half-line at the bottom is a task the reader would take for absent, which
  // is worse than being told how many there are.
  const { fit } = layoutAt(30, 4);
  assert.equal(fit.showList, false);
  assert.equal(fit.visible, 0);
  assert.equal(fit.hidden, 4);
});

check("a list is never one task and a '+N more'", () => {
  // Two spare lines is the floor: one is the summary, so one task plus a
  // summary is a list that teases rather than helps.
  const narrow = fitTaskLines(TASK_LINE_PX, 5);
  assert.equal(narrow.showList, false);
  assert.equal(narrow.hidden, 5);

  const wider = fitTaskLines(TASK_LINE_PX * 3, 5);
  assert.equal(wider.showList, true);
  assert.equal(wider.visible, 2, "one line of the room is the summary");
  assert.equal(wider.hidden, 3);
  assert.equal(wider.visible + wider.hidden, 5, "nothing is lost in the count");
});

check("a single-task block never gives up its stamp for a list it won't draw", () => {
  // The trap in the yield rule: a single-task block passes taskCount 0, so
  // there is no list to make room for and the stamp must survive. Swept,
  // because the bug would only show at the heights where the room is tight.
  for (const minutes of [46, 60, 90, 120, 240]) {
    const { fit, showMeta } = layoutAt(minutes, 0);
    assert.equal(fit.showList, false, `${minutes}m`);
    assert.equal(showMeta, true, `${minutes}m lost its stamp`);
  }
});

check("a compact block carries no stamp, and that is the whole of it", () => {
  // Under 45 minutes the stamp goes regardless of what would fit — a 40-minute
  // block is a slice of a morning, and its start time is already written on the
  // grid beside it.
  for (const minutes of [5, 15, 30, 44]) {
    assert.equal(layoutAt(minutes, 0).showMeta, false, `${minutes}m should be compact`);
  }
});

check("nothing is ever drawn past the bottom of its block", () => {
  // The invariant the whole budget exists for, swept across every block length
  // the grid can draw and every task count a block may hold.
  for (let minutes = 5; minutes <= 8 * 60; minutes += 5) {
    const heightPx = blockHeightPx(minutes);
    for (const taskCount of [2, 3, 5, 8]) {
      const { fit, showMeta } = layoutAt(minutes, taskCount);
      const where = `${minutes}m with ${taskCount}`;

      const padY = minutes < 15 ? TIGHT_CHIP_PAD_Y_PX : CHIP_PAD_Y_PX;
      const rows = fit.showList ? fit.visible + (fit.hidden > 0 ? 1 : 0) : 0;
      const drawn =
        padY +
        HEADER_PX +
        (rows > 0 ? LIST_GAP_PX + rows * TASK_LINE_PX : 0) +
        (showMeta ? META_PX + FOOTER_PAD_PX : 0);

      assert.ok(drawn <= heightPx, `${where} draws ${drawn}px in ${heightPx}px`);
      if (fit.showList) assert.ok(fit.visible >= 1, `${where} drew an empty list`);
    }
  }
});

check("a two-line single-task heading still leaves room for its stamp", () => {
  // A tall single-task block clamps its title to two lines, so its heading is
  // twice HEADER_PX — more than the budget reserves for it. That is safe only
  // because exactly this case draws no list, so the heights are never tight;
  // the shortest block allowed a stamp is 46 minutes.
  const twoLineHeading = HEADER_PX * 2;
  for (const minutes of [46, 60, 90, 240]) {
    const heightPx = blockHeightPx(minutes);
    const drawn = CHIP_PAD_Y_PX + twoLineHeading + META_PX + FOOTER_PAD_PX;
    assert.ok(drawn <= heightPx, `${minutes}m: draws ${drawn}px in ${heightPx}px`);
  }
});

check("the drawn lines and the summary always add back up", () => {
  for (const room of [0, 1, 2, 3, 4, 6, 9]) {
    for (const count of [0, 1, 2, 3, 5, 8]) {
      const fit = fitTaskLines(room * TASK_LINE_PX, count);
      const where = `room ${room}, count ${count}`;

      assert.equal(fit.visible + fit.hidden, count, `${where} lost a task`);
      assert.equal(fit.room, room, `${where} miscounted its own capacity`);

      if (!fit.showList) {
        // Nothing is drawn, so nothing may be counted as drawn.
        assert.equal(fit.visible, 0, where);
        continue;
      }

      // What is drawn, plus the summary line when one is needed, has to fit.
      assert.ok(
        fit.visible + (fit.hidden > 0 ? 1 : 0) <= fit.room,
        `${where} drew past the bottom of the block`,
      );
    }
  }
});

console.log("\nhabit stacking — cues and chains");

const cue = (
  anchorTaskId: string | null,
  anchorLabel: string | null,
  anchorMinutes = 5,
) => ({ anchorTaskId, anchorLabel, anchorMinutes });

check("a cue block ends exactly where the habit it cues begins", () => {
  // LOAD-BEARING. Adjacency IS habit stacking — a cue with a gap after it is
  // just an unrelated block, and one that overlaps has eaten the habit's time.
  const habit = span(480, 540);
  const placed = cueSpanFor(habit, 5)!;
  assert.equal(placed.endMinute, habit.startMinute);
  assert.equal(placed.startMinute, 475);
  assert.equal(overlaps(placed, habit), false);
});

check("a cue up against midnight is shortened, never pushed past it", () => {
  // The alternative is moving the habit to make room, which silently rewrites
  // the time you chose.
  const placed = cueSpanFor(span(3, 60), 30)!;
  assert.equal(placed.startMinute, 0);
  assert.equal(placed.endMinute, 3, "abuts, even at 3 minutes long");

  assert.equal(cueSpanFor(span(0, 60), 15), null, "nothing comes before 00:00");
});

check("a habit anchor's own estimate beats the fallback minutes", () => {
  // Two answers to "how long does the workout take" is one too many, and the
  // habit's own estimate is the one every other surface already shows.
  assert.equal(cueLengthMinutes(cue("workout", null, 5), 45 * 60), 45);
  assert.equal(cueLengthMinutes(cue("workout", null, 5), null), 5);
  // A label anchor has no estimate to borrow, whatever gets passed.
  assert.equal(cueLengthMinutes(cue(null, "tea", 7), 45 * 60), 7);
  assert.equal(
    cueLengthMinutes(cue(null, "tea", 1), null),
    MIN_BLOCK_MINUTES,
    "and never shorter than the shortest block",
  );
});

check("the anchor's title comes from whichever kind of anchor it is", () => {
  assert.equal(anchorTitleOf(cue("workout", null), "Workout"), "Workout");
  assert.equal(anchorTitleOf(cue(null, "drinking tea"), undefined), "drinking tea");
  assert.equal(
    anchorTitleOf(cue("workout", null), undefined),
    null,
    "a habit anchor with no title in hand resolves to nothing, not to ''",
  );
  assert.equal(anchorTitleOf(cue(null, "   ")), null, "whitespace is not a cue");
});

check("the recipe reads as a sentence, because that's the technique", () => {
  assert.equal(
    describeStack("drinking tea", "Meditation"),
    "After drinking tea, I will Meditation.",
  );
  assert.equal(describeCue("drinking tea"), "After drinking tea");
  assert.equal(describeCue(null), null, "no anchor, no sentence");
});

check("stacking a habit on itself is a cycle", () => {
  assert.equal(wouldCycle("a", "a", new Map()), true);
});

check("a cycle is caught however far down the chain it closes", () => {
  // LOAD-BEARING. The chain is walked by following each habit's own anchor, so a
  // loop anywhere in it hangs every surface that renders the stack.
  const edges = cueEdges([
    { taskId: "meditation", anchorTaskId: "tea-habit" },
    { taskId: "journal", anchorTaskId: "meditation" },
  ]);

  assert.equal(wouldCycle("tea-habit", "journal", edges), true, "3-cycle");
  assert.equal(wouldCycle("tea-habit", "meditation", edges), true, "2-cycle");
  assert.equal(
    wouldCycle("stretching", "journal", edges),
    false,
    "extending the chain is fine",
  );
});

check("label anchors never take part in a cycle", () => {
  // They're leaves: nothing can be stacked on a thing that isn't a habit.
  const edges = cueEdges([{ taskId: "meditation", anchorTaskId: null }]);
  assert.equal(edges.size, 0);
  assert.equal(wouldCycle("meditation", "journal", edges), false);
});

check("the chain comes back earliest first, and stops at the root", () => {
  const edges = cueEdges([
    { taskId: "meditation", anchorTaskId: "tea-habit" },
    { taskId: "journal", anchorTaskId: "meditation" },
  ]);

  assert.deepEqual(chainOf("journal", edges), [
    "tea-habit",
    "meditation",
    "journal",
  ]);
  assert.deepEqual(chainOf("tea-habit", edges), ["tea-habit"], "a root is itself");
});

check("walking a corrupt chain terminates instead of hanging the render", () => {
  // wouldCycle should mean this can never be stored, but a walk that could spin
  // forever on bad data is not worth the two lines it saves.
  const looped = new Map([
    ["a", "b"],
    ["b", "a"],
  ]);
  assert.deepEqual(chainOf("a", looped), ["b", "a"]);
});

console.log("\nsteps — the way in");

const step = (
  id: string,
  position: number,
  estimatedSeconds: number | null,
  completedAt: Date | null = null,
) => ({ id, title: id, position, estimatedSeconds, completedAt });

check("the first step is by position, not by array order", () => {
  const steps = [step("b", 1, null), step("a", 0, null)];
  assert.equal(firstStep(steps)?.id, "a");
});

check("the next step is the first unticked one, which is not the first step", () => {
  // These two diverge the moment you tick anything, and every surface that
  // renders a checklist depends on the difference.
  const steps = [step("a", 0, null, new Date()), step("b", 1, null)];
  assert.equal(firstStep(steps)?.id, "a");
  assert.equal(nextStep(steps)?.id, "b");
});

check("a fully ticked task has no next step", () => {
  const done = [step("a", 0, null, new Date())];
  assert.equal(nextStep(done), null);
  assert.equal(stepProgress(done).allDone, true);
});

check("progress on a task with no steps is zero, not NaN", () => {
  const empty = stepProgress([]);
  assert.equal(empty.ratio, 0);
  assert.equal(empty.allDone, false, "nothing to do is not the same as done");
});

check("a two-minute first step is gentle and a twenty-minute one is not", () => {
  assert.equal(isGentleStart(step("a", 0, EASY_FIRST_STEP_SECONDS)), true);
  assert.equal(isGentleStart(step("a", 0, EASY_FIRST_STEP_SECONDS + 1)), false);
});

check("an unestimated first step is 'can't tell', never a warning", () => {
  // LOAD-BEARING. Returning false here would nag about every optional field
  // left blank, which is the fastest way to make someone stop opening the app.
  assert.equal(isGentleStart(step("a", 0, null)), null);
  assert.equal(isGentleStart(null), null);
});

console.log("\none bar: the claim");

check("the claim alone is the whole day", () => {
  // Ticking books no number: the claim is a statement about the named act,
  // not a measurement. It is also already a complete day — no figure is
  // owed beside it.
  assert.equal(dayStatus({ minimalTaskDone: true, progress: 0 }), "DONE");
});

check("a log alone is the whole day", () => {
  // Logging anything means you showed up. The optional log has no threshold
  // to be past — presence is the whole question.
  assert.equal(dayStatus({ minimalTaskDone: false, progress: 3 }), "DONE");
});

check("with neither claim nor log, the day is still pending", () => {
  assert.equal(dayStatus({ minimalTaskDone: false, progress: 0 }), "PENDING");
});

check("claim and log together are still one day", () => {
  // LOAD-BEARING: one day is one day. Both is not a double feature — the
  // status is derived from one record, never stored twice. And "went beyond"
  // is a boolean about the log only: the claim never counts as kept going,
  // or ticking the bar would quietly report a good day.
  assert.equal(dayStatus({ minimalTaskDone: true, progress: 2 }), "DONE");
  assert.equal(wentBeyond({ minimalTaskDone: true, progress: 0 }), false);
  assert.equal(wentBeyond({ minimalTaskDone: true, progress: 2 }), true);
});

check("a required note holds a recorded day hostage until it lands", () => {
  // LOAD-BEARING: the act is recorded, the day waits. The feedback gate is
  // the caller's business (it has to read the note); this is the rule it
  // applies — and it applies to the claim exactly as to the log.
  assert.equal(dayStatus({ minimalTaskDone: true, progress: 0 }, false), "PENDING");
  assert.equal(dayStatus({ minimalTaskDone: true, progress: 0 }, true), "DONE");
});

check("Do the warmup becomes Did the warmup, and a stranger's phrasing gets the fixed frame", () => {
  // Rewriting a stranger's grammar would be worse than a predictable frame:
  // "Did Read a page" is broken, "Did it — Read a page" is clumsy once.
  assert.equal(claimDone("Do the warmup"), "Did the warmup");
  assert.equal(claimDone("Read a page"), "Did it — Read a page");
});

check("the clock can move the log down, and the hand-entered part is a floor", () => {
  // The case this exists for: a timer left running all night books a log
  // nobody had, so the figure follows the clock down. But only the part the
  // clock earned — what was entered or tapped by hand stays. Someone who
  // said "I did this" does not lose it because a different session on the
  // same date was wrong. And the clock still rises, like crediting does.
  assert.equal(recreditedProgress(40, 40 * 60, 5 * 60), 5);
  assert.equal(recreditedProgress(40, 40 * 60, 0), 0);
  assert.equal(recreditedProgress(5, 5 * 60, 40 * 60), 40);
  // Progress 10 with only 2 minutes ever on the clock: 8 of those minutes
  // were hand-entered, and are the floor.
  assert.equal(recreditedProgress(10, 2 * 60, 0), 10);
  assert.equal(recreditedProgress(10, 2 * 60, 60), 10);
  // Once the clock exceeds the hand-entered floor, the clock wins again.
  assert.equal(recreditedProgress(10, 2 * 60, 30 * 60), 30);
});

check("a correction moves the log and cannot reach the claim", () => {
  // The claim is a separate flag and is never this function's business: it
  // takes and returns numbers only, so there is no argument here that could
  // untick anything. Correcting a runaway timer to zero empties the log —
  // the claim stands, and the day with it. (Unticking is the write path's
  // whole undo, and it wipes both: a half-undo would leave the record of a
  // day the user just said didn't happen.)
  const log = recreditedProgress(40, 40 * 60, 0);
  assert.equal(log, 0);
  assert.equal(dayStatus({ minimalTaskDone: true, progress: log }), "DONE");
});

check("the log agrees in number, and the bar's sentence is the whole promise", () => {
  // Unit agreement on the figure, and the sentence under the title that
  // says there is no second bar to hit.
  assert.equal(formatLogged(2, "MINUTES"), "2 minutes");
  assert.equal(formatLogged(1, "MINUTES"), "1 minute");
  assert.equal(formatLogged(3, "COUNT"), "3 times");
  assert.equal(formatLogged(1, "COUNT"), "1 time");
  assert.equal(
    describeBar({ unit: "MINUTES", minimalTask: "Do the warmup" }),
    "Do the warmup counts the whole day",
  );
});

check("logged time floors into minutes rather than rounding up", () => {
  // Rounding up would let a one-minute habit be completed by opening the timer
  // and closing it again.
  assert.equal(minutesFromSeconds(59), 0);
  assert.equal(minutesFromSeconds(60), 1);
  assert.equal(minutesFromSeconds(119), 1);
  assert.equal(minutesFromSeconds(-10), 0);
});

// ---------------------------------------------------------------- corrections

check("a hand-corrected duration is clamped, not rejected", () => {
  assert.equal(clampLoggedSeconds(300), 300);
  // Zero is a legitimate claim: "I left the timer running, this didn't happen".
  assert.equal(clampLoggedSeconds(0), 0);
  assert.equal(clampLoggedSeconds(-60), 0);
  assert.equal(clampLoggedSeconds(MAX_LOGGED_SECONDS + 1), MAX_LOGGED_SECONDS);
  assert.equal(clampLoggedSeconds(Number.NaN), 0);
  assert.equal(clampLoggedSeconds(90.6), 91);
});

check("correcting a session down takes its overtime with it", () => {
  // The case this feature exists for: 17 hours logged against a 5-minute task.
  const target = 300;
  assert.equal(adjustedOvertime("FLOW", 17 * 3600, target), 17 * 3600 - target);
  // LOAD-BEARING: overtime is a subset of elapsed, so a correction that lands
  // under the target must leave none behind. Otherwise /stats reports more
  // time past the goal than was logged at all.
  assert.equal(adjustedOvertime("FLOW", 300, target), 0);
  assert.equal(adjustedOvertime("FLOW", 60, target), 0);
  // Rest has no target to overrun, exactly as in endSession.
  assert.equal(adjustedOvertime("RECOVERY", 9999, 0), 0);
  assert.equal(adjustedOvertime("BASIC", 9999, 0), 0);
});

// ---------------------------------------------------------------- transitions

check("break time is not logged as work", () => {
  // THE regression this guards. A pomodoro of 25m focus, 40m break, 25m focus
  // has 90 minutes on the wall clock and 50 minutes of work in it.
  const spans = [
    { kind: "FOCUS" as const, seconds: 25 * 60 },
    { kind: "SHORT_BREAK" as const, seconds: 40 * 60 },
    { kind: "FOCUS" as const, seconds: 25 * 60 },
  ];
  assert.equal(loggedElapsedSeconds(90 * 60, spans), 50 * 60);

  // A long break counts the same way; only the label differs.
  assert.equal(
    loggedElapsedSeconds(30 * 60, [{ kind: "LONG_BREAK", seconds: 15 * 60 }]),
    15 * 60,
  );
});

check("a session with no breaks logs exactly what it always did", () => {
  // LOAD-BEARING: this is what keeps every session written before the fix
  // reading the same as it always has. BASIC, FLOW and single-interval
  // pomodoros have no break interval, so subtraction is a no-op.
  assert.equal(loggedElapsedSeconds(1500, [{ kind: "FOCUS", seconds: 1500 }]), 1500);
  assert.equal(loggedElapsedSeconds(1500, []), 1500);
  // Recovery is the session, not a break inside one.
  assert.equal(
    loggedElapsedSeconds(3600, [{ kind: "RECOVERY", seconds: 3600 }]),
    3600,
  );
  assert.equal(isBreakKind("RECOVERY"), false);
  assert.equal(isBreakKind("FOCUS"), false);
  assert.equal(isBreakKind("SHORT_BREAK"), true);
  assert.equal(isBreakKind("LONG_BREAK"), true);
});

check("logged time can never go negative", () => {
  // Breaks are resolved from a different clock than the session, so rounding
  // can in principle put them over. Clamping here rather than trusting the
  // arithmetic, because a negative would flow into habit progress.
  assert.equal(loggedElapsedSeconds(60, [{ kind: "SHORT_BREAK", seconds: 300 }]), 0);
  assert.equal(loggedElapsedSeconds(0, []), 0);
  assert.equal(
    loggedElapsedSeconds(600, [{ kind: "SHORT_BREAK", seconds: -300 }]),
    600,
  );
});

check("an interval knows how far past its own target it has run", () => {
  assert.equal(intervalOverrunSeconds(300, 300), 0);
  assert.equal(intervalOverrunSeconds(2400, 300), 2100);
  assert.equal(intervalOverrunSeconds(120, 300), 0);
  // Recovery has no target, so it can never be overrunning — the same guard
  // every other function in timer-math carries.
  assert.equal(intervalOverrunSeconds(9999, 0), 0);
  assert.equal(intervalOverrunSeconds(9999, -1), 0);
});

const block = (
  id: string,
  startMinute: number,
  endMinute: number,
  extra: Partial<TransitionBlock> = {},
): TransitionBlock => ({
  id,
  title: id,
  startMinute,
  endMinute,
  cueForId: null,
  hasCue: false,
  ...extra,
});

check("a gap between two blocks is a transition with a length", () => {
  const found = transitionsForDay([
    block("a", 540, 600),
    block("b", 612, 672),
  ]);
  assert.equal(found.length, 1);
  assert.equal(found[0].minutes, 12);
  assert.equal(found[0].kind, "ok");
  assert.equal(found[0].beforeTitle, "a");
  assert.equal(found[0].afterTitle, "b");
});

check("two blocks planned flush together are flagged, not ignored", () => {
  // LOAD-BEARING: `mergeSpans` coalesces touching blocks, so the zero-minute
  // switch is invisible to a merged walk — and it is the one most worth
  // saying something about, because every later overrun cascades from it.
  const found = transitionsForDay([block("a", 540, 600), block("b", 600, 660)]);
  assert.equal(found.length, 1);
  assert.equal(found[0].minutes, 0);
  assert.equal(found[0].kind, "none");
});

check("a tight switch is distinguished from a workable one", () => {
  const tight = transitionsForDay([block("a", 540, 600), block("b", 604, 660)]);
  assert.equal(tight[0].kind, "tight");
  // The boundary itself is still tight; one minute past it is not.
  const edge = transitionsForDay([block("a", 540, 600), block("b", 605, 660)]);
  assert.equal(edge[0].kind, "tight");
  const roomy = transitionsForDay([block("a", 540, 600), block("b", 606, 660)]);
  assert.equal(roomy[0].kind, "ok");
});

check("free time is not a transition", () => {
  // Ninety minutes between two things needs no help from the calendar, and
  // drawing a strip across it would make the day look busier than it is.
  assert.deepEqual(
    transitionsForDay([block("a", 540, 600), block("b", 690, 750)]),
    [],
  );
  // Exactly at the ceiling still counts; one minute past it does not.
  assert.equal(
    transitionsForDay([block("a", 540, 600), block("b", 630, 690)]).length,
    1,
  );
  assert.equal(
    transitionsForDay([block("a", 540, 600), block("b", 631, 690)]).length,
    0,
  );
});

check("overlapping blocks produce no phantom transition", () => {
  // A naive pairwise walk reports a gap between the end of the first and the
  // start of the second whenever they overlap. There is no gap there at all.
  assert.deepEqual(
    transitionsForDay([block("a", 540, 620), block("b", 600, 660)]),
    [],
  );
  // And a real gap after an overlapping pair is still found.
  const found = transitionsForDay([
    block("a", 540, 620),
    block("b", 600, 660),
    block("c", 670, 700),
  ]);
  assert.equal(found.length, 1);
  assert.equal(found[0].minutes, 10);
});

check("a habit-stack cue is meant to touch its habit", () => {
  // `cueSpanFor` builds the pair to abut exactly, because "after I pour my tea,
  // I will meditate" only works if nothing comes between them. Warning here
  // would be the calendar objecting to the one deliberate adjacency in the day.
  assert.deepEqual(
    transitionsForDay([
      block("tea", 540, 545, { cueForId: "meditate" }),
      block("meditate", 545, 560, { hasCue: true }),
    ]),
    [],
  );
});

check("one block, or none, has nothing to switch between", () => {
  assert.deepEqual(transitionsForDay([]), []);
  assert.deepEqual(transitionsForDay([block("a", 540, 600)]), []);
});

check("the day's switching time and its tight count roll up", () => {
  const found = transitionsForDay([
    block("a", 540, 600),
    block("b", 612, 660), // 12 min — ok
    block("c", 660, 700), // flush — none
    block("d", 703, 760), // 3 min — tight
  ]);
  assert.equal(transitionMinutes(found), 15);
  assert.equal(tightCount(found), 2);
});

check("dropping a block against its neighbour is reported", () => {
  const day = [block("a", 540, 600), block("b", 700, 760)];
  assert.equal(abutsNeighbour({ startMinute: 600, endMinute: 660 }, day), true);
  assert.equal(abutsNeighbour({ startMinute: 603, endMinute: 660 }, day), true);
  assert.equal(abutsNeighbour({ startMinute: 620, endMinute: 690 }, day), false);
  // Moving a block must not see itself as the neighbour it is crowding.
  assert.equal(
    abutsNeighbour({ startMinute: 540, endMinute: 600 }, day, "a"),
    false,
  );
});

check("a break taken on purpose is not a break that got away", () => {
  // LOAD-BEARING: these look identical on a clock and mean opposite things.
  // Pressing "5 more" raises the target, so the extra lands in `extended`;
  // walking away leaves the target alone, so it lands in `overrun`. Merging
  // them makes the whole panel meaningless.
  const summary = summariseBreaks([
    // Chose five more minutes, then took exactly that.
    { plannedSeconds: 300, targetSeconds: 600, elapsedSeconds: 600, overtimeSeconds: 0 },
    // Planned five, disappeared for forty.
    { plannedSeconds: 300, targetSeconds: 300, elapsedSeconds: 2400, overtimeSeconds: 2100 },
  ]);
  assert.equal(summary.extendedSeconds, 300);
  assert.equal(summary.overrunSeconds, 2100);
  assert.equal(summary.overranCount, 1);
  assert.equal(summary.takenSeconds, 3000);
});

check("the typical break is a median, so one lost afternoon can't define it", () => {
  const rows = [300, 360, 420, 300, 3 * 3600].map((elapsedSeconds) => ({
    plannedSeconds: 300,
    targetSeconds: 300,
    elapsedSeconds,
    overtimeSeconds: Math.max(0, elapsedSeconds - 300),
  }));
  const summary = summariseBreaks(rows);
  // The mean here is over half an hour; the median describes the ordinary day.
  assert.equal(summary.medianTakenSeconds, 360);
  assert.equal(summary.medianPlannedSeconds, 300);
});

check("there is no story in a handful of breaks that behaved", () => {
  assert.equal(summariseBreaks([]).count, 0);
  assert.equal(breaksWorthReporting(summariseBreaks([])), false);

  const honest = Array.from({ length: 5 }, () => ({
    plannedSeconds: 300,
    targetSeconds: 300,
    elapsedSeconds: 310,
    overtimeSeconds: 10,
  }));
  assert.equal(breaksWorthReporting(summariseBreaks(honest)), false);

  const stretched = Array.from({ length: 5 }, () => ({
    plannedSeconds: 300,
    targetSeconds: 300,
    elapsedSeconds: 1140,
    overtimeSeconds: 840,
  }));
  assert.equal(breaksWorthReporting(summariseBreaks(stretched)), true);

  // Two bad breaks is a Tuesday, not a pattern.
  assert.equal(breaksWorthReporting(summariseBreaks(stretched.slice(0, 2))), false);
});

// ---------------------------------------------------------------- routines

/** The 83 seeded exercises, in the shape the generator consumes. */
const EXERCISES: PoolExercise[] = [
  { id: "bridge", equipment: "YOGA", goal: "GLUTE_STRENGTH", type: "STRENGTH", difficulty: "EASY", bodyParts: ["GLUTES", "HAMSTRINGS", "LOWER_BACK"] },
  { id: "low-lunge", equipment: "YOGA", goal: "HIP_FLEXOR_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["HIP_FLEXORS", "QUADS", "GLUTES"] },
  { id: "pelvic-tilts", equipment: "YOGA", goal: "POSTURE_AWARENESS", type: "MOBILITY", difficulty: "EASY", bodyParts: ["CORE", "LOWER_BACK"] },
  { id: "cat-cow", equipment: "YOGA", goal: "LOWER_BACK_RELIEF", type: "MOBILITY", difficulty: "EASY", bodyParts: ["SPINE", "CORE", "LOWER_BACK"] },
  { id: "bird-dog", equipment: "YOGA", goal: "CORE_STABILITY", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["CORE", "GLUTES", "LOWER_BACK"] },
  { id: "locust", equipment: "YOGA", goal: "UPPER_BACK_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["GLUTES", "HAMSTRINGS", "UPPER_BACK", "LOWER_BACK"] },
  { id: "boat", equipment: "YOGA", goal: "CORE_STABILITY", type: "STRENGTH", difficulty: "HARD", bodyParts: ["CORE", "HIP_FLEXORS"] },
  { id: "reclined-twist", equipment: "YOGA", goal: "LOWER_BACK_RELIEF", type: "MOBILITY", difficulty: "EASY", bodyParts: ["LOWER_BACK", "SPINE"] },
  { id: "childs", equipment: "YOGA", goal: "LOWER_BACK_RELIEF", type: "MOBILITY", difficulty: "EASY", bodyParts: ["LOWER_BACK", "HIP_FLEXORS", "SHOULDERS"] },
  { id: "down-dog", equipment: "YOGA", goal: "HAMSTRING_LENGTH", type: "MOBILITY", difficulty: "MODERATE", bodyParts: ["SHOULDERS", "HAMSTRINGS", "UPPER_BACK"] },
  { id: "cobra", equipment: "YOGA", goal: "UPPER_BACK_STRENGTH", type: "STRENGTH", difficulty: "EASY", bodyParts: ["UPPER_BACK", "CHEST", "LOWER_BACK"] },
  { id: "thread-needle", equipment: "YOGA", goal: "CHEST_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["UPPER_BACK", "SHOULDERS", "CHEST"] },
  { id: "puppy", equipment: "YOGA", goal: "CHEST_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["CHEST", "SHOULDERS", "UPPER_BACK"] },
  { id: "cow-face", equipment: "YOGA", goal: "CHEST_MOBILITY", type: "MOBILITY", difficulty: "MODERATE", bodyParts: ["SHOULDERS", "UPPER_BACK", "CHEST"] },
  { id: "eagle", equipment: "YOGA", goal: "UPPER_BACK_STRENGTH", type: "MOBILITY", difficulty: "MODERATE", bodyParts: ["SHOULDERS", "UPPER_BACK"] },
  { id: "forward-fold", equipment: "YOGA", goal: "HAMSTRING_LENGTH", type: "MOBILITY", difficulty: "EASY", bodyParts: ["HAMSTRINGS", "LOWER_BACK"] },
  { id: "db-glute-bridge", equipment: "DUMBBELL", goal: "GLUTE_STRENGTH", type: "STRENGTH", difficulty: "EASY", bodyParts: ["GLUTES", "HAMSTRINGS", "CORE"] },
  { id: "db-single-bridge", equipment: "DUMBBELL", goal: "GLUTE_STRENGTH", type: "STRENGTH", difficulty: "HARD", bodyParts: ["GLUTES", "HAMSTRINGS", "CORE"] },
  { id: "db-hip-thrust", equipment: "DUMBBELL", goal: "GLUTE_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["GLUTES", "HAMSTRINGS"] },
  { id: "db-rdl", equipment: "DUMBBELL", goal: "HAMSTRING_LENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["HAMSTRINGS", "GLUTES", "LOWER_BACK"] },
  { id: "db-goblet", equipment: "DUMBBELL", goal: "GLUTE_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["GLUTES", "QUADS", "CORE"] },
  { id: "db-dead-bug", equipment: "DUMBBELL", goal: "CORE_STABILITY", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["CORE", "HIP_FLEXORS"] },
  { id: "db-hip-ext", equipment: "DUMBBELL", goal: "GLUTE_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["GLUTES", "HAMSTRINGS"] },
  { id: "db-reverse-lunge", equipment: "DUMBBELL", goal: "GLUTE_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["GLUTES", "QUADS", "CORE"] },
  { id: "db-farmer", equipment: "DUMBBELL", goal: "POSTURE_AWARENESS", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["FULL_BODY", "CORE", "SHOULDERS"] },
  { id: "db-row", equipment: "DUMBBELL", goal: "UPPER_BACK_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["UPPER_BACK", "SHOULDERS"] },
  { id: "db-one-arm-row", equipment: "DUMBBELL", goal: "UPPER_BACK_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["UPPER_BACK", "CORE"] },
  { id: "db-reverse-fly", equipment: "DUMBBELL", goal: "UPPER_BACK_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["UPPER_BACK", "SHOULDERS"] },
  { id: "db-y-raise", equipment: "DUMBBELL", goal: "UPPER_BACK_STRENGTH", type: "STRENGTH", difficulty: "EASY", bodyParts: ["UPPER_BACK", "SHOULDERS"] },
  { id: "db-t-raise", equipment: "DUMBBELL", goal: "UPPER_BACK_STRENGTH", type: "STRENGTH", difficulty: "EASY", bodyParts: ["UPPER_BACK", "SHOULDERS"] },
  { id: "db-ytw", equipment: "DUMBBELL", goal: "UPPER_BACK_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["UPPER_BACK", "SHOULDERS"] },
  { id: "db-pullover", equipment: "DUMBBELL", goal: "CHEST_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["CHEST", "FULL_BODY", "CORE"] },
  { id: "chin-tuck", equipment: "YOGA", goal: "NECK_STRENGTH", type: "STRENGTH", difficulty: "EASY", bodyParts: ["NECK"] },
  { id: "deep-neck-hold", equipment: "YOGA", goal: "NECK_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["NECK"] },
  { id: "upper-trap-stretch", equipment: "YOGA", goal: "NECK_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["NECK", "SHOULDERS"] },
  { id: "levator-stretch", equipment: "YOGA", goal: "NECK_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["NECK", "UPPER_BACK"] },
  { id: "calf-stretch", equipment: "YOGA", goal: "CALF_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["CALVES"] },
  { id: "soleus-stretch", equipment: "YOGA", goal: "CALF_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["CALVES"] },
  { id: "wrist-ext-stretch", equipment: "YOGA", goal: "WRIST_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["FOREARMS"] },
  { id: "wrist-flex-stretch", equipment: "YOGA", goal: "WRIST_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["FOREARMS"] },
  { id: "chair", equipment: "YOGA", goal: "LEG_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["QUADS", "GLUTES", "CORE", "UPPER_BACK"] },
  { id: "warrior-2", equipment: "YOGA", goal: "LEG_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["QUADS", "GLUTES", "ADDUCTORS", "SHOULDERS"] },
  { id: "high-lunge", equipment: "YOGA", goal: "LEG_STRENGTH", type: "STRENGTH", difficulty: "HARD", bodyParts: ["QUADS", "GLUTES", "HIP_FLEXORS", "CORE"] },
  { id: "garland", equipment: "YOGA", goal: "ANKLE_MOBILITY", type: "MOBILITY", difficulty: "HARD", bodyParts: ["ANKLES", "ADDUCTORS", "GLUTES", "LOWER_BACK"] },
  { id: "plank", equipment: "YOGA", goal: "PUSH_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["CORE", "SHOULDERS", "CHEST", "GLUTES"] },
  { id: "side-plank", equipment: "YOGA", goal: "CORE_STABILITY", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["CORE", "SHOULDERS", "GLUTES"] },
  { id: "chaturanga", equipment: "YOGA", goal: "PUSH_STRENGTH", type: "STRENGTH", difficulty: "HARD", bodyParts: ["CHEST", "SHOULDERS", "ARMS", "CORE"] },
  { id: "dolphin", equipment: "YOGA", goal: "PUSH_STRENGTH", type: "STRENGTH", difficulty: "HARD", bodyParts: ["SHOULDERS", "UPPER_BACK", "CORE", "HAMSTRINGS"] },
  { id: "tree", equipment: "YOGA", goal: "BALANCE", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["GLUTES", "CALVES", "CORE", "ANKLES"] },
  { id: "warrior-3", equipment: "YOGA", goal: "BALANCE", type: "STRENGTH", difficulty: "HARD", bodyParts: ["GLUTES", "HAMSTRINGS", "CORE", "UPPER_BACK"] },
  { id: "side-leg-raise", equipment: "YOGA", goal: "GLUTE_STRENGTH", type: "STRENGTH", difficulty: "EASY", bodyParts: ["GLUTES", "CORE"] },
  { id: "wide-fold", equipment: "YOGA", goal: "HIP_MOBILITY", type: "MOBILITY", difficulty: "MODERATE", bodyParts: ["ADDUCTORS", "HAMSTRINGS", "LOWER_BACK"] },
  { id: "calf-raise", equipment: "YOGA", goal: "CALF_STRENGTH", type: "STRENGTH", difficulty: "EASY", bodyParts: ["CALVES", "ANKLES"] },
  { id: "sun-salutation", equipment: "YOGA", goal: "CARDIO", type: "FLOW", difficulty: "MODERATE", bodyParts: ["FULL_BODY", "SHOULDERS", "HAMSTRINGS", "CORE"] },
  { id: "bridge-march", equipment: "YOGA", goal: "GLUTE_STRENGTH", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["GLUTES", "HAMSTRINGS", "CORE"] },
  { id: "legs-up-wall", equipment: "YOGA", goal: "LOWER_BACK_RELIEF", type: "MOBILITY", difficulty: "EASY", bodyParts: ["LOWER_BACK", "HAMSTRINGS"] },
  { id: "figure-4", equipment: "YOGA", goal: "HIP_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["GLUTES", "LOWER_BACK"] },
  { id: "happy-baby", equipment: "YOGA", goal: "HIP_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["ADDUCTORS", "GLUTES", "LOWER_BACK"] },
  { id: "wall-angels", equipment: "YOGA", goal: "POSTURE_AWARENESS", type: "MOBILITY", difficulty: "EASY", bodyParts: ["UPPER_BACK", "SHOULDERS", "CHEST"] },
  { id: "ankle-circles", equipment: "YOGA", goal: "ANKLE_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["ANKLES", "CALVES"] },
  { id: "wall-pushup", equipment: "YOGA", goal: "PUSH_STRENGTH", type: "STRENGTH", difficulty: "EASY", bodyParts: ["CHEST", "SHOULDERS", "ARMS", "CORE"] },
  { id: "gentle-flow", equipment: "YOGA", goal: "CARDIO", type: "FLOW", difficulty: "EASY", bodyParts: ["FULL_BODY", "SPINE", "SHOULDERS"] },
  { id: "db-chest-opener", equipment: "DUMBBELL", goal: "CHEST_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["CHEST", "SHOULDERS"] },
  { id: "knee-to-chest", equipment: "YOGA", goal: "LOWER_BACK_RELIEF", type: "MOBILITY", difficulty: "EASY", bodyParts: ["LOWER_BACK", "SPINE", "GLUTES"] },
  { id: "sphinx", equipment: "YOGA", goal: "LOWER_BACK_RELIEF", type: "MOBILITY", difficulty: "EASY", bodyParts: ["LOWER_BACK", "SPINE", "CHEST"] },
  { id: "prone-press-up", equipment: "YOGA", goal: "LOWER_BACK_RELIEF", type: "MOBILITY", difficulty: "EASY", bodyParts: ["LOWER_BACK", "SPINE"] },
  { id: "windshield-wipers", equipment: "YOGA", goal: "LOWER_BACK_RELIEF", type: "MOBILITY", difficulty: "EASY", bodyParts: ["LOWER_BACK", "SPINE", "HIP_FLEXORS"] },
  { id: "open-book", equipment: "YOGA", goal: "POSTURE_AWARENESS", type: "MOBILITY", difficulty: "EASY", bodyParts: ["SPINE", "UPPER_BACK", "CHEST"] },
  { id: "seated-spinal-twist", equipment: "YOGA", goal: "LOWER_BACK_RELIEF", type: "MOBILITY", difficulty: "EASY", bodyParts: ["SPINE", "LOWER_BACK", "UPPER_BACK"] },
  { id: "doorway-chest", equipment: "YOGA", goal: "CHEST_MOBILITY", type: "MOBILITY", difficulty: "EASY", bodyParts: ["CHEST", "SHOULDERS", "UPPER_BACK"] },
  { id: "reclined-hamstring", equipment: "YOGA", goal: "HAMSTRING_LENGTH", type: "MOBILITY", difficulty: "EASY", bodyParts: ["HAMSTRINGS", "LOWER_BACK"] },
  { id: "dead-bug", equipment: "YOGA", goal: "CORE_STABILITY", type: "STRENGTH", difficulty: "EASY", bodyParts: ["CORE", "LOWER_BACK", "HIP_FLEXORS"] },
  { id: "mcgill-curl-up", equipment: "YOGA", goal: "CORE_STABILITY", type: "STRENGTH", difficulty: "EASY", bodyParts: ["CORE", "LOWER_BACK", "SPINE"] },
  { id: "clamshells", equipment: "YOGA", goal: "GLUTE_STRENGTH", type: "STRENGTH", difficulty: "EASY", bodyParts: ["GLUTES", "LOWER_BACK"] },
  { id: "scapular-squeezes", equipment: "YOGA", goal: "POSTURE_AWARENESS", type: "STRENGTH", difficulty: "EASY", bodyParts: ["UPPER_BACK", "SHOULDERS", "SPINE"] },
  { id: "alt-superman", equipment: "YOGA", goal: "LOWER_BACK_RELIEF", type: "STRENGTH", difficulty: "EASY", bodyParts: ["LOWER_BACK", "UPPER_BACK", "GLUTES", "SPINE"] },
  { id: "db-chest-row", equipment: "DUMBBELL", goal: "UPPER_BACK_STRENGTH", type: "STRENGTH", difficulty: "EASY", bodyParts: ["UPPER_BACK", "SHOULDERS", "SPINE"] },
  { id: "db-seated-reverse-fly", equipment: "DUMBBELL", goal: "UPPER_BACK_STRENGTH", type: "STRENGTH", difficulty: "EASY", bodyParts: ["UPPER_BACK", "SHOULDERS", "SPINE"] },
  { id: "db-prone-w", equipment: "DUMBBELL", goal: "UPPER_BACK_STRENGTH", type: "STRENGTH", difficulty: "EASY", bodyParts: ["UPPER_BACK", "SHOULDERS", "SPINE"] },
  { id: "db-ext-rotation", equipment: "DUMBBELL", goal: "POSTURE_AWARENESS", type: "STRENGTH", difficulty: "EASY", bodyParts: ["SHOULDERS", "UPPER_BACK"] },
  { id: "db-suitcase-carry", equipment: "DUMBBELL", goal: "CORE_STABILITY", type: "STRENGTH", difficulty: "EASY", bodyParts: ["CORE", "LOWER_BACK", "SPINE", "SHOULDERS"] },
  { id: "db-halo", equipment: "DUMBBELL", goal: "POSTURE_AWARENESS", type: "MOBILITY", difficulty: "EASY", bodyParts: ["SHOULDERS", "UPPER_BACK", "SPINE", "CORE"] },
  { id: "db-good-morning", equipment: "DUMBBELL", goal: "LOWER_BACK_RELIEF", type: "STRENGTH", difficulty: "MODERATE", bodyParts: ["LOWER_BACK", "HAMSTRINGS", "GLUTES", "SPINE"] },
];

const generated = (
  days: number[],
  variant = 0,
  pinned: PinnedSlot[] = [],
  avoid: string[] = [],
  counts?: number[],
  dayTypes?: RoutineDayType[],
) => generateRoutine({ days, counts, dayTypes, exercises: EXERCISES, variant, pinned, avoid });

/** The same, but the gentle week: easy exercises only, moderate fallback. */
const gentleGenerated = (
  days: number[],
  variant = 0,
  counts?: number[],
  dayTypes?: RoutineDayType[],
) =>
  generateRoutine({
    days,
    counts,
    dayTypes,
    exercises: EXERCISES,
    variant,
    difficulty: "EASY",
  });

const typeOf = (id: string) =>
  EXERCISES.find((e) => e.id === id)!.type;

const difficultyOf = (id: string) =>
  EXERCISES.find((e) => e.id === id)!.difficulty;

const WEEK_SHAPES = [
  [1, 3, 5],
  [1, 2, 3, 4],
  [0, 1, 2, 3, 4],
  [0, 1, 2, 3, 4, 5],
];

/** All STANDARD days — the plain-workweek shape for count-based checks. */
const standardTypes = (days: number[]) => days.map(() => "STANDARD" as RoutineDayType);

check("every day carries exactly its requested count, never more than five", () => {
  const shapes: Array<[number[], number[]]> = [
    [[1, 3, 5], [3, 3, 3]],
    [[0, 1, 2, 3, 4], [1, 2, 3, 4, 5]],
    [[0, 1, 2, 3, 4, 6], [5, 4, 3, 2, 1, 4]],
  ];
  for (const [days, counts] of shapes) {
    // All-STANDARD days, so the counts mean exactly what they say; a FLOW
    // day deliberately collapses to one slot.
    const slots = generated(days, 0, [], [], counts, standardTypes(days));
    days.forEach((day, index) => {
      const count = slots.filter((s) => s.dayOfWeek === day).length;
      assert.ok(count <= 5, `day ${day} got ${count} slots`);
      assert.equal(
        count,
        counts[index],
        `day ${day} got ${count} slots, expected ${counts[index]}`,
      );
    });
  }
});

check("a mixed week sums to its requested total", () => {
  const days = [2, 5];
  const counts = [1, 4];
  const slots = generated(days, 0, [], [], counts, ["STANDARD", "STANDARD"]);
  assert.equal(slots.length, 5);
  assert.equal(slots.filter((s) => s.dayOfWeek === 2).length, 1);
  assert.equal(slots.filter((s) => s.dayOfWeek === 5).length, 4);
});

check("a standard day's slots follow the strength-mobility mix", () => {
  // The table by count: 1:[S] 2:[S,M] 3:[S,S,M] 4:[S,S,M,M] 5:[S,S,S,M,M].
  const shapes: Array<[number[], number[]]> = [
    [[0, 1, 2, 3, 4], [1, 2, 3, 4, 5]],
    [[0, 1, 2, 3, 4, 6], [5, 1, 2, 4, 3, 2]],
  ];
  const expectedMix: Record<number, [number, number]> = {
    1: [1, 0],
    2: [1, 1],
    3: [2, 1],
    4: [2, 2],
    5: [3, 2],
  };
  for (const [days, counts] of shapes) {
    for (let variant = 0; variant < 20; variant++) {
      const slots = generated(days, variant, [], [], counts, standardTypes(days));
      days.forEach((day, index) => {
        const types = slots
          .filter((s) => s.dayOfWeek === day)
          .map((s) => typeOf(s.exerciseId));
        const strength = types.filter((t) => t === "STRENGTH").length;
        const mobility = types.filter((t) => t === "MOBILITY").length;
        const [wantStrength, wantMobility] = expectedMix[counts[index]];
        assert.equal(
          strength,
          wantStrength,
          `week ${days} counts ${counts} v${variant} day ${day} has ${strength} strength slots, want ${wantStrength}`,
        );
        assert.equal(
          mobility,
          wantMobility,
          `week ${days} counts ${counts} v${variant} day ${day} has ${mobility} mobility slots, want ${wantMobility}`,
        );
      });
    }
  }
});

check("a standard day never becomes all stretches", () => {
  // The bug this composition model exists to fix: a day drawn from body-part
  // tags alone could land three passive stretches and call itself a workout.
  for (const days of WEEK_SHAPES) {
    for (let variant = 0; variant < 40; variant++) {
      const slots = generated(days, variant, [], [], undefined, standardTypes(days));
      for (const day of days) {
        const types = slots
          .filter((s) => s.dayOfWeek === day)
          .map((s) => typeOf(s.exerciseId));
        if (types.length === 0) continue;
        assert.ok(
          types.includes("STRENGTH"),
          `week ${days} v${variant} day ${day} is all mobility: ${types.join(", ")}`,
        );
      }
    }
  }
});

check("a recovery day is all mobility", () => {
  const dayTypes: RoutineDayType[] = ["RECOVERY", "STANDARD", "RECOVERY"];
  for (let variant = 0; variant < 40; variant++) {
    const slots = generated([1, 3, 5], variant, [], [], undefined, dayTypes);
    for (const day of [1, 5]) {
      const types = slots
        .filter((s) => s.dayOfWeek === day)
        .map((s) => typeOf(s.exerciseId));
      assert.ok(
        types.length > 0 && types.every((t) => t === "MOBILITY"),
        `week v${variant} recovery day ${day} drew ${types.join(", ")}`,
      );
    }
  }
});

check("a flow day is exactly one flow exercise", () => {
  const dayTypes: RoutineDayType[] = ["STANDARD", "FLOW", "STANDARD"];
  for (let variant = 0; variant < 40; variant++) {
    const slots = generated([1, 3, 5], variant, [], [], [3, 3, 3], dayTypes);
    const flowSlots = slots.filter((s) => s.dayOfWeek === 3);
    assert.equal(flowSlots.length, 1, "a flow day must be a single slot");
    assert.equal(
      typeOf(flowSlots[0].exerciseId),
      "FLOW",
      "the flow day's slot must be the FLOW exercise",
    );
  }
});

check("the auto pattern marks first recovery and last flow", () => {
  for (const days of WEEK_SHAPES) {
    const types = autoDayTypes(days);
    assert.equal(
      types[0],
      "RECOVERY",
      `week ${days}: the first training day should be the recovery day`,
    );
    assert.equal(
      types[types.length - 1],
      "FLOW",
      `week ${days}: the last training day should be the flow day`,
    );
    const middles = types.slice(1, -1);
    const expectedFlows = middles.filter((t) => t === "FLOW").length;
    assert.equal(
      expectedFlows,
      days.length >= 6 ? 1 : 0,
      `week ${days}: ${expectedFlows} flow days in the middle, expected ${days.length >= 6 ? 1 : 0}`,
    );
    for (const type of middles) {
      assert.ok(
        type === "STANDARD" || type === "FLOW",
        `week ${days}: the days between can only be standard or flow`,
      );
    }
  }
  assert.deepEqual(autoDayTypes([2]), ["STANDARD"], "one day is just a standard day");
});

// The regression test for the bug this generator was rewritten to fix: the
// old per-slot template demanded "mobility + dumbbell" at one fixed position,
// a pairing only Dumbbell Pullover satisfies, so that slot never moved no
// matter how the routine was reseeded. Run against all-STANDARD weeks — a
// FLOW day's single slot is the one place a fixed exercise is by design.
check("no slot is welded to a single exercise", () => {
  for (const days of WEEK_SHAPES) {
    const seen = new Map<string, Set<string>>();
    for (let variant = 0; variant < 200; variant++) {
      const slots = generated(days, variant, [], [], undefined, standardTypes(days));
      for (const slot of slots) {
        const key = `${slot.dayOfWeek}:${slot.position}`;
        seen.set(key, (seen.get(key) ?? new Set()).add(slot.exerciseId));
      }
    }
    for (const [key, ids] of seen) {
      assert.ok(
        ids.size >= 3,
        `week ${days} slot ${key} only ever produced ${ids.size} exercise(s): ${[...ids].join(", ")}`,
      );
    }
  }
});

check("regenerating replaces most of the week", () => {
  for (const days of WEEK_SHAPES) {
    const dayTypes = standardTypes(days);
    const before = generated(days, 0, [], [], undefined, dayTypes);
    const avoid = before.map((s) => s.exerciseId);
    const churn: number[] = [];
    for (let variant = 1; variant < 200; variant++) {
      const after = generated(days, variant, [], avoid, undefined, dayTypes);
      const changed = after.filter((slot) => {
        const previous = before.find(
          (s) => s.dayOfWeek === slot.dayOfWeek && s.position === slot.position,
        );
        return previous?.exerciseId !== slot.exerciseId;
      }).length;
      churn.push(changed / after.length);
    }
    const worst = Math.min(...churn);
    const mean = churn.reduce((sum, n) => sum + n, 0) / churn.length;
    // The average is the property that matters — a regeneration should feel
    // like a new week, not a nudge. The floor only guards against a variant
    // that quietly hands most of the old week back.
    assert.ok(
      mean >= 0.9,
      `week ${days}: regeneration changed ${Math.round(mean * 100)}% of slots on average`,
    );
    assert.ok(
      worst >= 0.6,
      `week ${days}: the laziest regeneration changed only ${Math.round(worst * 100)}% of slots`,
    );
  }
});

check("an equipment-only week never draws from the other side", () => {
  const equipmentOf = (id: string) =>
    EXERCISES.find((e) => e.id === id)!.equipment;
  for (const preference of ["YOGA", "DUMBBELL"] as const) {
    for (const days of WEEK_SHAPES) {
      for (let variant = 0; variant < 20; variant++) {
        const slots = generateRoutine({
          days,
          exercises: EXERCISES,
          variant,
          equipment: preference,
        });
        assert.ok(slots.length > 0, `${preference} ${days} v${variant} built nothing`);
        for (const slot of slots) {
          assert.equal(
            equipmentOf(slot.exerciseId),
            preference,
            `${preference} week ${days} v${variant} drew ${slot.exerciseId}`,
          );
        }
      }
    }
  }
});

check("a mix week draws both equipment across variants", () => {
  const equipmentOf = (id: string) =>
    EXERCISES.find((e) => e.id === id)!.equipment;
  for (const days of WEEK_SHAPES) {
    for (let variant = 0; variant < 50; variant++) {
      const slots = generateRoutine({ days, exercises: EXERCISES, variant });
      const kinds = new Set(slots.map((s) => equipmentOf(s.exerciseId)));
      assert.ok(
        kinds.size === 2,
        `week ${days} v${variant} drew only ${[...kinds].join(", ")}`,
      );
    }
  }
});

// ------------------------------------------------------- the muscle figures

check("the figures can reach every body part an exercise names", () => {
  // FULL_BODY is the one deliberate omission: it isn't a place on the body,
  // so it gets no region and those exercises live in the unfiltered list.
  const expected = BODY_PARTS.filter((part) => part !== "FULL_BODY");
  for (const part of expected) {
    assert.ok(
      MAPPED_PARTS.includes(part),
      `${part} has no region on either figure, so its exercises can't be clicked to`,
    );
  }
  for (const part of MAPPED_PARTS) {
    assert.ok(
      (BODY_PARTS as readonly string[]).includes(part),
      `the figures draw "${part}", which is not a BodyPart code`,
    );
  }
});

check("a muscle lives on one figure, except the deltoids", () => {
  const front = new Set(FRONT_REGIONS.map((r) => r.part));
  const back = new Set(BACK_REGIONS.map((r) => r.part));
  const both = [...front].filter((part) => back.has(part));
  assert.deepEqual(
    both,
    ["SHOULDERS"],
    "front and back should only share SHOULDERS — the catalog has one code for both deltoid heads",
  );
});

check("every muscle region is a closed path in the view box", () => {
  for (const region of [...FRONT_REGIONS, ...BACK_REGIONS]) {
    assert.ok(region.d.startsWith("M"), `${region.part} does not start with a move`);
    assert.ok(region.d.endsWith("Z"), `${region.part} is not a closed path`);
    const numbers = region.d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    assert.ok(
      numbers.every((n) => n >= -10 && n <= 470),
      `${region.part} has a coordinate outside the 200x460 view box`,
    );
  }
});

/**
 * The tight box a set of region paths occupies, quadratic bulges included.
 *
 * Deliberately a second, independent reading of the `d` strings. The anchors
 * are placed by hand, so a check that re-derived them the way the drawing
 * does would only be asking whether arithmetic is deterministic.
 */
function regionBounds(regions: MuscleRegion[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const see = (x: number, y: number) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  };
  // Where a quadratic turns back on itself, when it does so mid-segment.
  const bend = (p0: number, p1: number, p2: number) => {
    const den = p0 - 2 * p1 + p2;
    if (den === 0) return null;
    const t = (p0 - p1) / den;
    if (t <= 0 || t >= 1) return null;
    return (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t ** 2 * p2;
  };

  for (const region of regions) {
    const tokens = region.d.match(/[MHVLQZ]|-?\d*\.?\d+/g) ?? [];
    let i = 0;
    let x = 0;
    let y = 0;
    let command = "";
    while (i < tokens.length) {
      if (/[A-Za-z]/.test(tokens[i])) command = tokens[i++];
      if (command === "Z") break;
      if (command === "M") {
        x = Number(tokens[i++]);
        y = Number(tokens[i++]);
        see(x, y);
        command = "L";
      } else if (command === "L") {
        x = Number(tokens[i++]);
        y = Number(tokens[i++]);
        see(x, y);
      } else if (command === "H") {
        x = Number(tokens[i++]);
        see(x, y);
      } else if (command === "V") {
        y = Number(tokens[i++]);
        see(x, y);
      } else if (command === "Q") {
        const cx = Number(tokens[i++]);
        const cy = Number(tokens[i++]);
        const nx = Number(tokens[i++]);
        const ny = Number(tokens[i++]);
        see(nx, ny);
        const bx = bend(x, cx, nx);
        if (bx !== null) see(bx, y);
        const by = bend(y, cy, ny);
        if (by !== null) see(x, by);
        x = nx;
        y = ny;
      } else i++;
    }
  }
  return { minX, minY, maxX, maxY };
}

const FIGURES = [
  ["front", FRONT_REGIONS, FRONT_ANCHORS],
  ["back", BACK_REGIONS, BACK_ANCHORS],
] as const;

check("every muscle a figure draws has somewhere to hang its name", () => {
  for (const [side, regions, anchors] of FIGURES) {
    const drawn = new Set(regions.map((region) => region.part));
    for (const part of drawn) {
      assert.ok(
        anchors[part] !== undefined,
        `${side}: ${part} can be lit but has no anchor, so the plate would fill it and never name it`,
      );
    }
    for (const part of Object.keys(anchors)) {
      assert.ok(
        drawn.has(part),
        `${side}: there is an anchor for "${part}", which the ${side} figure does not draw`,
      );
    }
  }
});

check("a leader line starts on the muscle it names", () => {
  for (const [side, regions, anchors] of FIGURES) {
    for (const [part, anchor] of Object.entries(anchors)) {
      const box = regionBounds(regions.filter((region) => region.part === part));
      assert.ok(
        anchor.x >= box.minX &&
          anchor.x <= box.maxX &&
          anchor.y >= box.minY &&
          anchor.y <= box.maxY,
        `${side}: the ${part} anchor (${anchor.x}, ${anchor.y}) is outside the muscle's box ` +
          `(x ${box.minX}-${box.maxX}, y ${box.minY}-${box.maxY})`,
      );
    }
  }
});

check("a leader line never crosses the figure's midline", () => {
  // The front's names sit in the left margin and the back's in the right, so
  // the pair reads outward-symmetric. An anchor on the wrong side of centre
  // would send its line straight across the body to reach its own label.
  for (const [part, anchor] of Object.entries(FRONT_ANCHORS)) {
    assert.ok(
      anchor.x <= 100,
      `front: the ${part} anchor is right of centre, but its label is on the left`,
    );
  }
  for (const [part, anchor] of Object.entries(BACK_ANCHORS)) {
    assert.ok(
      anchor.x >= 100,
      `back: the ${part} anchor is left of centre, but its label is on the right`,
    );
  }
});

check("the mirror cannot move an anchor off its muscle", () => {
  // The back figure renders inside translate(200,0) scale(-1,1) and the
  // anchors do not, which is only safe while every muscle's box is symmetric
  // about x=100 — mirrored or not, it covers the same span. This is the
  // check that speaks up if that ever stops being true.
  for (const [side, regions] of FIGURES) {
    const parts = new Set(regions.map((region) => region.part));
    for (const part of parts) {
      const box = regionBounds(regions.filter((region) => region.part === part));
      assert.equal(
        box.minX + box.maxX,
        200,
        `${side}: ${part} spans x ${box.minX}-${box.maxX}, which is not symmetric about x=100`,
      );
    }
  }
});

check("no muscle name is too long for the plate's margin", () => {
  // 150 user units of margin at font-size 26 is about twelve characters.
  for (const part of MAPPED_PARTS) {
    const label = bodyPartLabel(part);
    assert.ok(label.length <= 12, `"${label}" will overrun the plate's label margin`);
  }
});

check("successive regenerations reach the whole catalog", () => {
  let avoid: string[] = [];
  const touched = new Set<string>();
  for (let variant = 0; variant < 50; variant++) {
    const slots = generated([1, 3, 5], variant, [], avoid);
    avoid = slots.map((s) => s.exerciseId);
    for (const id of avoid) touched.add(id);
  }
  assert.ok(
    touched.size >= 28,
    `50 regenerations of a 3-day week reached only ${touched.size} of ${EXERCISES.length} exercises`,
  );
});

check("no exercise repeats across a 5-day week", () => {
  const slots = generated([0, 1, 2, 3, 4]);
  const ids = slots.map((s) => s.exerciseId);
  assert.equal(new Set(ids).size, ids.length, `duplicates in week: ${ids.join(", ")}`);
});

check("equipment lands near half yoga across any week length", () => {
  const byId = new Map(EXERCISES.map((e) => [e.id, e]));
  // The design target is 50/50, not the catalog's own mix — the catalog is
  // yoga-heavy and the composition is mobility-heavy, so the balance pass
  // pushes dumbbells into the strength slots to hold the line. Supply
  // clamps (one dumbbell mobility exercise) are what the tolerance is for.
  for (const days of WEEK_SHAPES) {
    for (let variant = 0; variant < 40; variant++) {
      const slots = generated(days, variant);
      const yoga = slots.filter((s) => byId.get(s.exerciseId)!.equipment === "YOGA").length;
      const share = yoga / slots.length;
      assert.ok(
        Math.abs(share - 0.5) <= 0.18,
        "week " + days + " variant " + variant + ": yoga share " + share,
      );
    }
  }
});

check("regeneration shuffles but a different variant keeps its own order", () => {
  const a = generated([1, 3, 5], 0);
  const b = generated([1, 3, 5], 0);
  const c = generated([1, 3, 5], 1);
  assert.deepEqual(a, b, "same variant must reproduce itself");
  assert.notDeepEqual(a, c, "a different variant must reshuffle");
});

check("pinned slots survive regeneration untouched", () => {
  const pinned = [{ dayOfWeek: 1, position: 0, exerciseId: "db-rdl" }];
  const slots = generated([1, 3, 5], 1, pinned);
  const kept = slots.find((s) => s.dayOfWeek === 1 && s.position === 0);
  assert.equal(kept!.exerciseId, "db-rdl");
  const others = slots.filter((s) => s.dayOfWeek === 1 && s.position !== 0);
  assert.ok(
    others.every((s) => s.exerciseId !== "db-rdl"),
    "a pinned exercise leaked into another slot of the same day",
  );
});

check("the week summary reports equipment and goal coverage", () => {
  const summary = summarizeWeek(generated([1, 3, 5]), EXERCISES);
  assert.equal(summary.days, 3);
  // Auto day types: 3 recovery + 2+1 standard + 1 flow = 7 slots.
  assert.equal(summary.yoga + summary.dumbbell, 7);
  assert.ok(summary.balanced, "a 3-day week should cover a decent spread of goals");
});

check("regeneration variants keep producing different weeks", () => {
  const weeks = new Set<string>();
  for (let variant = 0; variant < 12; variant++) {
    const slots = generated([1, 3, 5], variant);
    weeks.add(JSON.stringify(slots));
  }
  assert.ok(
    weeks.size >= 11,
    `12 variants should be almost all distinct, got ${weeks.size}`,
  );
});

check("a handful of variants draws across most of the catalog", () => {
  const used = new Set<string>();
  for (let variant = 0; variant < 6; variant++) {
    for (const slot of generated([0, 1, 2, 3, 4], variant)) {
      used.add(slot.exerciseId);
    }
  }
  assert.ok(
    used.size >= 24,
    `6 regenerations of a 5-day week should touch a good slice of the catalog, got ${used.size}`,
  );
});

check("a gentle week never places a hard exercise", () => {
  for (const days of WEEK_SHAPES) {
    for (let variant = 0; variant < 12; variant++) {
      const slots = gentleGenerated(days, variant);
      for (const slot of slots) {
        assert.notEqual(
          difficultyOf(slot.exerciseId),
          "HARD",
          `gentle week ${days} variant ${variant} placed ${slot.exerciseId}`,
        );
      }
    }
  }
});

check("a gentle week stays easy while the easy pool is deep enough", () => {
  // Up to five days at the default count, every type's easy pool covers the
  // week's demand outright — so every slot should be an easy exercise.
  for (const days of WEEK_SHAPES.slice(0, 3)) {
    for (let variant = 0; variant < 12; variant++) {
      const slots = gentleGenerated(days, variant);
      assert.ok(slots.length > 0, `week ${days} generated nothing`);
      for (const slot of slots) {
        assert.equal(
          difficultyOf(slot.exerciseId),
          "EASY",
          `gentle week ${days} variant ${variant} placed ${slot.exerciseId}`,
        );
      }
    }
  }
});

check("the moderate fallback fills a gentle week when the easy pool runs out", () => {
  // Six days earns a second flow day (autoDayTypes: last and second-to-last),
  // and the catalog has exactly one easy flow. The second flow day must still
  // be filled — by the moderate Sun Salutation, not by a hole and not by
  // hard exercise.
  const days = [0, 1, 2, 3, 4, 5];
  const slots = gentleGenerated(days);
  const flowDays = [days[days.length - 2], days[days.length - 1]];
  const flowSlots = slots.filter((slot) => flowDays.includes(slot.dayOfWeek));
  assert.equal(flowSlots.length, 2, "both flow days should carry a slot");
  for (const slot of flowSlots) {
    assert.equal(typeOf(slot.exerciseId), "FLOW");
    assert.notEqual(difficultyOf(slot.exerciseId), "HARD");
  }
  const difficulties = flowSlots
    .map((slot) => difficultyOf(slot.exerciseId))
    .sort();
  assert.deepEqual(
    difficulties,
    ["EASY", "MODERATE"],
    "one flow stays easy, the other falls back to moderate",
  );
});

// ------------------------------------------------- focused (body-part) weeks

const exerciseOf = (id: string) => EXERCISES.find((e) => e.id === id)!;

/** Focus sets spanning deep pools, thin ones, and pools missing a type. */
const FOCUS_SETS: string[][] = [
  ["GLUTES"],
  ["CHEST"],
  ["CORE", "GLUTES"],
  ["CHEST", "GLUTES", "NECK"],
  ["UPPER_BACK", "SHOULDERS"],
  ["FOREARMS"],
  ["ARMS"],
  ["NECK", "FOREARMS"],
  ["QUADS", "HAMSTRINGS", "CALVES"],
  [...FOCUS_BODY_PARTS],
];

const focusedWeek = (
  focus: string[],
  days: number[],
  options: Partial<Parameters<typeof generateRoutine>[0]> = {},
) => generateRoutine({ days, exercises: EXERCISES, focus, ...options });

/** Every combination the focus checks sweep, so each assertion sees them all. */
function* focusedSweep() {
  for (const focus of FOCUS_SETS) {
    for (const days of WEEK_SHAPES) {
      for (const equipment of [null, "YOGA", "DUMBBELL"] as const) {
        for (const difficulty of ["EASY", "CHALLENGING"] as const) {
          for (let variant = 0; variant < 4; variant++) {
            const pool = reachablePool(EXERCISES, equipment, focus);
            const slots = focusedWeek(focus, days, {
              equipment,
              difficulty,
              variant,
            });
            const label = `focus ${focus} · ${days} · ${equipment ?? "MIX"} · ${difficulty} · v${variant}`;
            yield { focus, days, equipment, difficulty, variant, pool, slots, label };
          }
        }
      }
    }
  }
}

check("focus hits ignore FULL_BODY and anything not named", () => {
  const sun = exerciseOf("sun-salutation");
  assert.deepEqual(focusHits(sun, ["FULL_BODY"]), []);
  assert.deepEqual(focusHits(sun, ["CORE", "CHEST"]), ["CORE"]);
  assert.deepEqual(focusHits(sun, []), []);
  assert.ok(
    !(FOCUS_BODY_PARTS as readonly string[]).includes("FULL_BODY"),
    "FULL_BODY is not a place on the body, so it isn't offered as a focus",
  );
});

check("a focused week only places exercises that work a named part", () => {
  for (const { focus, slots, label } of focusedSweep()) {
    for (const slot of slots) {
      assert.ok(
        focusHits(exerciseOf(slot.exerciseId), focus).length > 0,
        `${label} placed ${slot.exerciseId}, which works none of ${focus}`,
      );
    }
  }
});

check("a focused week never carries the same exercise twice in one day", () => {
  for (const { slots, label } of focusedSweep()) {
    const seen = new Set<string>();
    for (const slot of slots) {
      const key = `${slot.dayOfWeek}:${slot.exerciseId}`;
      assert.ok(!seen.has(key), `${label} repeats ${slot.exerciseId} on day ${slot.dayOfWeek}`);
      seen.add(key);
    }
  }
});

check("a focused week uses every novel exercise before repeating one", () => {
  for (const { pool, slots, difficulty, label } of focusedSweep()) {
    const distinct = new Set(slots.map((s) => s.exerciseId)).size;
    if (difficulty === "EASY") {
      // A gentle week repeats a soft move before reaching a fresh hard one,
      // so it is the soft pool it must exhaust first.
      const soft = pool.filter((e) => e.difficulty !== "HARD").length;
      assert.ok(
        distinct >= Math.min(soft, slots.length),
        `${label}: ${distinct} distinct across ${slots.length} slots from a soft pool of ${soft}`,
      );
      continue;
    }
    assert.equal(
      distinct,
      Math.min(pool.length, slots.length),
      `${label}: ${distinct} distinct across ${slots.length} slots from a pool of ${pool.length}`,
    );
  }
});

check("a focused week fills every slot a distinct exercise can fill", () => {
  for (const { focus, days, pool, slots, label } of focusedSweep()) {
    if (pool.length === 0) {
      assert.equal(slots.length, 0, `${label} built from an empty pool`);
      continue;
    }
    // Auto day types: flow days are one slot, every other day three — each
    // capped by how many distinct exercises the focus can reach at all.
    const types = autoDayTypes(days);
    const expected = types.reduce(
      (sum, type) => sum + Math.min(type === "FLOW" ? 1 : 3, pool.length),
      0,
    );
    assert.equal(slots.length, expected, `${label} (focus ${focus}) left holes`);
  }
});

check("a gentle focused week never places a hard exercise while a softer one fits", () => {
  for (const { pool, slots, difficulty, label } of focusedSweep()) {
    if (difficulty !== "EASY") continue;
    const softLeft = pool.filter((e) => e.difficulty !== "HARD").length;
    if (softLeft < 3) continue; // a pool this thin may need its hard moves
    for (const slot of slots) {
      assert.notEqual(
        difficultyOf(slot.exerciseId),
        "HARD",
        `${label} placed hard ${slot.exerciseId}`,
      );
    }
  }
});

check("a focused equipment-only week stays on its side", () => {
  for (const { equipment, slots, label } of focusedSweep()) {
    if (equipment === null) continue;
    for (const slot of slots) {
      assert.equal(exerciseOf(slot.exerciseId).equipment, equipment, label);
    }
  }
});

check("moves that work more of the focus are preferred", () => {
  // Day types and the 50/50 equipment pass decide what *kind* of move each
  // slot gets, so the fair baseline is a pick at random from the same kind:
  // the pool's mean overlap for that slot's type and equipment. Over many
  // variants the week should sit clearly above it — the ranking is pulling
  // toward the multi-part moves wherever it has a choice.
  for (const focus of [
    ["GLUTES", "HAMSTRINGS"],
    ["CORE", "LOWER_BACK"],
    ["UPPER_BACK", "SHOULDERS"],
  ]) {
    const pool = reachablePool(EXERCISES, null, focus);
    const kindOf = (e: PoolExercise) => `${e.type}/${e.equipment}`;
    const kindMean = new Map<string, number>();
    for (const kind of new Set(pool.map(kindOf))) {
      const same = pool.filter((e) => kindOf(e) === kind);
      kindMean.set(
        kind,
        same.reduce((sum, e) => sum + focusHits(e, focus).length, 0) / same.length,
      );
    }
    let actual = 0;
    let baseline = 0;
    let count = 0;
    for (let variant = 0; variant < 40; variant++) {
      for (const slot of focusedWeek(focus, [1, 3, 5], { variant })) {
        const exercise = exerciseOf(slot.exerciseId);
        actual += focusHits(exercise, focus).length;
        baseline += kindMean.get(kindOf(exercise))!;
        count++;
      }
    }
    assert.ok(
      actual / count > baseline / count + 0.05,
      `focus ${focus}: week overlap ${(actual / count).toFixed(2)} vs same-kind random ${(baseline / count).toFixed(2)}`,
    );
  }
});

check("every named part gets covered when the week has room", () => {
  // Glutes alone have ~20 exercises, chest ~10, neck 4: a week that ranked
  // on overlap alone could spend itself on glutes. The coverage bonus keeps
  // each named part in the week.
  for (const focus of [
    ["CHEST", "GLUTES", "NECK"],
    ["FOREARMS", "CORE"],
    ["ANKLES", "SHOULDERS", "HAMSTRINGS"],
  ]) {
    for (let variant = 0; variant < 20; variant++) {
      const slots = focusedWeek(focus, [1, 3, 5], { variant });
      const covered = new Set(
        slots.flatMap((s) => focusHits(exerciseOf(s.exerciseId), focus)),
      );
      assert.deepEqual(
        [...covered].sort(),
        [...focus].sort(),
        `focus ${focus} v${variant} left a part out`,
      );
    }
  }
});

check("a focus with no flow or no stretch borrows the nearest kind of work", () => {
  // Arms: strength only. A recovery day (all mobility) and a flow day still
  // carry exercises — strength ones — rather than standing empty.
  const arms = focusedWeek(["ARMS"], [1, 3], {
    dayTypes: ["RECOVERY", "FLOW"],
  });
  assert.equal(arms.filter((s) => s.dayOfWeek === 1).length, 2, "recovery day caps at the 2 arm moves");
  assert.equal(arms.filter((s) => s.dayOfWeek === 3).length, 1, "the flow day is one slot");
  assert.ok(arms.every((s) => typeOf(s.exerciseId) === "STRENGTH"));

  // Forearms: stretches only. A standard day of three becomes two stretches.
  const forearms = focusedWeek(["FOREARMS"], [2], { counts: [3], dayTypes: ["STANDARD"] });
  assert.equal(forearms.length, 2);
  assert.ok(forearms.every((s) => typeOf(s.exerciseId) === "MOBILITY"));
});

check("a focus the chosen equipment can't reach builds nothing", () => {
  assert.equal(reachablePool(EXERCISES, "DUMBBELL", ["NECK"]).length, 0);
  assert.deepEqual(focusedWeek(["NECK"], [1, 3, 5], { equipment: "DUMBBELL" }), []);
});

check("regenerating a focused week walks its pool", () => {
  const focus = ["CHEST", "UPPER_BACK"];
  const days = [1, 3, 5];
  const before = focusedWeek(focus, days);
  const avoid = before.map((s) => s.exerciseId);
  const weeks = new Set<string>();
  let changed = 0;
  let total = 0;
  for (let variant = 1; variant < 30; variant++) {
    const after = focusedWeek(focus, days, { variant, avoid });
    weeks.add(JSON.stringify(after));
    for (const slot of after) {
      total++;
      if (!before.some((s) => s.dayOfWeek === slot.dayOfWeek && s.position === slot.position && s.exerciseId === slot.exerciseId)) {
        changed++;
      }
    }
  }
  assert.ok(weeks.size >= 25, `29 focused variants gave only ${weeks.size} distinct weeks`);
  assert.ok(changed / total >= 0.75, `focused regeneration changed only ${Math.round((changed / total) * 100)}% of slots`);
});

check("pinned slots survive a focused regeneration, even off-focus", () => {
  // A manual swap is a deliberate override: it may sit outside the focus.
  const pinned = [{ dayOfWeek: 1, position: 0, exerciseId: "wrist-flex-stretch" }];
  const slots = generateRoutine({
    days: [1, 3, 5],
    exercises: EXERCISES,
    focus: ["GLUTES"],
    variant: 3,
    pinned,
  });
  const kept = slots.find((s) => s.dayOfWeek === 1 && s.position === 0);
  assert.equal(kept?.exerciseId, "wrist-flex-stretch");
  for (const slot of slots) {
    if (slot.dayOfWeek === 1 && slot.position === 0) continue;
    assert.ok(focusHits(exerciseOf(slot.exerciseId), ["GLUTES"]).length > 0);
  }
});

check("no week, focused or not, repeats an exercise within a day", () => {
  // The unfocused dumbbell week is the old corner case: two dumbbell
  // stretches for a five-slot recovery day used to mean repeats.
  for (const equipment of [null, "YOGA", "DUMBBELL"] as const) {
    for (let variant = 0; variant < 10; variant++) {
      const slots = generateRoutine({
        days: [0, 1, 2, 3, 4, 5, 6],
        counts: [5, 5, 5, 5, 5, 5, 5],
        dayTypes: ["RECOVERY", "STANDARD", "STANDARD", "RECOVERY", "STANDARD", "STANDARD", "RECOVERY"],
        exercises: EXERCISES,
        equipment,
        variant,
      });
      for (const day of [0, 1, 2, 3, 4, 5, 6]) {
        const ids = slots.filter((s) => s.dayOfWeek === day).map((s) => s.exerciseId);
        assert.equal(new Set(ids).size, ids.length, `${equipment ?? "MIX"} v${variant} day ${day}: ${ids}`);
        assert.equal(ids.length, 5, `${equipment ?? "MIX"} v${variant} day ${day} ran short`);
      }
    }
  }
});

console.log("\nhabit timeline — the when makes it start-here");

const anchored = (id: string, minutes: number) => ({
  id,
  timeAnchorMinutes: minutes,
});
const unanchored = (id: string) => ({ id, timeAnchorMinutes: null });

check("an empty list has nothing to start", () => {
  assert.equal(startHereHabit([], 480), null);
});

check("the moment's habit is the one whose time has most recently arrived", () => {
  const habits = [
    anchored("fajr", 280),
    anchored("quran", 420),
    anchored("walk", 600),
  ];
  assert.equal(startHereHabit(habits, 430)?.id, "quran");
  // Exactly at the anchor, it is now — not the next one.
  assert.equal(startHereHabit(habits, 420)?.id, "quran");
  // Late by minutes: the most recently due one, not the first of the day.
  assert.equal(startHereHabit(habits, 500)?.id, "quran");
  // Late by hours: still the most recently due one — the catch-up nudge.
  assert.equal(startHereHabit(habits, 1180)?.id, "walk");
});

check("a future anchor is start-here only inside the lookahead", () => {
  const habits = [anchored("quran", 420), unanchored("pushups")];
  // 07:00 is 20 minutes away: start here.
  assert.equal(startHereHabit(habits, 400)?.id, "quran");
  // 07:00 is 3 hours away: the unanchored habit is the thing to do now.
  assert.equal(
    startHereHabit(habits, 400 - START_HERE_LOOKAHEAD_MINUTES - 30)?.id,
    "pushups",
  );
});

check("unanchored habits only win when no anchor is due or near", () => {
  const habits = [anchored("quran", 420), unanchored("pushups")];
  // Past the anchor, it stays the answer even though pushups is also there.
  assert.equal(startHereHabit(habits, 900)?.id, "quran");
  // And with no anchors at all, the unanchored habit is the answer.
  assert.equal(startHereHabit([unanchored("pushups")], 480)?.id, "pushups");
});

check("ordering of the input list never decides the answer", () => {
  const habits = [
    anchored("walk", 600),
    unanchored("pushups"),
    anchored("quran", 420),
  ];
  assert.equal(startHereHabit(habits, 430)?.id, "quran");
  assert.equal(
    startHereHabit(habits.reverse(), 430)?.id,
    "quran",
    "the anchored subset is sorted internally",
  );
});

console.log("\nprayer windows");

// A Karachi summer day's timings, minutes since local midnight. The Isha end
// is the NEXT day's fajr minus 30, which is why the window math takes it as
// an argument rather than reading it from the same day's timings.
const PRAYER_DAY = {
  fajr: 4 * 60 + 40,
  sunrise: 6 * 60 + 15,
  dhuhr: 12 * 60 + 25,
  asr: 16 * 60 + 10,
  maghrib: 19 * 60 + 5,
  isha: 20 * 60 + 20,
};

const PRAYER_HHMM = {
  Fajr: "04:40",
  Sunrise: "06:15",
  Dhuhr: "12:25",
  Asr: "16:10",
  Maghrib: "19:05",
  Isha: "20:20",
};

check("the five windows follow the spec exactly", () => {
  const windows = prayerWindows(PRAYER_DAY, PRAYER_DAY.fajr);
  assert.deepEqual(
    windows.map((w) => [w.prayer, w.startMin, w.endMin]),
    [
      ["FAJR", 4 * 60 + 40, 6 * 60 + 15],
      ["ZUHR", 12 * 60 + 25, 16 * 60 + 10 - 30],
      ["ASR", 16 * 60 + 10, 19 * 60 + 5 - 30],
      ["MAGHRIB", 19 * 60 + 5, 20 * 60 + 20 - 30],
      ["ISHA", 20 * 60 + 20, 1440 + 4 * 60 + 40 - 30],
    ],
  );
});

check("isha is the only window that crosses midnight", () => {
  const windows = prayerWindows(PRAYER_DAY, PRAYER_DAY.fajr);
  assert.ok(
    windows.filter((w) => w.endMin > 1440).every((w) => w.prayer === "ISHA"),
    "only isha may end after midnight",
  );
  assert.ok(
    windows
      .filter((w) => w.prayer !== "ISHA")
      .every((w) => w.endMin <= 1440),
    "every other window stays inside the day",
  );
});

check("every window ends 30 minutes before the next prayer's start", () => {
  const windows = prayerWindows(PRAYER_DAY, PRAYER_DAY.fajr);
  const expectedEnd: Record<string, number> = {
    FAJR: PRAYER_DAY.sunrise,
    ZUHR: PRAYER_DAY.asr - 30,
    ASR: PRAYER_DAY.maghrib - 30,
    MAGHRIB: PRAYER_DAY.isha - 30,
    ISHA: 1440 + PRAYER_DAY.fajr - 30,
  };
  for (const window of windows) {
    assert.equal(window.endMin, expectedEnd[window.prayer]);
  }
});

check("malformed API payloads are rejected, valid ones parsed", () => {
  assert.equal(parseTimings(null), null);
  assert.equal(parseTimings({}), null);
  assert.equal(
    parseTimings({ timings: { Fajr: "04:40", Sunrise: "06:15" } }),
    null,
    "a partial payload must not half-parse",
  );
  const valid = parseTimings({ timings: PRAYER_HHMM });
  assert.deepEqual(valid, PRAYER_DAY);
});

check("non-canonical clock strings are rejected", () => {
  assert.equal(
    parseTimings({ timings: { ...PRAYER_HHMM, Fajr: "4:4" } }),
    null,
  );
  assert.equal(
    parseTimings({ timings: { ...PRAYER_HHMM, Fajr: "25:00" } }),
    null,
  );
});

// ---------------------------------------------------------------- day quests

const questBlock = (
  overrides: Partial<CalendarBlock> & { startMinute: number; endMinute: number },
): CalendarBlock => ({
  id: overrides.id ?? `block-${overrides.startMinute}`,
  title: overrides.title ?? "",
  notes: null,
  dateISO: "2026-09-21",
  startMinute: overrides.startMinute,
  endMinute: overrides.endMinute,
  kind: overrides.kind ?? "WORK",
  completedAt: overrides.completedAt ?? null,
  cueForId: overrides.cueForId ?? null,
  hasCue: overrides.hasCue ?? false,
  beatMinutes: overrides.beatMinutes ?? null,
  beats: overrides.beats ?? [],
  tasks: overrides.tasks ?? [],
});

const questHabit = (
  overrides: Partial<TodayItem> & { id: string; timeAnchorMinutes: number | null },
): TodayItem => ({
  type: "HABIT",
  title: `habit ${overrides.id}`,
  notes: null,
  priority: "P3",
  estimatedSeconds: null,
  defaultMode: "BASIC",
  plannedIntervals: null,
  dueDate: null,
  completedAt: null,
  project: null,
  steps: [],
  occurrenceStatus: null,
  loggedSeconds: 0,
  done: false,
  daysUntilDue: null,
  recurrenceDays: null,
  cue: null,
  missedYesterday: false,
  requiresFeedback: false,
  feedbackNote: null,
  feedbackPrompt: null,
  bar: { unit: "MINUTES", minimalTask: "Do the warmup" },
  progress: 0,
  ...overrides,
});

const questAvailable = (
  overrides: Partial<AvailablePool> = {},
): AvailablePool => ({
  overdue: [],
  dueToday: [],
  undated: [],
  unanchored: [],
  completedCount: 0,
  ...overrides,
});

const questTodo = (id: string, daysUntilDue: number | null): TodayItem => ({
  id,
  type: "TODO",
  title: `todo ${id}`,
  notes: null,
  priority: "P2",
  estimatedSeconds: null,
  defaultMode: "BASIC",
  plannedIntervals: null,
  dueDate: null,
  completedAt: null,
  project: null,
  steps: [],
  occurrenceStatus: null,
  loggedSeconds: 0,
  done: false,
  daysUntilDue: daysUntilDue,
  recurrenceDays: null,
  timeAnchorMinutes: null,
  cue: null,
  missedYesterday: false,
  requiresFeedback: false,
  feedbackNote: null,
  feedbackPrompt: null,
  bar: null,
  progress: 0,
});

check("the active work quest outranks everything else in its window", () => {
  const quests = buildQuestTimeline({
    blocks: [
      questBlock({ startMinute: 9 * 60, endMinute: 10 * 60, tasks: [] }),
      questBlock({ startMinute: 9 * 60 + 15, endMinute: 9 * 60 + 45, kind: "RECOVERY" }),
      questBlock({ startMinute: 9 * 60 + 30, endMinute: 9 * 60 + 50, kind: "BUFFER" }),
    ],
    habits: [questHabit({ id: "walk", timeAnchorMinutes: 9 * 60 + 20 })],
    nowMinute: 9 * 60 + 30,
  });

  const hero = pickHeroQuest(quests, questAvailable(), 9 * 60 + 30);
  assert.equal(hero.kind, "ACTIVE_QUEST");
  if (hero.kind === "ACTIVE_QUEST") {
    assert.equal(hero.quest.kind, "WORK");
    // Overlapping actives are counted, not hidden: the recovery block and
    // the arrived habit are both live behind the hero quest.
    assert.equal(hero.moreActive, 2);
  }
});

check("recovery is the hero when only rest is in its window", () => {
  const quests = buildQuestTimeline({
    blocks: [questBlock({ startMinute: 13 * 60, endMinute: 13 * 60 + 30, kind: "RECOVERY" })],
    habits: [questHabit({ id: "walk", timeAnchorMinutes: 9 * 60 })],
    nowMinute: 13 * 60 + 10,
  });

  const hero = pickHeroQuest(quests, questAvailable(), 13 * 60 + 10);
  assert.equal(hero.kind, "REST_ACTIVE");
  if (hero.kind === "REST_ACTIVE") {
    assert.equal(hero.quest.kind, "RECOVERY");
  }
});

check("the arrived habit is the hero when no block is active", () => {
  const quests = buildQuestTimeline({
    blocks: [questBlock({ startMinute: 15 * 60, endMinute: 15 * 60 + 45 })],
    habits: [questHabit({ id: "walk", timeAnchorMinutes: 9 * 60 })],
    nowMinute: 10 * 60,
  });

  const hero = pickHeroQuest(quests, questAvailable(), 10 * 60);
  assert.equal(hero.kind, "ACTIVE_QUEST");
  if (hero.kind === "ACTIVE_QUEST") {
    assert.equal(hero.quest.kind, "HABIT");
    assert.equal(hero.quest.habit?.id, "walk");
  }
});

check("buffer-only time is free roam that names the next quest", () => {
  const quests = buildQuestTimeline({
    blocks: [
      questBlock({ startMinute: 13 * 60, endMinute: 14 * 60, kind: "BUFFER" }),
      questBlock({ startMinute: 15 * 60, endMinute: 15 * 60 + 45 }),
    ],
    habits: [],
    nowMinute: 13 * 60 + 30,
  });

  const hero = pickHeroQuest(quests, questAvailable(), 13 * 60 + 30);
  assert.equal(hero.kind, "FREE_ROAM");
  if (hero.kind === "FREE_ROAM") {
    assert.equal(hero.untilMinute, 14 * 60);
    assert.equal(hero.next?.startMinute, 15 * 60);
  }
});

check("a quest unlocking soon outranks the backlog; one hours away yields", () => {
  const soon = buildQuestTimeline({
    blocks: [questBlock({ startMinute: 10 * 60 + 30, endMinute: 11 * 60 + 15 })],
    habits: [],
    nowMinute: 10 * 60,
  });
  const soonHero = pickHeroQuest(
    soon,
    questAvailable({ dueToday: [questTodo("sam", 0)] }),
    10 * 60,
  );
  assert.equal(soonHero.kind, "NEXT_QUEST");

  const far = buildQuestTimeline({
    blocks: [questBlock({ startMinute: 18 * 60, endMinute: 18 * 60 + 45 })],
    habits: [],
    nowMinute: 10 * 60,
  });
  const farHero = pickHeroQuest(
    far,
    questAvailable({ dueToday: [questTodo("sam", 0)] }),
    10 * 60,
  );
  assert.equal(farHero.kind, "AVAILABLE");
  if (farHero.kind === "AVAILABLE") {
    assert.equal(farHero.item.title, "todo sam");
  }
});

check("the fallback pool is overdue, then due today, then anytime, then unanchored", () => {
  const quests = buildQuestTimeline({ blocks: [], habits: [], nowMinute: 10 * 60 });
  const hero = pickHeroQuest(
    quests,
    questAvailable({
      overdue: [questTodo("old", -3)],
      dueToday: [questTodo("sam", 0)],
      undated: [questTodo("someday", null)],
      unanchored: [questHabit({ id: "journal", timeAnchorMinutes: null })],
    }),
    10 * 60,
  );
  assert.equal(hero.kind, "AVAILABLE");
  if (hero.kind === "AVAILABLE") {
    assert.equal(hero.item.title, "todo old");
  }
});

check("block states read the half-open window: touching blocks are not active", () => {
  const quests = buildQuestTimeline({
    blocks: [
      questBlock({ id: "past", startMinute: 8 * 60, endMinute: 9 * 60 }),
      questBlock({ id: "touch", startMinute: 9 * 60, endMinute: 10 * 60 }),
      questBlock({ id: "done", startMinute: 10 * 60, endMinute: 10 * 60 + 30, completedAt: new Date() }),
    ],
    habits: [],
    nowMinute: 9 * 60,
  });

  const byId = new Map(quests.map((q) => [q.id, q]));
  assert.equal(byId.get("past")?.state, "PAST");
  assert.equal(byId.get("touch")?.state, "ACTIVE");
  assert.equal(byId.get("done")?.state, "COMPLETE");

  // A completed block is never the hero even while its window is open. The
  // timeline is rebuilt at the pick minute — states are baked at build time.
  const later = buildQuestTimeline({
    blocks: [
      questBlock({ id: "past", startMinute: 8 * 60, endMinute: 9 * 60 }),
      questBlock({ id: "touch", startMinute: 9 * 60, endMinute: 10 * 60 }),
      questBlock({ id: "done", startMinute: 10 * 60, endMinute: 10 * 60 + 30, completedAt: new Date() }),
    ],
    habits: [],
    nowMinute: 10 * 60 + 10,
  });
  const hero = pickHeroQuest(later, questAvailable(), 10 * 60 + 10);
  assert.equal(hero.kind, "NOTHING_PLANNED");
});

check("a habit scheduled into a block is spoken for by the block alone", () => {
  const walk = questHabit({ id: "walk", timeAnchorMinutes: 9 * 60 });
  const quests = buildQuestTimeline({
    blocks: [
      questBlock({
        startMinute: 9 * 60,
        endMinute: 9 * 60 + 30,
        tasks: [{ id: "walk", title: "Morning walk", color: "#2f6f6a", estimatedSeconds: null, defaultMode: "BASIC", plannedIntervals: null, completedAt: null, doneAt: null }],
      }),
    ],
    habits: [walk],
    nowMinute: 10 * 60,
  });

  assert.equal(quests.filter((q) => q.kind === "HABIT").length, 0);
  assert.equal(questProgress(quests).total, 1);
});

check("a day of completed quests reads as all done, not as nothing planned", () => {
  const quests = buildQuestTimeline({
    blocks: [questBlock({ startMinute: 8 * 60, endMinute: 8 * 60 + 30, completedAt: new Date() })],
    habits: [],
    nowMinute: 10 * 60,
  });

  const hero = pickHeroQuest(quests, questAvailable({ completedCount: 2 }), 10 * 60);
  assert.equal(hero.kind, "ALL_DONE");
  if (hero.kind === "ALL_DONE") {
    assert.equal(hero.completedCount, 2);
  }
});

console.log("\nthe evening shift");

check("the evening shift wraps past midnight and ends at five", () => {
  assert.equal(isEveningHour(21, 21), true);
  assert.equal(isEveningHour(23, 21), true);
  assert.equal(isEveningHour(2, 21), true);
  assert.equal(isEveningHour(5, 21), false);
  assert.equal(isEveningHour(20, 21), false);
  // The shift turns the night on in the evening and leaves the day alone.
  assert.equal(activePalette("light", { on: true, from: 21 }, 22), "dark");
  assert.equal(activePalette("light", { on: false, from: 21 }, 22), "light");
  assert.equal(activePalette("light", { on: true, from: 21 }, 9), "light");
});

check("interval blocks split into whole-or-short intervals", () => {
  const hour = { startMinute: 600, endMinute: 660 };
  assert.equal(beatCount(hour, 15), 4);
  assert.equal(beatCount(hour, 30), 2);
  // 50 minutes at 15: a short fourth interval, not ten unclaimed minutes.
  const fifty = { startMinute: 600, endMinute: 650 };
  assert.equal(beatCount(fifty, 15), 4);
  assert.deepEqual(beatWindow(fifty, 15, 3), { startMinute: 645, endMinute: 650 });
  assert.deepEqual(beatWindow(hour, 15, 1), { startMinute: 615, endMinute: 630 });
  assert.equal(beatCount(hour, 0), 0);
});

check("the current interval is half-open, like every span", () => {
  const hour = { startMinute: 600, endMinute: 660 };
  assert.equal(beatIndexAt(hour, 15, 600), 0);
  assert.equal(beatIndexAt(hour, 15, 614), 0);
  assert.equal(beatIndexAt(hour, 15, 615), 1);
  assert.equal(beatIndexAt(hour, 15, 659), 3);
  assert.equal(beatIndexAt(hour, 15, 660), null);
  assert.equal(beatIndexAt(hour, 15, 599), null);
});

check("marks past a shortened block's end are hidden, not counted", () => {
  const beats = [{ index: 0 }, { index: 1 }, { index: 3 }, { index: 1 }];
  assert.deepEqual(doneBeatIndices(beats, 4), [0, 1, 3]);
  assert.deepEqual(doneBeatIndices(beats, 2), [0, 1]);
  assert.equal(allBeatsDone(beats, 2), true);
  assert.equal(allBeatsDone(beats, 4), false);
  assert.equal(allBeatsDone([], 0), false);
  assert.equal(isBeatMinutes(15), true);
  assert.equal(isBeatMinutes(30), true);
  assert.equal(isBeatMinutes(20), false);
});

check("intervals read done, current, past or upcoming — never missed", () => {
  const hour = { startMinute: 600, endMinute: 660 };
  assert.deepEqual(
    beatStates({ span: hour, minutes: 15, done: [0], day: "today", nowMinute: 640 }),
    ["done", "past", "current", "upcoming"],
  );
  // After the block: everything open is past. Before it: upcoming.
  assert.deepEqual(
    beatStates({ span: hour, minutes: 15, done: [], day: "today", nowMinute: 700 }),
    ["past", "past", "past", "past"],
  );
  assert.deepEqual(
    beatStates({ span: hour, minutes: 30, done: [], day: "today", nowMinute: 500 }),
    ["upcoming", "upcoming"],
  );
  assert.deepEqual(
    beatStates({ span: hour, minutes: 30, done: [1], day: "past", nowMinute: 0 }),
    ["past", "done"],
  );
  assert.deepEqual(
    beatStates({ span: hour, minutes: 30, done: [], day: "today", nowMinute: null }),
    ["upcoming", "upcoming"],
  );
  assert.equal(dayRelation("2026-10-11", "2026-10-12"), "past");
  assert.equal(dayRelation("2026-10-12", "2026-10-12"), "today");
  assert.equal(dayRelation("2026-10-13", "2026-10-12"), "future");
});

check("subscriptions roll forward from their anchor", () => {
  const d = (iso: string) => parseLocalDate(iso)!;
  const iso = (date: Date) => toISODate(date);
  const today = d("2026-10-13");

  // An anchor today or ahead is the next renewal as-is.
  assert.equal(iso(nextRenewal(d("2026-10-13"), "MONTHLY", today)), "2026-10-13");
  assert.equal(iso(nextRenewal(d("2027-01-05"), "YEARLY", today)), "2027-01-05");

  // A past anchor rolls by its cycle to the first renewal on or after today.
  assert.equal(iso(nextRenewal(d("2026-08-20"), "MONTHLY", today)), "2026-10-20");
  assert.equal(iso(nextRenewal(d("2026-09-13"), "MONTHLY", today)), "2026-10-13");
  assert.equal(iso(nextRenewal(d("2024-03-01"), "YEARLY", today)), "2027-03-01");
  assert.equal(iso(nextRenewal(d("2025-11-02"), "YEARLY", today)), "2026-11-02");
  assert.equal(iso(nextRenewal(d("2026-10-01"), "WEEKLY", today)), "2026-10-15");
  assert.equal(iso(nextRenewal(d("2026-10-06"), "WEEKLY", today)), "2026-10-13");

  // Month ends clamp, but always from the anchor: 31 Jan never drifts to 28th.
  assert.equal(iso(nextRenewal(d("2026-01-31"), "MONTHLY", d("2026-02-01"))), "2026-02-28");
  assert.equal(iso(nextRenewal(d("2026-01-31"), "MONTHLY", d("2026-03-01"))), "2026-03-31");
  assert.equal(iso(nextRenewal(d("2026-08-31"), "MONTHLY", today)), "2026-10-31");
  // Leap day renews on 28 Feb in ordinary years, and 29 Feb when it exists.
  assert.equal(iso(nextRenewal(d("2024-02-29"), "YEARLY", d("2026-01-01"))), "2026-02-28");
  assert.equal(iso(nextRenewal(d("2024-02-29"), "YEARLY", d("2027-03-01"))), "2028-02-29");
  // Across a year boundary.
  assert.equal(iso(nextRenewal(d("2026-11-15"), "MONTHLY", d("2027-01-20"))), "2027-02-15");
});

check("renewal reminders open N days out, today included", () => {
  const d = (iso: string) => parseLocalDate(iso)!;
  const today = d("2026-10-13");
  assert.equal(isRenewingSoon(d("2026-10-13"), today, 0), true);
  assert.equal(isRenewingSoon(d("2026-10-14"), today, 0), false);
  assert.equal(isRenewingSoon(d("2026-10-20"), today, 7), true);
  assert.equal(isRenewingSoon(d("2026-10-21"), today, 7), false);
  assert.equal(renewalLabel(d("2026-10-13"), today), "Today");
  assert.equal(renewalLabel(d("2026-10-14"), today), "Tomorrow");
  assert.equal(renewalLabel(d("2026-10-17"), today), "in 4 days");
  assert.equal(monthlyCostCents(120_000, "YEARLY"), 10_000);
  assert.equal(monthlyCostCents(30_000, "WEEKLY"), 130_000);
  assert.equal(monthlyCostCents(110_000, "MONTHLY"), 110_000);
});

check("reminders: a plain one is a task, a day and how far out to warn", () => {
  const plain = { title: "Dentist appointment", date: "2026-12-18" };
  assert.equal(reminderSchema.safeParse(plain).success, true);
  assert.equal(reminderSchema.safeParse({ ...plain, title: " " }).success, false);
  assert.equal(reminderSchema.safeParse({ ...plain, date: "" }).success, false);
  assert.deepEqual(
    Object.keys(reminderSchema.parse({ ...plain, amount: "1100", cycle: "MONTHLY" })).sort(),
    ["date", "remindDaysBefore", "title"],
  );
  // The default lead time is 1 day; a given value is kept.
  assert.equal(reminderSchema.parse(plain).remindDaysBefore, 1);
  assert.equal(
    reminderSchema.parse({ ...plain, remindDaysBefore: "3" }).remindDaysBefore,
    3,
  );
  assert.equal(
    reminderSchema.safeParse({ ...plain, remindDaysBefore: "200" }).success,
    false,
  );
});

check("subscription form: email optional, but real when given", () => {
  const base = {
    title: "Netflix",
    amount: "1100",
    cycle: "MONTHLY",
    date: "2026-10-20",
    remindDaysBefore: "7",
  };
  assert.equal(subscriptionSchema.safeParse(base).success, true);
  assert.equal(subscriptionSchema.safeParse({ ...base, accountEmail: "" }).success, true);
  assert.equal(
    subscriptionSchema.safeParse({ ...base, accountEmail: "me@work.pk" }).success,
    true,
  );
  assert.equal(
    subscriptionSchema.safeParse({ ...base, accountEmail: "not-an-email" }).success,
    false,
  );
  assert.equal(subscriptionSchema.safeParse({ ...base, title: " " }).success, false);
  assert.equal(subscriptionSchema.safeParse({ ...base, date: "" }).success, false);
  assert.equal(
    subscriptionSchema.safeParse({ ...base, remindDaysBefore: "200" }).success,
    false,
  );
  // A subscription still opens 7 days out; only a plain reminder is 1.
  const without: Record<string, string> = { ...base };
  delete without.remindDaysBefore;
  assert.equal(subscriptionSchema.parse(without).remindDaysBefore, 7);
});

// ---------------------------------------------------------------- mind

check("a wish needs all four WOOP parts, within their limits", () => {
  const full = { wish: "Finish the draft", outcome: "A free weekend", obstacle: "My phone", plan: "Leave it in the hall" };
  assert.equal(wishSchema.safeParse(full).success, true);
  assert.equal(wishSchema.safeParse({ ...full, obstacle: "   " }).success, false);
  assert.equal(wishSchema.safeParse({ ...full, wish: "x".repeat(121) }).success, false);
  // An empty id is a new wish, not a malformed one.
  assert.equal(wishSchema.safeParse({ ...full, id: "" }).success, true);
});

check("the if-then reads as one sentence", () => {
  assert.equal(
    formatIfThen({ obstacle: "Reaching for my phone.", plan: "Put it in the hall" }),
    "If reaching for my phone, then I will put it in the hall.",
  );
  assert.equal(woopClause("I get tired"), "I get tired");
});

check("a disputation has to argue back through at least one lens", () => {
  const base = {
    adversity: "No replies",
    belief: "They think it's stupid",
    consequences: "Stopped working",
    energization: "Calmer",
  };
  assert.equal(disputationSchema.safeParse(base).success, false);
  assert.equal(disputationSchema.safeParse({ ...base, evidence: "  " }).success, false);
  assert.equal(disputationSchema.safeParse({ ...base, alternatives: "They're busy" }).success, true);
  assert.equal(hasDispute({ evidence: "", alternatives: "", implications: " ", usefulness: "No" }), true);
});

check("belief ratings are 0-10 or not given at all", () => {
  const base = {
    adversity: "a", belief: "b", consequences: "c", energization: "e", usefulness: "no",
  };
  const parse = (extra: Record<string, string>) => disputationSchema.safeParse({ ...base, ...extra });
  assert.equal(parse({ beliefBefore: "", beliefAfter: "" }).success, true);
  assert.equal(parse({ beliefBefore: "8", beliefAfter: "0" }).success, true);
  assert.equal(parse({ beliefBefore: "11" }).success, false);
  assert.equal(parse({ beliefAfter: "-1" }).success, false);
  assert.equal(beliefShift({ beliefBefore: 8, beliefAfter: 3 }), -5);
  assert.equal(beliefShift({ beliefBefore: 8, beliefAfter: null }), null);
});

console.log("\nmind — gratitude and du'a templates");

check("every template has unique step keys and unique field keys per step", () => {
  for (const template of [...GRATITUDE_TEMPLATES, ...DUA_TEMPLATES]) {
    for (const n of [1, 3, 10]) {
      const steps = template.steps(n);
      assert.ok(steps.length > 0, template.id);
      assert.equal(new Set(steps.map((step) => step.key)).size, steps.length, template.id);
      for (const step of steps) {
        assert.equal(new Set(step.fields.map((field) => field.key)).size, step.fields.length, `${template.id}/${step.key}`);
        assert.ok(step.glyph.length >= 1 && step.glyph.length <= 2, `${template.id}/${step.key} glyph`);
      }
    }
  }
});

check("each practice has exactly one counted template, and it clamps n to 1-10", () => {
  for (const list of [GRATITUDE_TEMPLATES, DUA_TEMPLATES]) {
    const counted = list.filter((template) => template.counted);
    assert.equal(counted.length, 1);
    assert.equal(counted[0].steps(5).length, 5);
    assert.equal(counted[0].steps(0).length, 1);
    assert.equal(counted[0].steps(99).length, 10);
  }
  assert.equal(clampCount("abc"), 3);
  assert.equal(clampCount(4.4), 4);
});

check("templates have unique ids and the defaults exist", () => {
  for (const list of [GRATITUDE_TEMPLATES, DUA_TEMPLATES]) {
    assert.equal(new Set(list.map((template) => template.id)).size, list.length);
  }
  assert.equal(findTemplate("gratitude", "good-things")?.counted, true);
  assert.equal(findTemplate("dua", "adab")?.id, "adab");
  assert.equal(findTemplate("dua", "good-things"), null);
  assert.equal(templateOrDefault("dua", "gone").id, "adab");
});

check("placeholders rotate with the day seed but keys never do", () => {
  const template = findTemplate("gratitude", "good-things")!;
  const a = template.steps(3, 0);
  const b = template.steps(3, 1);
  assert.deepEqual(a.map((step) => step.key), b.map((step) => step.key));
  assert.notEqual(a[0].fields[0].placeholder, b[0].fields[0].placeholder);
});

check("a page is checked against its template before it's stored", () => {
  const template = findTemplate("gratitude", "what-went-well")!;
  const answers = { "well-1:what": "Talk went well", "well-2:what": "Gym", "well-3:what": "Slept" };
  const built = buildPracticeItems(template, 3, answers);
  assert.equal(built.ok, true);
  if (built.ok) {
    assert.equal(built.items.length, 6); // the optional whys are kept, blank
    assert.equal(built.items[0].label, "What went well");
    assert.equal(groupItems(built.items).length, 3);
  }
  assert.equal(buildPracticeItems(template, 3, { ...answers, "well-2:what": " " }).ok, false);
  assert.equal(buildPracticeItems(template, 3, { ...answers, "evil:key": "x" }).ok, false);
  assert.equal(buildPracticeItems(template, 3, { ...answers, "well-1:why": "x".repeat(241) }).ok, false);
});

check("a step is complete once its required fields are written", () => {
  const step = findTemplate("dua", "adab")!.steps(1).find((s) => s.key === "istighfar")!;
  assert.equal(stepComplete(step, {}), true); // all optional
  const ask = findTemplate("dua", "adab")!.steps(1).find((s) => s.key === "ask")!;
  assert.equal(stepComplete(ask, {}), false);
  assert.equal(stepComplete(ask, { [fieldId(ask, ask.fields[0])]: "Ease" }), true);
});

check("the practice schemas take JSON answers and bounded counts", () => {
  const ok = practiceEntrySchema.safeParse({
    kind: "dua",
    template: "n-duas",
    count: "2",
    answers: JSON.stringify({ "dua-1:text": "Health", "dua-2:text": "Ease" }),
  });
  assert.equal(ok.success, true);
  if (ok.success) assert.equal(ok.data.items.length, 2);
  assert.equal(practiceEntrySchema.safeParse({ kind: "dua", template: "n-duas", count: "2", answers: "{not json" }).success, false);
  assert.equal(practiceEntrySchema.safeParse({ kind: "dua", template: "letter", count: "1", answers: "{}" }).success, false);
  assert.equal(practiceTemplateSchema.safeParse({ kind: "gratitude", template: "savour", count: "3" }).success, true);
  assert.equal(practiceTemplateSchema.safeParse({ kind: "gratitude", template: "savour", count: "11" }).success, false);
  assert.equal(practiceTemplateSchema.safeParse({ kind: "gratitude", template: "adab", count: "3" }).success, false);
});

check("settings default the Mind practices on and reject unknown templates", () => {
  const base = {
    timezone: "UTC", weekStart: "1", pomodoroMinutes: "25", shortBreakMinutes: "5",
    longBreakMinutes: "15", longBreakEvery: "4",
  };
  const parsed = settingsSchema.parse(base);
  assert.equal(parsed.gratitudeTemplate, "good-things");
  assert.equal(parsed.duaTemplate, "adab");
  assert.equal(settingsSchema.safeParse({ ...base, duaTemplate: "savour" }).success, false);
  assert.equal(settingsSchema.safeParse({ ...base, gratitudeCount: "0" }).success, false);
});

check("a malformed stored page reads as no items, never throws", () => {
  assert.deepEqual(readItems(null), []);
  assert.deepEqual(readItems([{ key: 1 }, "x", { key: "a", text: "b" }]), [{ key: "a", step: "", label: "", text: "b" }]);
});

// ---------------------------------------------------------------- body / fasting

check("every fasting protocol adds up to a day, opening at noon", () => {
  for (const protocol of FAST_PROTOCOLS) {
    const window = windowFor(protocol, 720);
    assert.equal(eatMinutes(window), protocol.eatHours * 60);
    assert.equal(fastMinutes(window) + eatMinutes(window), 1440);
    assert.equal(protocolOf(window), protocol.id);
  }
  assert.equal(windowRatio({ eatStart: 720, eatEnd: 1200 }), "16:8");
  assert.equal(windowRatio({ eatStart: 720, eatEnd: 780 }), "OMAD");
  assert.equal(protocolOf({ eatStart: 600, eatEnd: 1140 }), "custom");
  assert.equal(windowRatio({ eatStart: 600, eatEnd: 1140 }), "15:9");
});

check("an eating window can run past midnight", () => {
  const late = { eatStart: 18 * 60, eatEnd: 2 * 60 };
  assert.equal(eatMinutes(late), 480);
  assert.equal(fastMinutes(late), 960);
  assert.deepEqual(windowFor(FAST_PROTOCOLS.find((p) => p.id === "16-8")!, 20 * 60), { eatStart: 1200, eatEnd: 240 });
  assert.equal(phaseAt(23 * 60, late).phase, "eating");
  assert.equal(phaseAt(60, late).phase, "eating");
  assert.equal(phaseAt(3 * 60, late).phase, "fasting");
  assert.equal(phaseAt(3 * 60, late).minutesLeft, 15 * 60);
});

check("a broken stored window falls back to 16:8 at noon", () => {
  assert.deepEqual(normalizeWindow(600, 600), { eatStart: 720, eatEnd: 1200 });
  assert.deepEqual(normalizeWindow(-1, 1200), { eatStart: 720, eatEnd: 1200 });
  assert.deepEqual(normalizeWindow(600, 1000), { eatStart: 600, eatEnd: 1000 });
});

check("the plan's phase flips exactly at the window's edges", () => {
  const window = { eatStart: 720, eatEnd: 1200 };
  assert.deepEqual(phaseAt(719, window), { phase: "fasting", changesAt: 720, minutesLeft: 1 });
  assert.deepEqual(phaseAt(720, window), { phase: "eating", changesAt: 1200, minutesLeft: 480 });
  assert.deepEqual(phaseAt(1199, window), { phase: "eating", changesAt: 1200, minutesLeft: 1 });
  assert.deepEqual(phaseAt(1200, window), { phase: "fasting", changesAt: 720, minutesLeft: 960 });
});

check("fast progress before, at and past the goal", () => {
  const start = new Date("2026-11-16T15:00:00Z");
  const at = (h: number) => new Date(start.getTime() + h * 3_600_000);
  assert.equal(fastProgress(start, at(8), 960).reached, false);
  assert.equal(fastProgress(start, at(8), 960).ratio, 0.5);
  assert.equal(fastProgress(start, at(16), 960).reached, true);
  assert.equal(fastProgress(start, at(20), 960).ratio, 1.25);
  assert.equal(fastProgress(start, new Date(start.getTime() - 60_000), 960).elapsedMinutes, 0);
  assert.equal(fastProgress(start, at(1), 960).goalAt.toISOString(), "2026-11-17T07:00:00.000Z");
  assert.equal(formatHM(552), "9h 12m");
  assert.equal(formatHM(960), "16h");
  assert.equal(formatHM(45), "45m");
});

check("fast times: order, the future, 72 hours and overlaps", () => {
  const now = new Date("2026-11-17T12:00:00Z");
  const h = (n: number) => new Date(now.getTime() + n * 3_600_000);
  assert.equal(validateFastTimes(h(-16), h(-1), now, []), null);
  assert.match(validateFastTimes(h(-1), h(-2), now, []) ?? "", /after the start/);
  assert.match(validateFastTimes(h(1), null, now, []) ?? "", /future/);
  assert.match(validateFastTimes(h(-2), h(1), now, []) ?? "", /future/);
  assert.equal(validateFastTimes(h(-2), new Date(now.getTime() + 60_000), now, []), null);
  assert.match(validateFastTimes(h(-80), h(-1), now, []) ?? "", /72 hours/);
  const other = { id: "a", startedAt: h(-30), endedAt: h(-20) };
  assert.match(validateFastTimes(h(-25), h(-10), now, [other]) ?? "", /overlaps/);
  assert.equal(validateFastTimes(h(-20), h(-10), now, [other]), null);
  const running = { id: "b", startedAt: h(-5), endedAt: null };
  assert.match(validateFastTimes(h(-8), h(-4), now, [running]) ?? "", /overlaps/);
  assert.equal(validateFastTimes(h(-8), h(-6), now, [running]), null);
});

check("a fast counts toward the local day it ended on", () => {
  const tz = "Asia/Karachi"; // UTC+5
  const now = new Date("2026-11-17T09:00:00Z"); // 14:00 on the 17th in Karachi
  const today = new Date("2026-11-17T00:00:00Z");
  const fasts = [
    // 20:00 on the 15th → 12:00 on the 16th, Karachi.
    { id: "a", startedAt: new Date("2026-11-15T15:00:00Z"), endedAt: new Date("2026-11-16T07:00:00Z"), targetMinutes: 960 },
    // Running since 21:00 on the 16th.
    { id: "b", startedAt: new Date("2026-11-16T16:00:00Z"), endedAt: null, targetMinutes: 960 },
  ];
  const days = dailyTotals(fasts, today, 3, tz, now);
  assert.deepEqual(days.map((d) => d.dateISO), ["2026-11-15", "2026-11-16", "2026-11-17"]);
  assert.equal(days[0].minutes, 0);
  assert.equal(days[0].targetMinutes, null);
  assert.equal(days[1].minutes, 960);
  assert.equal(days[1].reached, true);
  assert.equal(days[2].minutes, 17 * 60);
});

check("local wall-clock times round-trip, across a DST change", () => {
  assert.equal(localToInstant("2026-11-17", 20 * 60 + 30, "Asia/Karachi")?.toISOString(), "2026-11-17T15:30:00.000Z");
  // New York leaves DST on 1 Nov 2026: 09:00 is EDT on the 31st, EST on the 2nd.
  assert.equal(localToInstant("2026-10-31", 540, "America/New_York")?.toISOString(), "2026-10-31T13:00:00.000Z");
  assert.equal(localToInstant("2026-11-02", 540, "America/New_York")?.toISOString(), "2026-11-02T14:00:00.000Z");
  const instant = localInputToInstant("2026-11-17T07:05", "America/New_York")!;
  assert.equal(instantToLocalInput(instant, "America/New_York"), "2026-11-17T07:05");
  assert.equal(localInputToInstant("2026-11-17T24:00", "UTC"), null);
  assert.equal(localInputToInstant("nope", "UTC"), null);
  assert.equal(localToInstant("2026-11-17", 1440, "UTC"), null);
});

check("fasting schemas and Body settings", () => {
  assert.equal(fastPlanSchema.safeParse({ eatStart: "720", eatEnd: "1200" }).success, true);
  assert.equal(fastPlanSchema.safeParse({ eatStart: "720", eatEnd: "720" }).success, false);
  assert.equal(fastPlanSchema.safeParse({ eatStart: "720", eatEnd: "1440" }).success, false);
  assert.equal(fastUpdateSchema.safeParse({ id: "x", startedAt: "2026-11-17T20:00", endedAt: "" }).success, true);
  assert.equal(fastUpdateSchema.safeParse({ id: "x", startedAt: "2026-11-17 20:00" }).success, false);
  const parsed = settingsSchema.parse({
    timezone: "UTC", weekStart: "1", pomodoroMinutes: "25", shortBreakMinutes: "5",
    longBreakMinutes: "15", longBreakEvery: "4",
  });
  assert.equal(parsed.bodyExercisesEnabled, true);
  assert.equal(parsed.bodyMedicinesEnabled, true);
  assert.equal(parsed.fastEatStart, 720);
  assert.equal(parsed.fastEatEnd, 1200);
  assert.deepEqual(
    enabledBodyTabs({ exercises: true, fasting: true, medicines: true }),
    [...BODY_TABS],
  );
  assert.deepEqual(
    enabledBodyTabs({ exercises: false, fasting: true, medicines: false }),
    ["fasting"],
  );
  assert.deepEqual(
    enabledBodyTabs({ exercises: false, fasting: false, medicines: true }),
    ["medicines"],
  );
  assert.deepEqual(
    enabledBodyTabs({ exercises: false, fasting: false, medicines: false }),
    [],
  );
});

check("an Islamic fast belongs to the day whose Maghrib is still ahead", () => {
  // Karachi, UTC+5: Fajr 05:20, Maghrib 17:30 local.
  const day = (iso: string) => ({
    dateISO: iso,
    fajr: new Date(`${iso}T00:20:00Z`),
    maghrib: new Date(`${iso}T12:30:00Z`),
  });
  const days = [day("2026-11-16"), day("2026-11-17"), day("2026-11-18")];
  assert.equal(islamicDayFor(new Date("2026-11-17T00:00:00Z"), days)?.dateISO, "2026-11-17"); // suhoor
  assert.equal(islamicDayFor(new Date("2026-11-17T08:00:00Z"), days)?.dateISO, "2026-11-17"); // midday
  assert.equal(islamicDayFor(new Date("2026-11-17T13:00:00Z"), days)?.dateISO, "2026-11-18"); // after Maghrib
  assert.equal(islamicDayFor(new Date("2026-11-19T00:00:00Z"), days), null);
  assert.equal(islamicMinutes(days[1]), 12 * 60 + 10);
  // Break fast: now before Maghrib, Maghrib once it has passed.
  const maghrib = days[1].maghrib;
  assert.equal(islamicEnd(new Date("2026-11-17T10:00:00Z"), maghrib).toISOString(), "2026-11-17T10:00:00.000Z");
  assert.equal(islamicEnd(new Date("2026-11-17T15:00:00Z"), maghrib).toISOString(), maghrib.toISOString());
  // The strip: eat from Maghrib to Fajr, local minutes.
  assert.deepEqual(islamicStripWindow(days[1].fajr, days[1].maghrib, "Asia/Karachi"), { eatStart: 1050, eatEnd: 320 });
});

check("the fast plan and settings accept a kind", () => {
  assert.equal(fastPlanSchema.parse({ kind: "ISLAMIC", eatStart: "720", eatEnd: "1200" }).kind, "ISLAMIC");
  assert.equal(fastPlanSchema.parse({ eatStart: "720", eatEnd: "1200" }).kind, "INTERMITTENT");
  assert.equal(fastPlanSchema.safeParse({ kind: "RAMADAN", eatStart: "720", eatEnd: "1200" }).success, false);
  const base = {
    timezone: "UTC", weekStart: "1", pomodoroMinutes: "25", shortBreakMinutes: "5",
    longBreakMinutes: "15", longBreakEvery: "4",
  };
  assert.equal(settingsSchema.parse(base).fastKind, "INTERMITTENT");
  assert.equal(settingsSchema.parse({ ...base, fastKind: "ISLAMIC" }).fastKind, "ISLAMIC");
});

// ---------------------------------------------------------------- meditation

check("box n-n-n-n is four phases of n, n held to 4-8, and its level follows n", () => {
  const box = findMeditation("box")!;
  for (let n = 4; n <= 8; n += 1) {
    const pattern = box.pattern!({ n });
    assert.deepEqual(pattern.map((p) => p.seconds), [n, n, n, n]);
    assert.deepEqual(pattern.map((p) => p.cue), ["in", "hold-in", "out", "hold-out"]);
  }
  assert.deepEqual(box.pattern!({ n: 2 }).map((p) => p.seconds), [4, 4, 4, 4]);
  assert.deepEqual(box.pattern!({ n: 12 }).map((p) => p.seconds), [8, 8, 8, 8]);
  assert.equal(box.level({ n: 4 }), "easy");
  assert.equal(box.level({ n: 6 }), "medium");
  assert.equal(box.level({ n: 8 }), "hard");
  assert.equal(findMeditation("triangle")!.level({ n: 7 }), "hard");
});

check("the named patterns breathe the way they say", () => {
  assert.deepEqual(findMeditation("4-7-8")!.pattern!({}).map((p) => p.seconds), [4, 7, 8]);
  const sigh = findMeditation("sigh")!.pattern!({});
  assert.deepEqual(sigh.map((p) => p.cue), ["in", "in", "out"]);
  assert.ok(sigh[0].to < sigh[1].to, "the second sip tops the breath up");
  assert.deepEqual(findMeditation("longer-exhale")!.pattern!({ out: 8 }).map((p) => p.seconds), [4, 8]);
  const bhramari = findMeditation("bhramari")!;
  assert.deepEqual(bhramari.pattern!({}).map((p) => p.seconds), [4, 8]);
  assert.deepEqual(bhramari.pattern!({}).map((p) => p.cue), ["in", "hum"]);
  assert.equal(bhramari.level(bhramari.defaults), "easy");
  assert.deepEqual(normalizeOptions(bhramari, {}), { minutes: 5 });
  assert.equal(plannedSeconds(bhramari, { minutes: 5 }), 300);
  // Every meditation has a level at its defaults, and ids are unique.
  assert.equal(new Set(MEDITATIONS.map((m) => m.id)).size, MEDITATIONS.length);
  for (const m of MEDITATIONS) assert.ok(["easy", "medium", "hard"].includes(m.level(m.defaults)));
  const levels = new Set(MEDITATIONS.map((m) => m.level(m.defaults)));
  assert.ok(levels.has("easy") && levels.has("hard"), "there are easy ones and hard ones");
});

check("breathAt lands on the right phase at the boundaries and across cycles", () => {
  const pattern = findMeditation("box")!.pattern!({ n: 4 });
  assert.equal(breathAt(0, pattern).index, 0);
  assert.equal(breathAt(0, pattern).countdown, 4);
  assert.equal(breathAt(3999, pattern).index, 0);
  assert.equal(breathAt(3999, pattern).countdown, 1);
  assert.equal(breathAt(4000, pattern).index, 1);
  assert.equal(breathAt(12_000, pattern).index, 3);
  const next = breathAt(16_500, pattern);
  assert.equal(next.cycle, 1);
  assert.equal(next.index, 0);
  // The orb is empty at the start of an in-breath, full by the end of it, and stays full through the hold.
  assert.equal(breathAt(0, pattern).level, 0);
  assert.ok(Math.abs(breathAt(3999, pattern).level - 1) < 0.01);
  assert.equal(breathAt(6000, pattern).level, 1);
  assert.ok(Math.abs(breathAt(16_000, pattern).around) < 1e-9);
});

check("sessions round to whole breaths, and dhikr runs to its count", () => {
  const box = findMeditation("box")!;
  assert.equal(sessionLength(1, box.pattern!({ n: 4 })), 64); // 60s -> 3.75 cycles of 16 -> 4
  assert.equal(sessionLength(1, box.pattern!({ n: 8 })), 64); // 60s -> 1.9 cycles of 32 -> 2
  assert.equal(sessionLength(1, findMeditation("4-7-8")!.pattern!({})), 57); // 3 cycles of 19
  assert.equal(plannedSeconds(findMeditation("dhikr")!, { set: "tasbih" }), 0);
  assert.equal(plannedSeconds(findMeditation("body-scan")!, { minutes: 10 }), 600);
  const tasbih = dhikrSteps({ set: "tasbih" });
  assert.equal(dhikrTotal(tasbih), 100);
  assert.deepEqual(dhikrAt(0, tasbih), { step: 0, inStep: 0, done: false });
  assert.deepEqual(dhikrAt(33, tasbih), { step: 1, inStep: 0, done: false });
  assert.deepEqual(dhikrAt(99, tasbih), { step: 2, inStep: 33, done: false });
  assert.equal(dhikrAt(100, tasbih).done, true);
  assert.equal(dhikrSteps({ set: "custom", phrase: "  Ya Latif ", target: 99 })[0].phrase, "Ya Latif");
  assert.equal(promptAt(0, ["a", "b", "c", "d"], 400), 0);
  assert.equal(promptAt(100_000, ["a", "b", "c", "d"], 400), 1);
  assert.equal(promptAt(999_000, ["a", "b", "c", "d"], 400), 3);
});

check("options are normalised, and only exact ones are accepted", () => {
  const box = findMeditation("box")!;
  assert.deepEqual(normalizeOptions(box, {}), { n: 4, minutes: 5 });
  // Any whole number of minutes from 1 to 90, not just the presets.
  assert.deepEqual(normalizeOptions(box, { n: 9, minutes: 7 }), { n: 8, minutes: 7 });
  assert.equal(normalizeOptions(box, { minutes: 91 }).minutes, 90);
  assert.equal(normalizeOptions(box, { minutes: 0 }).minutes, 1);
  assert.equal(normalizeOptions(box, { minutes: Number.NaN }).minutes, 5, "junk falls back to the default");
  assert.equal(optionsValid(box, { n: 4, minutes: 7 }), true);
  assert.equal(optionsValid(box, { n: 4, minutes: 90 }), true);
  assert.equal(optionsValid(box, { n: 4, minutes: 91 }), false, "past 90 is out of range");
  assert.equal(optionsValid(box, { n: 4, minutes: 7.5 }), false, "whole minutes only");
  assert.equal(plannedSeconds(findMeditation("body-scan")!, { minutes: 7 }), 420);
  assert.equal(optionsValid(box, { n: 6, minutes: 10 }), true);
  assert.equal(optionsValid(box, { n: 3, minutes: 10 }), false);
  assert.equal(optionsValid(box, { n: 9 }), false);
  const base = { kind: "box", options: JSON.stringify({ n: 4, minutes: 1 }), completed: "true", startedAt: new Date(Date.now() - 70_000).toISOString() };
  assert.equal(meditationSessionSchema.safeParse({ ...base, seconds: "64" }).success, true);
  assert.equal(meditationSessionSchema.safeParse({ ...base, seconds: "400" }).success, false, "longer than the plan");
  assert.equal(meditationSessionSchema.safeParse({ ...base, seconds: "64", kind: "levitation" }).success, false);
  assert.equal(meditationSessionSchema.safeParse({ ...base, seconds: "64", options: JSON.stringify({ n: 3, minutes: 1 }) }).success, false);
  assert.equal(meditationSessionSchema.safeParse({ ...base, seconds: "64", startedAt: new Date(Date.now() + 3_600_000).toISOString() }).success, false);
  assert.equal(
    meditationSessionSchema.safeParse({ kind: "bhramari", options: JSON.stringify({ minutes: 1 }), seconds: "60", completed: "true", startedAt: base.startedAt }).success,
    true,
  );
  // Dhikr has no planned length, so any honest length is fine.
  assert.equal(
    meditationSessionSchema.safeParse({ kind: "dhikr", options: JSON.stringify({ set: "tasbih" }), seconds: "900", count: "100", completed: "true", startedAt: base.startedAt }).success,
    true,
  );
});

// Days, oldest first, ending today: "x" done, "." missed.
const days = (pattern: string): TendDay[] =>
  [...pattern].map((c, i) => ({ dateISO: `d${i}`, label: `day ${i}`, done: c === "x" }));
const kept = (n: number) => "x".repeat(n);

check("a scene climbs a stage for each day kept and drops one for each day missed", () => {
  assert.equal(TEND_DAYS, 60, "two months kept makes a scene whole");
  assert.equal(tend(days(kept(60))).level, TEND_DAYS, "sixty kept: whole");
  assert.equal(tend(days(kept(75))).level, TEND_DAYS, "and no further");
  assert.equal(tend(days(kept(30))).level, 30, "past the old fourteen, the climb goes on");
  assert.equal(tend(days("xxxxx..xxx")).level, 6, "five up, two down, three up");
  assert.equal(tend(days("...............")).level, 0);
  assert.equal(tend(days("..............x")).level, 1, "today counts the moment it's done");
  // Today still open isn't held against you.
  const open = tend(days(`${kept(60)}.`));
  assert.equal(open.level, 60);
  assert.equal(open.today, false);
  assert.equal(open.ifDone, 60, "doing today keeps it whole");
  assert.equal(open.ifSkipped, 59, "skipping today costs the newest stage");
});

check("every missed day is made up by a day kept", () => {
  const whole = kept(70);
  assert.equal(tend(days(`${whole}.x`)).level, 60, "one miss, one day back: whole again");
  assert.equal(tend(days(`${whole}...`)).level, 58, "two misses; today still open");
  assert.equal(tend(days(`${whole}..xx`)).level, 60, "two misses, two days back");
  // Alternating holds steady rather than sliding away.
  assert.equal(tend(days(`xxxxxxxx${".x".repeat(10)}`)).level, 8);
  // A long break empties it, and it never goes below the base.
  assert.equal(tend(days(`${whole}${".".repeat(30)}x`)).level, 31, "thirty misses take thirty stages");
  assert.equal(tend(days(`${whole}${".".repeat(70)}x`)).level, 1);
  assert.equal(tendStep(0, false), 0);
  assert.equal(tendStep(TEND_DAYS, true), TEND_DAYS);
});

check("each day kept is progress, each miss costs exactly one", () => {
  for (let mask = 0; mask < 1 << 16; mask += 97) {
    const past = Array.from({ length: 16 }, (_, i) => ((mask >> i) & 1 ? "x" : ".")).join("");
    const t = tend(days(`${past}.`));
    assert.equal(t.ifDone, Math.min(TEND_DAYS, t.level + 1), "doing today adds one, or keeps it whole");
    assert.equal(t.ifSkipped, Math.max(0, t.level - 1), "skipping costs one, down to the base");
  }
});

check("history runs from the first day kept, and the strip is the last two weeks", () => {
  const label = (date: Date) => date.toISOString().slice(5, 10);
  const run = historySince("2026-11-19", ["2026-10-01", "2026-11-18", "2026-12-01"], label);
  assert.equal(run[0].dateISO, "2026-10-01");
  assert.equal(run.at(-1)?.dateISO, "2026-11-19");
  assert.equal(run.length, 50);
  assert.equal(run.filter((day) => day.done).length, 2, "a day after today doesn't count");
  assert.equal(run[0].label, "", "only the days shown are labelled");
  assert.equal(run.at(-15)?.label, "11-05");
  assert.equal(historySince("2026-11-19", [], label).length, STRIP_DAYS + 1);
  // A long-kept practice: forty days in a row, then today open.
  const forty = Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2026, 9, 10 + i)).toISOString().slice(0, 10));
  assert.equal(tend(historySince("2026-11-19", forty, label)).level, 40, "every one of them counts");
  const t = tend(days("xx"));
  assert.equal(t.level, 2);
  assert.equal(t.window.length, STRIP_DAYS);
});

check("every scene has sixty named stages, and says what today brings", () => {
  for (const tab of SCENE_KEYS) {
    const scene = SCENES[tab];
    assert.equal(scene.stages.length, TEND_DAYS, `${tab} has sixty stages`);
    assert.equal(new Set(scene.stages.map((s) => s.id)).size, TEND_DAYS, `${tab} stage ids are unique`);
  }
  const garden = SCENES.meditate;
  assert.deepEqual(stageIdsAt(garden, 2), ["flowers", "pond"]);
  assert.deepEqual(stageIdsAt(garden, 0), []);
  assert.equal(sceneCaption(garden, tend(days("..............x"))).line, "Today brought wildflowers in the grass.");
  assert.equal(sceneCaption(garden, tend(days("..............."))).line, "Sit today to bring wildflowers in the grass.");
  assert.equal(sceneCaption(garden, tend(days(kept(61)))).title, "The garden is whole.");
  assert.equal(sceneCaption(garden, tend(days(kept(14)))).title, "Stage 14 of 60", "fourteen is no longer whole");
  assert.equal(sceneCaption(garden, tend(days("xxxxx..xx"))).title, "Stage 5 of 60");
  assert.equal(sceneCaption(garden, tend(days(`${kept(60)}.`))).line, "Sit today to keep the full moon on the water.");
  assert.equal(sceneCaption(garden, tend(days(kept(61)))).line, "Today kept the full moon on the water.");
  // Each practice is its own place.
  assert.equal(SCENES.reading.noun, "library");
  assert.equal(SCENES.gratitude.noun, "village");
  assert.equal(SCENES.disputations.noun, "river");
  assert.equal(sceneCaption(SCENES.reading, tend(days(kept(61)))).title, "The library is complete.");
  assert.equal(sceneCaption(SCENES.disputations, tend(days("x"))).line, "Today brought the tangle of branches, cleared.");
  assert.ok(MIND_TABS.includes("meditate"));
});

check("every stage of every scene is drawn, and only once it's due", () => {
  // The same map the scene card uses, without the card's client-only parts.
  const art: Record<SceneKey, ComponentType<SceneProps>> = {
    prayer: TownScene,
    meditate: GardenScene,
    gratitude: VillageScene,
    dua: CourtyardScene,
    recitation: OasisScene,
    braindump: BalloonScene,
    journal: StudyScene,
    reading: LibraryScene,
    wishes: SummitScene,
    disputations: RiverScene,
    mantra: LighthouseScene,
    exercises: GroveScene,
    fasting: OrchardScene,
    development: StationScene,
    frog: PondScene,
  };
  for (const tab of SCENE_KEYS) {
    const scene = SCENES[tab];
    const whole = renderToStaticMarkup(createElement(art[tab], { level: TEND_DAYS }));
    const missing = scene.stages.filter((stage) => !whole.includes(`data-stage="${stage.id}"`)).map((stage) => stage.id);
    assert.deepEqual(missing, [], `${tab}: every stage is drawn at sixty`);
    const bare = renderToStaticMarkup(createElement(art[tab], { level: 0 }));
    const early = scene.stages.filter((stage) => bare.includes(`data-stage="${stage.id}"`)).map((stage) => stage.id);
    assert.deepEqual(early, [], `${tab}: nothing shows before its day`);
    assert.ok(!/NaN|undefined/.test(whole), `${tab}: no NaN or undefined in the drawing`);
  }
});

console.log("\nreading — the shelf and the notebook");

check("where you are is the furthest reading, or where you started", () => {
  const book = { unit: "PAGE" as const, totalPages: 300, startPage: 40 };
  assert.equal(positionOf(book, []), 40);
  assert.equal(positionOf(book, [{ fromPage: 40, toPage: 90 }, { fromPage: 10, toPage: 20 }]), 90, "an old reading can't move you back");
  assert.equal(positionOf({ ...book, startPage: 0 }, [{ fromPage: 0, toPage: 12 }]), 12);
});

check("progress needs a length, and never passes the end", () => {
  assert.equal(progressOf({ unit: "PAGE", totalPages: null, startPage: 0 }, 50), null);
  assert.equal(progressOf({ unit: "PAGE", totalPages: 200, startPage: 0 }, 50), 0.25);
  assert.equal(progressOf({ unit: "PAGE", totalPages: 200, startPage: 0 }, 260), 1);
  assert.equal(progressOf({ unit: "PERCENT", totalPages: null, startPage: 0 }, 40), 0.4);
});

check("ranges and positions read naturally in pages and percent", () => {
  assert.equal(rangeLabel("PAGE", 34, 58), "pp. 34–58");
  assert.equal(rangeLabel("PAGE", 34, 34), "p. 34");
  assert.equal(rangeLabel("PERCENT", 12, 20), "12–20%");
  assert.equal(positionLabel({ unit: "PAGE", totalPages: 499, startPage: 0 }, 142), "p. 142 of 499");
  assert.equal(positionLabel({ unit: "PAGE", totalPages: null, startPage: 0 }, 142), "p. 142");
  assert.equal(positionLabel({ unit: "PAGE", totalPages: 499, startPage: 0 }, 0), "499 pages");
  assert.equal(positionLabel({ unit: "PERCENT", totalPages: null, startPage: 0 }, 28), "28%");
});

check("the notebook reads front to back; by date reads newest first", () => {
  const logs = [
    { id: "c", fromPage: 60, toPage: 80, dateISO: "2026-11-10", createdAt: "a" },
    { id: "a", fromPage: 0, toPage: 30, dateISO: "2026-11-12", createdAt: "b" },
    { id: "b", fromPage: 30, toPage: 60, dateISO: "2026-11-11", createdAt: "c" },
    { id: "d", fromPage: 0, toPage: 30, dateISO: "2026-11-01", createdAt: "d" },
  ];
  assert.deepEqual(notesInOrder(logs).map((l) => l.id), ["d", "a", "b", "c"]);
  assert.deepEqual(notesByDate(logs).map((l) => l.id), ["a", "b", "c", "d"]);
});

check("a reading has to fit its book, and its day can't be ahead", () => {
  const book = { unit: "PAGE" as const, totalPages: 100 };
  assert.equal(checkLogRange(book, { fromPage: 10, toPage: 40 }), null);
  assert.ok(checkLogRange(book, { fromPage: 40, toPage: 10 }));
  assert.ok(checkLogRange(book, { fromPage: 90, toPage: 120 }));
  assert.ok(checkLogRange(book, { fromPage: 10, toPage: 40, quotePage: 140 }));
  assert.equal(checkLogRange({ unit: "PAGE", totalPages: null }, { fromPage: 900, toPage: 950 }), null, "no length, no ceiling");
  assert.ok(checkLogRange({ unit: "PERCENT", totalPages: null }, { fromPage: 90, toPage: 101 }));
  assert.equal(checkLogDate("2026-11-17", "2026-11-17", "2025-11-16"), null);
  assert.ok(checkLogDate("2026-11-18", "2026-11-17", "2025-11-16"));
  assert.ok(checkLogDate("2025-01-01", "2026-11-17", "2025-11-16"));
});

check("a reading needs pages moved or something written", () => {
  const base = { bookId: "book1", date: "2026-11-17", fromPage: "10", toPage: "24", note: "", quote: "", quotePage: "" };
  assert.equal(readingLogSchema.safeParse(base).success, true);
  assert.equal(readingLogSchema.safeParse({ ...base, toPage: "5" }).success, false, "backwards");
  assert.equal(readingLogSchema.safeParse({ ...base, toPage: "10" }).success, false, "nothing moved, nothing written");
  assert.equal(readingLogSchema.safeParse({ ...base, toPage: "10", note: "Still thinking about chapter 3." }).success, true);
  assert.equal(readingLogSchema.safeParse({ ...base, date: "17/11/2026" }).success, false);
  assert.equal(readingLogSchema.parse({ ...base, finished: "true" }).finished, true);
});

check("a book needs a title, and where you start has to be inside it", () => {
  const base = { title: "Muqaddimah", author: "", unit: "PAGE", totalPages: "460", startPage: "", cover: "forest" };
  assert.equal(bookSchema.safeParse(base).success, true);
  assert.equal(bookSchema.safeParse({ ...base, title: "  " }).success, false);
  assert.equal(bookSchema.safeParse({ ...base, startPage: "460" }).success, false);
  assert.equal(bookSchema.safeParse({ ...base, cover: "gold-leaf" }).success, false);
  assert.equal(bookSchema.safeParse({ ...base, unit: "PERCENT", totalPages: "", startPage: "101" }).success, false);
  assert.equal(bookSchema.safeParse({ ...base, totalPages: "", startPage: "900" }).success, true, "no length, any start");
});

check("a new book's cover is stable for its title and always exists", () => {
  assert.equal(coverFor("Thinking, Fast and Slow"), coverFor("  thinking, fast and slow "));
  for (const title of ["", "A", "Muqaddimah", "The Brothers Karamazov", "x".repeat(300)]) {
    assert.ok(isBookCover(coverFor(title)));
  }
  assert.equal(new Set(BOOK_COVER_KEYS).size, BOOK_COVER_KEYS.length);
});

check("notes copy out as Markdown in page order, with quotes", () => {
  const md = toMarkdown(
    { title: "Walden", author: "Thoreau", unit: "PAGE", summary: "Simplify." },
    [
      { fromPage: 20, toPage: 40, dateISO: "2026-11-02", createdAt: "b", note: "Second.", quote: null, quotePage: null },
      { fromPage: 0, toPage: 20, dateISO: "2026-11-01", createdAt: "a", note: "First.", quote: "I went to the woods", quotePage: 12 },
      { fromPage: 40, toPage: 60, dateISO: "2026-11-03", createdAt: "c", note: null, quote: null, quotePage: null },
    ],
  );
  assert.ok(md.startsWith("# Walden\n*Thoreau*"));
  assert.ok(md.includes("## In my own words\n\nSimplify."));
  assert.ok(md.indexOf("pp. 0–20") < md.indexOf("pp. 20–40"));
  assert.ok(md.includes("> I went to the woods\n> — p. 12"));
  assert.ok(!md.includes("pp. 40–60"), "a reading with nothing written isn't a note");
  assert.ok(MIND_TABS.includes("reading"));
});

console.log("\nbrain dump — empty your head");

check("a dump sorts into one piece per line, long lines cut at their sentences", () => {
  assert.deepEqual(dumpLines("call mum\n\n- buy milk\n* fix the tap\n2. pay rent\n[ ] book dentist"), [
    "call mum",
    "buy milk",
    "fix the tap",
    "pay rent",
    "book dentist",
  ]);
  assert.deepEqual(
    dumpLines("I need to email the landlord about the boiler. Also worried about the review on Friday? Ring Sam back"),
    ["I need to email the landlord about the boiler.", "Also worried about the review on Friday?", "Ring Sam back"],
  );
  assert.deepEqual(dumpLines("short line. Stays whole."), ["short line. Stays whole."], "a short line isn't cut");
  assert.deepEqual(dumpLines("   \n\t\n"), []);
  assert.deepEqual(dumpLines("-\n•\n..."), [], "markers and stray dots alone aren't lines");
});

check("a circled line reads as a task title", () => {
  assert.equal(taskTitle("  buy   milk.  "), "Buy milk");
  assert.equal(taskTitle("ring the bank;"), "Ring the bank");
  assert.equal(taskTitle("Is the form due?"), "Is the form due?");
  const long = taskTitle("a".repeat(260));
  assert.equal(long.length, 200);
  assert.ok(long.endsWith("…"));
});

check("the hour picks the kind: tomorrow's list from eight at night", () => {
  assert.equal(suggestedKind(7 * 60), "EMPTY");
  assert.equal(suggestedKind(19 * 60 + 59), "EMPTY");
  assert.equal(suggestedKind(20 * 60), "TOMORROW");
  assert.equal(suggestedKind(1 * 60), "TOMORROW");
  assert.equal(suggestedKind(4 * 60), "EMPTY");
  assert.equal(isBedtime(20 * 60 + 30), false);
  assert.equal(isBedtime(22 * 60), true);
  assert.equal(clock(299.2), "5:00");
  assert.equal(clock(65), "1:05");
  assert.equal(clock(-3), "0:00");
  assert.equal(wordCount("  one two\nthree  "), 3);
  assert.equal(wordCount(""), 0);
});

check("a typed dump needs words; one on paper needs none", () => {
  const ok = (data: Record<string, string>) => brainDumpSchema.safeParse(data).success;
  assert.equal(ok({ kind: "EMPTY", body: "everything", seconds: "300", tasks: "[]" }), true);
  assert.equal(ok({ kind: "EMPTY", body: "   ", seconds: "300", tasks: "[]" }), false);
  assert.equal(ok({ kind: "TOMORROW", body: "", paper: "true", tasks: JSON.stringify(["Pack the bag"]) }), true);
  assert.equal(ok({ kind: "EMPTY", body: "x", tasks: "not json" }), false);
  assert.equal(ok({ kind: "EMPTY", body: "x", tasks: JSON.stringify([""]) }), false, "an empty task isn't a task");
  assert.equal(ok({ kind: "LATER", body: "x", tasks: "[]" }), false);
  assert.equal(ok({ kind: "EMPTY", body: "x", seconds: "7200", tasks: "[]" }), false);
  const parsed = brainDumpSchema.parse({ kind: "EMPTY", body: "x", paper: "", tasks: JSON.stringify(["a", "b"]) });
  assert.equal(parsed.paper, false);
  assert.deepEqual(parsed.tasks, ["a", "b"]);
});

check("the balloon rises with the days, and says so", () => {
  const balloon = SCENES.braindump;
  assert.equal(sceneCaption(balloon, tend(days("..............."))).line, "Empty your head today to bring the burner, lit.");
  assert.equal(sceneCaption(balloon, tend(days("..............x"))).line, "Today brought the burner, lit.");
  assert.equal(sceneCaption(balloon, tend(days(kept(61)))).title, "The balloon is in the open sky, every sandbag gone.");
  assert.equal(sceneCaption(balloon, tend(days(`${kept(60)}.`))).line, "Empty your head today to keep the sun on the balloon.");
  assert.equal(sceneCaption(SCENES.meditate, tend(days(kept(61)))).title, "The garden is whole.");
  // Ballast: every sandbag the balloon carries is a stage that lets one go.
  const bags = balloon.stages.filter((stage) => stage.id.startsWith("bag-"));
  assert.equal(bags.length, SANDBAGS);
  assert.equal(bags[0].name, "the first sandbag, let go");
  assert.equal(bags.at(-1)?.name, "the last sandbag, let go");
  assert.ok(MIND_TABS.includes("braindump"));
});

check("a ledger query survives the URL, and junk falls back to defaults", () => {
  assert.deepEqual(parseLedgerQuery({}), DEFAULT_QUERY);
  assert.equal(ledgerSearch(DEFAULT_QUERY), "");
  const q = parseLedgerQuery({ range: "6m", cat: "cmabc12345xyz", q: "  rent  ", sort: "largest", n: "120" });
  assert.equal(q.range, "6m");
  assert.equal(q.q, "rent");
  assert.equal(q.limit, 150, "rounds up to a whole page");
  assert.deepEqual(parseLedgerQuery(Object.fromEntries(new URLSearchParams(ledgerSearch(q).slice(1)))), q);
  assert.equal(parseLedgerQuery({ range: "forever", sort: "random", n: "-4", cat: "<script>" }).range, "month");
  assert.equal(parseLedgerQuery({ cat: "<script>" }).categoryId, null);
  assert.equal(parseLedgerQuery({ n: "99999" }).limit, 500);
  // Either bound alone is that day; both, in either order, a span.
  const swapped = parseLedgerQuery({ from: "2026-11-19", to: "2026-11-01" });
  assert.deepEqual([swapped.range, swapped.from, swapped.to], ["custom", "2026-11-01", "2026-11-19"]);
  assert.deepEqual([parseLedgerQuery({ to: "2026-11-05" }).from, parseLedgerQuery({ to: "2026-11-05" }).to], ["2026-11-05", "2026-11-05"]);
  assert.equal(parseLedgerQuery({ from: "2026-02-31" }).range, "month", "not a real day");
  assert.equal(parseLedgerQuery({ range: "custom" }).range, "month", "custom without dates");
});

check("ranges cover whole months, and compare like with like", () => {
  const today = "2026-11-19";
  const span = (range: string) => resolveSpan(parseLedgerQuery({ range }), today);
  assert.deepEqual(span("month"), { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(span("last-month"), { from: "2026-10-01", to: "2026-10-31" });
  assert.deepEqual(span("3m"), { from: "2026-09-01", to: "2026-11-30" });
  assert.deepEqual(span("12m"), { from: "2025-12-01", to: "2026-11-30" });
  assert.deepEqual(span("year"), { from: "2026-01-01", to: "2026-12-31" });
  assert.equal(span("all"), null);

  const prev = (range: string) => {
    const query = parseLedgerQuery({ range });
    return previousSpan(query, resolveSpan(query, today)!, today);
  };
  assert.deepEqual(prev("month"), { from: "2026-10-01", to: "2026-10-19" }, "a running month meets the same days");
  assert.deepEqual(prev("last-month"), { from: "2026-09-01", to: "2026-09-30" }, "a whole month meets a whole month");
  assert.deepEqual(prev("year"), { from: "2025-01-01", to: "2025-11-19" });
  const custom = parseLedgerQuery({ from: "2026-11-10", to: "2026-11-16" });
  assert.deepEqual(previousSpan(custom, resolveSpan(custom, today)!, today), { from: "2026-11-03", to: "2026-11-09" });
  assert.equal(shiftMonthsISO("2026-03-31", -1), "2026-02-28");
  assert.equal(previousSpan(custom, { from: "2026-12-01", to: "2026-12-05" }, today), null, "not started");

  assert.equal(formatSpan({ from: "2026-11-01", to: "2026-11-30" }, today), "November");
  assert.equal(formatSpan({ from: "2026-10-01", to: "2026-10-19" }, today), "1 – 19 Oct");
  assert.match(formatSpan({ from: "2026-09-01", to: "2026-11-30" }, today), /^Sept? – Nov$/);
  assert.equal(formatSpan({ from: "2025-12-01", to: "2026-11-30" }, today), "Dec 2025 – Nov 2026");
  assert.equal(formatSpan({ from: "2026-01-01", to: "2026-12-31" }, today), "2026");
  assert.equal(formatSpan({ from: "2025-10-01", to: "2025-10-31" }, today), "October 2025");
});

check("bars are days, weeks or months, and every day lands in one", () => {
  const month = { from: "2026-11-01", to: "2026-11-30" };
  assert.equal(bucketUnit(month), "day");
  assert.equal(bucketUnit({ from: "2026-09-01", to: "2026-11-30" }), "week");
  assert.equal(bucketUnit({ from: "2026-01-01", to: "2026-12-31" }), "month");
  const days = makeBuckets(month, "day");
  assert.equal(days.length, 30);
  assert.equal(days[18].tick, "19");
  const weeks = makeBuckets({ from: "2026-09-01", to: "2026-11-30" }, "week");
  assert.equal(weeks[0].end, "2026-09-07");
  assert.equal(weeks[weeks.length - 1].end, "2026-11-30", "the last week stops at the span");
  const months = makeBuckets({ from: "2026-01-14", to: "2026-12-31" }, "month");
  assert.equal(months.length, 12);
  assert.equal(months[0].tick, "Jan");
  assert.equal(bucketIndex(months, "2026-01-20"), 0);
  assert.equal(bucketIndex(months, "2026-12-31"), 11);
  assert.equal(bucketIndex(days, "2026-12-01"), -1);
  for (const span of [month, { from: "2026-09-01", to: "2026-11-30" }]) {
    const buckets = makeBuckets(span, bucketUnit(span));
    for (let i = 1; i < buckets.length; i += 1) {
      assert.ok(buckets[i].start > buckets[i - 1].end, "no day in two bars");
    }
  }
});

check("the overview links to the month it shows, and folds the long tail", () => {
  assert.equal(monthLedgerHref("EXPENSE", "2026-11-01", "2026-11-19"), "/budget/expenses");
  assert.equal(
    monthLedgerHref("INCOME", "2026-10-01", "2026-11-19", "cmabc12345xyz"),
    "/budget/income?from=2026-10-01&to=2026-10-31&cat=cmabc12345xyz",
  );
  const row = (id: string, cents: number) => ({ category: { id, name: id, color: "amber" as const }, totalCents: cents });
  const folded = foldCategories([row("a", 50), row("b", 40), row("c", 30), row("d", 20), row("z", 0)], 2, (id) => id ?? "all");
  assert.deepEqual(folded.map((bar) => [bar.id, bar.cents]), [["a", 50], ["b", 40], ["rest", 50]]);
  assert.equal(foldCategories([row("a", 5), row("b", 4), row("c", 3)], 2, () => "").length, 3, "one left over keeps its name");
});

console.log("\nheart — gratitude, du'a and daily recitation");

check("gratitude and du'a moved to Heart; Mind keeps the other five", () => {
  assert.deepEqual([...HEART_TABS], ["prayer", "gratitude", "dua", "recitation"]);
  assert.ok(!(MIND_TABS as readonly string[]).includes("gratitude"));
  assert.ok(!(MIND_TABS as readonly string[]).includes("dua"));
  assert.equal(MIND_TABS.length, 7);
  assert.deepEqual(enabledHeartTabs({ prayer: false, gratitude: false, dua: true, recitation: true }), ["dua", "recitation"]);
  assert.deepEqual(enabledHeartTabs({ prayer: true, gratitude: false, dua: false, recitation: false }), ["prayer"]);
  // Every practice has its scene — Heart (4), Mind (7), Body (2) and Skills (2).
  assert.equal(new Set(SCENE_KEYS).size, 15);
  assert.equal(SCENES.recitation.stages[0].id, "spring");
  assert.equal(sceneCaption(SCENES.recitation, tend(days(kept(61)))).title, "The oasis is in full light.");
  assert.equal(sceneCaption(SCENES.recitation, tend(days("..............."))).line, "Recite today's set to bring a spring welling up.");
});

check("the five prayers: a day counts once all five are marked, and lights the town", () => {
  const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
  const all = (iso: string) => PRAYERS.map((prayer) => ({ date: d(iso), prayer }));
  const checks = [
    ...all("2026-11-20"),
    ...PRAYERS.slice(0, 4).map((prayer) => ({ date: d("2026-11-21"), prayer })),
    ...all("2026-11-22"),
    // A prayer marked twice is still one prayer.
    { date: d("2026-11-22"), prayer: "FAJR" as const },
    ...all("2026-11-19"),
  ];
  assert.deepEqual(fullPrayerDays(checks), ["2026-11-19", "2026-11-20", "2026-11-22"], "four of five isn't a kept day; oldest first");
  assert.deepEqual(fullPrayerDays([]), []);
  // It keeps the town like any scene: one stage a day.
  const town = SCENES.prayer;
  assert.equal(town.noun, "town");
  assert.equal(town.stages.length, TEND_DAYS);
  assert.equal(sceneCaption(town, tend(days("..............."))).line, "Pray all five today to bring a lamp at the masjid door.");
  assert.equal(sceneCaption(town, tend(days("x"))).line, "Today brought a lamp at the masjid door.");
  assert.equal(sceneCaption(town, tend(days(kept(61)))).title, "The whole town is lit.");
  assert.equal(town.stages.at(-1)?.name, "the light of Fajr over the valley");
  // Statistics: one item, five minutes a prayer, counting yesterday's five.
  assert.equal(HEART_PRACTICE_LABELS.prayer, "The five prayers");
  assert.equal(prayerPracticeSeconds(5), 25 * 60);
  assert.equal(prayerPracticeSeconds(3), 15 * 60);
  assert.equal(prayerPracticeSeconds(9), 25 * 60, "never more than five");
  assert.equal(toISODate(statsPrayerSourceDate(d("2026-11-24"))), "2026-11-23");

  const statsPrayers = indexStatsPrayerChecks(
    [
      // All 5 on the 23rd -> counts for the 24th; on-day & pre-Fajr non-kaza
      // timestamps must not hijack the 24th's "First habit" time.
      { date: d("2026-11-23"), prayer: "FAJR", kaza: false, checkedAt: new Date("2026-11-23T00:30:00.000Z") },
      { date: d("2026-11-23"), prayer: "ZUHR", kaza: false, checkedAt: new Date("2026-11-23T08:00:00.000Z") },
      { date: d("2026-11-23"), prayer: "ASR", kaza: false, checkedAt: new Date("2026-11-23T11:30:00.000Z") },
      { date: d("2026-11-23"), prayer: "MAGHRIB", kaza: false, checkedAt: new Date("2026-11-23T13:00:00.000Z") },
      // Late Isha at 00:15 PKT on the 24th (still non-kaza).
      { date: d("2026-11-23"), prayer: "ISHA", kaza: false, checkedAt: new Date("2026-11-23T19:15:00.000Z") },
      // 4 on the 22nd + 1 kaza made up on the 23rd at 09:00 PKT -> counts for the 23rd with firstAt = 09:00 PKT.
      { date: d("2026-11-22"), prayer: "FAJR", kaza: false, checkedAt: new Date("2026-11-22T00:30:00.000Z") },
      { date: d("2026-11-22"), prayer: "ZUHR", kaza: false, checkedAt: new Date("2026-11-22T08:00:00.000Z") },
      { date: d("2026-11-22"), prayer: "MAGHRIB", kaza: false, checkedAt: new Date("2026-11-22T13:00:00.000Z") },
      { date: d("2026-11-22"), prayer: "ISHA", kaza: false, checkedAt: new Date("2026-11-22T15:00:00.000Z") },
      { date: d("2026-11-22"), prayer: "ASR", kaza: true, checkedAt: new Date("2026-11-23T04:00:00.000Z") },
      // Today's (24th's) prayers count for the 25th, NOT the 24th.
      { date: d("2026-11-24"), prayer: "FAJR", kaza: false, checkedAt: new Date("2026-11-24T00:30:00.000Z") },
    ],
    "Asia/Karachi",
  );
  assert.equal(statsPrayers.get("2026-11-24")?.prayed.size, 5, "24th counts 23rd's five");
  assert.equal(statsPrayers.get("2026-11-24")?.firstAt, null, "non-kaza checks do not set 24th's firstAt");
  assert.equal(statsPrayers.get("2026-11-23")?.prayed.size, 5, "23rd counts 22nd's five including kaza");
  assert.equal(
    statsPrayers.get("2026-11-23")?.firstAt?.toISOString(),
    "2026-11-23T04:00:00.000Z",
    "kaza made up on the stats day sets its firstAt",
  );
  assert.equal(statsPrayers.get("2026-11-25")?.prayed.size, 1, "24th's prayers roll to the 25th");
  assert.equal(statsPrayers.get("2026-11-22"), undefined, "no 21st prayers means nothing for 22nd");
});

check("kaza: a missed prayer made up on a later day wins its day back", () => {
  const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
  const label = (date: Date) => date.toISOString().slice(5, 10);
  const day = (iso: string, prayers: readonly (typeof PRAYERS)[number][], kaza = false) =>
    prayers.map((prayer) => ({ date: d(iso), prayer, kaza }));

  // The day turns 30 minutes before its Fajr: 4:30 Fajr turns at 4:00.
  assert.equal(prayerDayHasTurned(239, 270), false, "3:59, still yesterday");
  assert.equal(prayerDayHasTurned(240, 270), true, "4:00, today");

  // Began on the 20th. The 21st missed Asr; the 22nd missed Asr and Isha and
  // made Asr up. Today (the 24th) is open; the 23rd had nothing at all.
  const checks = [
    ...day("2026-11-20", PRAYERS),
    ...day("2026-11-21", ["FAJR", "ZUHR", "MAGHRIB", "ISHA"]),
    ...day("2026-11-22", ["FAJR", "ZUHR", "MAGHRIB"]),
    ...day("2026-11-22", ["ASR"], true),
    ...day("2026-11-24", ["FAJR"]),
  ];
  const ledger = kazaLedger(checks, "2026-11-24", label);
  assert.deepEqual(ledger.days.map((row) => row.dateISO), ["2026-11-23", "2026-11-22", "2026-11-21"], "newest first, today left out, and only the last three closed days");
  assert.equal(ledger.owed, 5 + 1 + 1, "a whole empty day is five owed");
  const marks = (iso: string) => Object.fromEntries(ledger.days.find((row) => row.dateISO === iso)!.marks.map((m) => [m.prayer, m.mark]));
  assert.deepEqual(marks("2026-11-22"), { FAJR: "prayed", ZUHR: "prayed", ASR: "kaza", MAGHRIB: "prayed", ISHA: "owed" });
  assert.equal(ledger.days[0].label, "11-23");

  // Making up the 22nd's Isha makes the day whole, and the town counts it.
  const madeUp = [...checks, ...day("2026-11-22", ["ISHA"], true)];
  assert.equal(kazaLedger(madeUp, "2026-11-24", label).owed, 6);
  assert.ok(fullPrayerDays(madeUp).includes("2026-11-22"), "a day made up counts for the town");
  assert.ok(!fullPrayerDays(checks).includes("2026-11-22"));

  // A shorter window shows and counts only the last closed day.
  const old = kazaLedger(checks, "2026-11-24", label, 1);
  assert.deepEqual(old.days.map((row) => row.dateISO), ["2026-11-23"]);
  assert.equal(old.owed, 5, "only days in the window are counted");

  // The default window is the last three closed days: nothing older is shown
  // or counted, however much was owed back then.
  const long = [
    ...day("2026-11-11", ["FAJR"]),
    ...day("2026-11-17", PRAYERS),
    ...day("2026-11-23", ["FAJR"]),
  ];
  const lastThree = kazaLedger(long, "2026-11-24", label);
  assert.deepEqual(
    lastThree.days.map((row) => row.dateISO),
    ["2026-11-23", "2026-11-22", "2026-11-21"],
    "only the last three closed days, newest first",
  );
  assert.equal(lastThree.owed, 4 + 2 * 5, "the 23rd's four and five for each empty day in the window; nothing before it");

  // Nothing marked, or only today: nothing to make up.
  assert.deepEqual(kazaLedger([], "2026-11-24", label), { owed: 0, days: [] });
  assert.deepEqual(kazaLedger(day("2026-11-24", ["FAJR"]), "2026-11-24", label), { owed: 0, days: [] });
});

check("every recitation has its words, in all three, and the three asked for are there", () => {
  for (const id of REQUIRED_IDS) assert.ok(findRecitation(id), `${id} is in the catalogue`);
  assert.ok(RECITATIONS.length >= 20, "a lot of options");
  assert.equal(new Set(RECITATIONS.map((item) => item.id)).size, RECITATIONS.length, "ids are unique");
  for (const item of RECITATIONS) {
    assert.ok(item.parts.length > 0 && item.defaultCount >= 1, item.id);
    for (const part of item.parts) {
      const verses = TEXTS[part.text];
      assert.ok(verses.length > 0, `${item.id} has words`);
      for (const verse of verses) {
        assert.ok(verse.ar.trim() && verse.tr.trim() && verse.en.trim(), `${item.id}: Arabic, transliteration and translation`);
        assert.match(verse.ar, /[؀-ۿ]/, `${item.id}: the Arabic is Arabic`);
      }
    }
  }
  // Ayat al-Kursi is one verse, 2:255; the end of al-Baqarah is 285 and 286.
  // The IndoPak text carries its own ayah ornament and number.
  assert.equal(TEXTS.kursi.length, 1);
  assert.ok(TEXTS.kursi[0].ar.endsWith("\u06DD٢٥٥"));
  // (2:286 also ends a section, so a ruku sign follows its number.)
  assert.deepEqual(TEXTS["baqarah-end"].map((v) => /\u06DD([٠-٩]+)/.exec(v.ar)?.[1]), ["٢٨٥", "٢٨٦"]);
  assert.match(TEXTS.kursi[0].en, /^Allāh - there is no deity except Him, the Ever-Living/);
  assert.ok(!/<|>/.test(TEXTS.kursi[0].en), "footnote markup is stripped");
  // The surahs' first verses don't repeat the bismillah: it's drawn on its own line.
  assert.ok(!TEXTS.ikhlas[0].ar.startsWith(BISMILLAH));
  assert.ok(TEXTS.fatiha[0].ar.startsWith(BISMILLAH), "al-Fatihah's first verse is the bismillah");
  assert.equal(TEXTS["kahf-ten"].length, 10);
  assert.equal(arabicDigits(286), "٢٨٦");
});

check("Sahih only: every recitation carries a graded hadith and a sunnah.com link", () => {
  for (const item of RECITATIONS) {
    const list = hadithFor(item.id);
    assert.ok(list.length > 0, `${item.id} has a hadith`);
    for (const h of list) {
      // Hisn al-Muslim stands in for a collection sunnah.com doesn't carry (Ahmad);
      // a letter picks one narration of a Muslim hadith (2723b).
      assert.match(h.url, /^https:\/\/sunnah\.com\/(bukhari|muslim|abudawud|tirmidhi|ibnmajah|hisn):\d+[a-z]?$/, h.ref);
      assert.ok(h.text.length > 40, `${h.ref} is quoted`);
      assert.ok(
        h.grades.some((g) => /^Sahih/.test(g.grade) && /^(Sahih al-Bukhari|Sahih Muslim|Al-Albani)$/.test(g.by)),
        `${h.ref} is Sahih`,
      );
    }
    for (const part of item.parts) assert.ok(sourcesFor(part.text).arabic, `${item.id}: its Arabic has a source`);
  }
  // A stored set keeps what's still offered and drops what was removed.
  assert.deepEqual(
    readSet([{ key: "quls", count: 3 }, { key: "rabbana-atina", count: 1 }, { key: "fatiha", count: 1 }]).map((i) => i.key),
    ["quls", "fatiha"],
  );
});

check("Prophetic du'as from Sahih hadith are verbatim, clean UTF-8, and searchable by words", () => {
  const duas = RECITATIONS.filter((item) => item.group === "dua");
  assert.ok(duas.length >= 20, "catalogue includes a rich set of Sahih Prophetic du'as");
  for (const item of RECITATIONS) {
    for (const part of item.parts) {
      for (const verse of TEXTS[part.text]) {
        assert.ok(!verse.ar.includes("\uFFFD"), `${item.id}: Arabic has no replacement char`);
        assert.ok(!verse.tr.includes("\uFFFD"), `${item.id}: transliteration has no replacement char`);
        assert.ok(!verse.en.includes("\uFFFD"), `${item.id}: English has no replacement char`);
      }
    }
    for (const h of hadithFor(item.id)) {
      assert.ok(!h.text.includes("\uFFFD"), `${h.ref}: hadith text has no replacement char`);
    }
  }
  const knowledge = findRecitation("unbeneficial-knowledge");
  assert.ok(knowledge && knowledge.group === "dua", "Sahih Muslim 2722 du'a is in Prophetic du'as");
  assert.equal(knowledge.ref, "Sahih Muslim 2722");
  assert.equal(hadithFor(knowledge.id)[0]?.url, "https://sunnah.com/muslim:2722");
  assert.equal(
    TEXTS["unbeneficial-knowledge"][2]?.en,
    "O Allah, I seek refuge in Thee from the knowledge which does not benefit, from the heart that does not entertain the fear (of Allah), from the soul that does not feel contented and the supplication that is not responded.",
  );
  assert.ok(recitationMatchesQuery(knowledge, "does not entertain the fear"), "search matches verbatim English");
  assert.ok(recitationMatchesQuery(knowledge, "muslim 2722"), "search matches hadith reference");
  assert.ok(recitationMatchesQuery(knowledge, "لاَ يَنْفَعُ"), "search matches Arabic words");
  const heart = findRecitation("steadfast-heart")!;
  assert.ok(recitationMatchesQuery(heart, "muqallibal-qulūb"), "search matches transliteration");
  assert.equal(recitationMatchesQuery(heart, "nonexistent phrase xyz"), false);
});

check("du'as for health, anxiety and focus: tagged, counted as their hadith say, findable by need", () => {
  for (const topic of RECITATION_TOPICS) {
    const tagged = RECITATIONS.filter((item) => item.topics?.includes(topic.id));
    assert.ok(tagged.length >= 5, `${topic.title} has a handful to choose from`);
  }
  const topicIds = new Set(RECITATION_TOPICS.map((t) => t.id));
  for (const item of RECITATIONS) {
    for (const topic of item.topics ?? []) assert.ok(topicIds.has(topic), `${item.id}: ${topic} is a topic`);
    assert.equal(new Set(item.topics ?? []).size, (item.topics ?? []).length, `${item.id}: no repeated topic`);
  }

  // Muslim 2202: hand on the pain, Bismillah three times, then the refuge seven.
  const pain = sessionItem({ key: "pain-hand-on-body", count: 1 })!;
  assert.deepEqual(pain.parts.map((p) => p.count), [3, 7]);
  assert.equal(itemTotal(pain), 10);
  assert.deepEqual(positionIn(pain, 3), { round: 1, part: 1, inPart: 0, done: false });
  // Abu Dawud 3106: said seven times beside the sick.
  assert.equal(findRecitation("cure-for-the-sick")?.defaultCount, 7);

  // Ibn Mas'ud's du'a comes through Hisn al-Muslim, graded Sahih by al-Albani.
  const ibnMasud = hadithFor("ibn-masud-worry");
  assert.equal(ibnMasud[0]?.url, "https://sunnah.com/hisn:120");
  assert.ok(ibnMasud[0]?.grades.some((g) => g.by === "Al-Albani" && g.grade === "Sahih"));
  assert.ok(!TEXTS["ibn-masud-worry"][0].ar.includes("ـ"), "kashida is removed");

  // Searching a need finds what's tagged with it, even when the words don't say it.
  const distress = findRecitation("allahu-rabbi-distress")!;
  assert.ok(recitationMatchesQuery(distress, "anxiety"));
  assert.ok(recitationMatchesQuery(findRecitation("istikhara")!, "focus"));
  assert.equal(recitationMatchesQuery(findRecitation("tahlil-10")!, "anxiety"), false);
});

check("the three Quls: three rounds of Ikhlas, Falaq and Nas is nine readings", () => {
  const quls = sessionItem({ key: "quls", count: 3 })!;
  assert.equal(itemTotal(quls), 9);
  assert.deepEqual(positionIn(quls, 0), { round: 1, part: 0, inPart: 0, done: false });
  assert.deepEqual(positionIn(quls, 1), { round: 1, part: 1, inPart: 0, done: false });
  assert.deepEqual(positionIn(quls, 4), { round: 2, part: 1, inPart: 0, done: false });
  assert.deepEqual(positionIn(quls, 8), { round: 3, part: 2, inPart: 0, done: false });
  assert.equal(positionIn(quls, 9).done, true);
  // The tasbih: 33, 33, 33, then the tahlil once.
  const tasbih = sessionItem({ key: "tasbih", count: 1 })!;
  assert.equal(itemTotal(tasbih), 100);
  assert.deepEqual(positionIn(tasbih, 33), { round: 1, part: 1, inPart: 0, done: false });
  assert.deepEqual(positionIn(tasbih, 99), { round: 1, part: 3, inPart: 0, done: false });
  const hundred = sessionItem({ key: "subhanallah-100", count: 100 })!;
  assert.deepEqual(positionIn(hundred, 37), { round: 38, part: 0, inPart: 0, done: false });
});

check("a stored set is cleaned, and an empty one is the default three", () => {
  assert.deepEqual(DEFAULT_SET.map((item) => item.key), ["quls", "kursi", "baqarah-end"]);
  assert.equal(DEFAULT_SET[0].count, 3);
  assert.deepEqual(readSet(null), DEFAULT_SET);
  assert.deepEqual(readSet([]), DEFAULT_SET);
  assert.deepEqual(
    readSet([{ key: "kursi", count: 0 }, { key: "nope", count: 2 }, { key: "kursi", count: 5 }, { key: "fatiha", count: 99999 }]),
    [{ key: "kursi", count: 1 }, { key: "fatiha", count: 1000 }],
  );
  assert.deepEqual(readSet([{ key: "custom:abc", count: 2 }]), DEFAULT_SET, "someone else's custom id drops out");
  assert.deepEqual(readSet([{ key: "custom:abc", count: 2 }], new Set(["abc"])), [{ key: "custom:abc", count: 2 }]);
});

console.log("\npractice guides");

check("every guide has three steps, sourced research and an honest limit", () => {
  assert.deepEqual([...GUIDE_KEYS].sort(), ["braindump", "disputations", "dua", "gratitude", "meditate", "wishes"]);
  for (const key of GUIDE_KEYS) {
    const guide = GUIDES[key];
    assert.equal(guide.key, key);
    assert.equal(guide.steps.length, 3, `${key}: three steps`);
    assert.ok(guide.tips.length >= 3 && guide.mistakes.length >= 3, `${key}: tips and mistakes`);
    assert.ok(guide.research.length >= 3, `${key}: research`);
    assert.ok(guide.limits.length > 40, `${key}: limits`);
    for (const item of guide.research) {
      assert.ok(item.benefit && item.finding && item.cite, `${key}: ${item.cite}`);
      if (item.kind === "hadith") assert.match(item.url, /^https:\/\/sunnah\.com\/[a-z]+:\d+[a-z]?$/, item.cite);
      else if (item.kind === "quran") assert.match(item.url, /^https:\/\/quran\.com\/\d+\/\d+$/, item.cite);
      else if (item.kind !== "book") assert.match(item.url, /^https:\/\/doi\.org\/10\./, item.cite);
    }
  }
  // The heart's practices carry both kinds of source; du'a leads with scripture.
  for (const key of ["gratitude", "dua"] as const) {
    assert.ok(GUIDES[key].research.some((r) => r.kind === "quran" || r.kind === "hadith"), key);
    assert.ok(GUIDES[key].research.some((r) => r.kind !== "quran" && r.kind !== "hadith"), key);
  }
});

console.log("\ncalendar panel cookie");

check("calendar right panel defaults to collapsed and only opens on explicit true", () => {
  assert.equal(parseCalendarPanelCookie(undefined), false);
  assert.equal(parseCalendarPanelCookie(""), false);
  assert.equal(parseCalendarPanelCookie("false"), false);
  assert.equal(parseCalendarPanelCookie("1"), false);
  assert.equal(parseCalendarPanelCookie("true"), true);
  assert.equal(
    formatCalendarPanelCookie(true),
    `${CALENDAR_PANEL_COOKIE}=true; path=/; max-age=${CALENDAR_PANEL_MAX_AGE}; samesite=lax`,
  );
  assert.equal(
    formatCalendarPanelCookie(false),
    `${CALENDAR_PANEL_COOKIE}=false; path=/; max-age=${CALENDAR_PANEL_MAX_AGE}; samesite=lax`,
  );
});

console.log("\ncalendar block widget helpers");

check("floating widget places right, flips left near right edge, and centers on wide day view", () => {
  const card = { width: 432, height: 480 };
  const viewport = { width: 1280, height: 800 };

  // Week-view left column: plenty of room to the right.
  const right = computeWidgetPosition({
    anchor: { left: 120, right: 260, top: 220, bottom: 280 },
    card,
    viewport,
  });
  assert.equal(right.placement, "right");
  assert.equal(right.left, 272);
  assert.equal(right.top, 196);

  // Week-view right-edge column: flips left of the column.
  const left = computeWidgetPosition({
    anchor: { left: 1080, right: 1220, top: 220, bottom: 280 },
    card,
    viewport,
  });
  assert.equal(left.placement, "left");
  assert.equal(left.left, 1080 - 12 - 432);

  // Full-width Day view: neither side fits, so center over the column.
  const centered = computeWidgetPosition({
    anchor: { left: 100, right: 1240, top: 680, bottom: 720 },
    card,
    viewport,
  });
  assert.equal(centered.placement, "center");
  assert.equal(centered.left, Math.round((100 + 1240) / 2 - 432 / 2));
  // Clamped above the bottom viewport edge.
  assert.equal(centered.top, 800 - 16 - 480);

  // No anchor falls back to viewport center.
  const noAnchor = computeWidgetPosition({ anchor: null, card, viewport });
  assert.equal(noAnchor.placement, "center");
  assert.equal(noAnchor.left, Math.round((1280 - 432) / 2));
  assert.equal(noAnchor.top, Math.round((800 - 480) / 2));
});

check("time picker options step by 15m, keep off-grid values, and format midnight as 24:00", () => {
  const starts = startTimeOptions(9 * 60 + 5);
  assert.equal(starts[0], 0);
  assert.equal(starts.at(-1), 23 * 60 + 45);
  assert.ok(starts.includes(9 * 60 + 5), "keeps non-15m existing start");
  assert.equal(starts.length, 97);

  const ends = endTimeOptions(9 * 60, 9 * 60 + 25);
  assert.equal(ends[0], 9 * 60 + 15);
  assert.ok(ends.includes(9 * 60 + 25), "keeps non-15m existing end");
  assert.equal(ends.at(-1), 1440);
  assert.equal(formatEndMinuteLabel(1440), "24:00");
  assert.equal(formatEndMinuteLabel(9 * 60 + 30), "09:30");

  const picked = isoToPickerDate("2026-11-20");
  assert.ok(picked);
  assert.equal(pickerDateToISO(picked), "2026-11-20");
  assert.equal(isoToPickerDate("2026-02-31"), undefined);
});

console.log("\nstatistics — habits, mind/heart, and active-day scoring");

const mkStatsDay = (
  iso: string,
  weekday: number,
  productiveSeconds: number,
  items: StatsDayRecord["items"],
  extra: Partial<StatsDayRecord> = {},
): StatsDayRecord => ({
  iso,
  shortLabel: iso,
  fullLabel: iso,
  dayNumber: Number(iso.slice(8, 10)),
  monthShort: "Nov",
  weekday,
  isToday: false,
  isYesterday: false,
  productiveSeconds,
  recoverySeconds: 0,
  items,
  sessions: [],
  endingSummary: null,
  ...extra,
});

check("inactive habit days are never deducted from a day's score", () => {
  const day = mkStatsDay("2026-11-17", 2, 3600, {
    h1: { itemId: "h1", status: "done" },
    // Mon/Wed/Fri habit on a Tuesday — inactive, must NOT inflate active count.
    h2: { itemId: "h2", status: "inactive" },
    "mind:meditate": { itemId: "mind:meditate", status: "done" },
    "heart:gratitude": { itemId: "heart:gratitude", status: "missed" },
  });
  const selected = new Set(["h1", "h2", "mind:meditate", "heart:gratitude"]);
  const s = summarizeDay(day, selected);
  assert.equal(s.done, 2);
  assert.equal(s.active, 3);
  assert.equal(s.inactive, 1);
  assert.equal(s.percent, 67);
});

check("a day with no active selected habits returns null percent instead of zero", () => {
  const restDay = mkStatsDay("2026-11-15", 0, 1800, {
    h1: { itemId: "h1", status: "inactive" },
    h2: { itemId: "h2", status: "bonus" },
  });
  const s = summarizeDay(restDay, new Set(["h1", "h2"]));
  assert.equal(s.done, 0);
  assert.equal(s.active, 0);
  assert.equal(s.bonus, 1);
  assert.equal(s.inactive, 2);
  assert.equal(s.ratio, null);
  assert.equal(s.percent, null);
  assert.equal(completionLevel(s.done, s.active), "none");
});

check("range summary rolls up selected items and productive time cleanly", () => {
  const catalog: TrackableItem[] = [
    { id: "h1", group: "habit", title: "Read", scheduleLabel: "Every day" },
    { id: "h2", group: "habit", title: "Gym", scheduleLabel: "Mon, Wed, Fri" },
    { id: "mind:meditate", group: "mind", title: "Meditation", scheduleLabel: "Mind" },
    { id: "heart:dua", group: "heart", title: "Du'a", scheduleLabel: "Heart" },
  ];

  // Exclude heart:dua — only h1, h2, and meditation count.
  const selected = filterSelectedIds(catalog, new Set(["heart:dua"]));
  assert.deepEqual([...selected], ["h1", "h2", "mind:meditate"]);

  const days = [
    mkStatsDay("2026-11-20", 5, 3000, {
      h1: { itemId: "h1", status: "done" },
      h2: { itemId: "h2", status: "done" },
      "mind:meditate": { itemId: "mind:meditate", status: "done" },
      "heart:dua": { itemId: "heart:dua", status: "missed" },
    }),
    mkStatsDay(
      "2026-11-21",
      6,
      1800,
      {
        h1: { itemId: "h1", status: "done" },
        // Gym is inactive on Saturday — must NOT prevent a 2/2 full day!
        h2: { itemId: "h2", status: "inactive" },
        "mind:meditate": { itemId: "mind:meditate", status: "done" },
        "heart:dua": { itemId: "heart:dua", status: "open" },
      },
      { isToday: true },
    ),
  ];

  const rollup = summarizeRange(days, selected);
  assert.equal(rollup.done, 5);
  assert.equal(rollup.active, 5);
  assert.equal(rollup.percent, 100);
  assert.equal(rollup.perfectDays, 2);
  assert.equal(rollup.totalProductiveSeconds, 4800);
  assert.equal(rollup.avgProductiveSeconds, 2400);
  assert.equal(rollup.todayProductiveSeconds, 1800);
  assert.equal(rollup.todayDone, 2);
  assert.equal(rollup.todayActive, 2);
});

check("calendar weeks align cleanly to Sunday or Monday weekStart", () => {
  // Wed 18 Nov (3), Thu 19 Nov (4), Fri 20 Nov (5)
  const days = [
    mkStatsDay("2026-11-18", 3, 0, {}),
    mkStatsDay("2026-11-19", 4, 0, {}),
    mkStatsDay("2026-11-20", 5, 0, {}),
  ];
  const mondayStart = calendarWeeks(days, 1);
  assert.equal(mondayStart.length, 1);
  assert.equal(mondayStart[0].length, 7);
  // Mon(0)=null, Tue(1)=null, Wed(2)=18, Thu(3)=19, Fri(4)=20, Sat(5)=null, Sun(6)=null
  assert.equal(mondayStart[0][0], null);
  assert.equal(mondayStart[0][1], null);
  assert.equal(mondayStart[0][2]?.iso, "2026-11-18");
  assert.equal(mondayStart[0][4]?.iso, "2026-11-20");
  assert.equal(mondayStart[0][6], null);

  const sundayStart = calendarWeeks(days, 0);
  assert.equal(sundayStart[0][3]?.iso, "2026-11-18");
  assert.deepEqual(orderedWeekdayLabels(1), ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  assert.deepEqual(orderedWeekdayLabels(0), ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
});

check("stats window defaults to 1 week (7 days) and supports configurable windows", () => {
  const today = new Date("2026-11-21T00:00:00.000Z");
  assert.equal(DEFAULT_STATS_WINDOW_DAYS, 7);
  assert.equal(WINDOW_DAYS, 7);
  assert.equal(DESKTOP_STATS_WINDOW_DAYS, 14);

  // Default web window: last 1 week (7 days).
  const latest = resolveStatsWindow(today);
  assert.equal(latest.windowDays, 7);
  assert.equal(latest.fromISO, "2026-11-15");
  assert.equal(latest.endISO, "2026-11-21");
  assert.equal(latest.isLatest, true);
  assert.equal(latest.prevEndISO, "2026-11-14");
  assert.equal(latest.nextEndISO, null);

  // One window back (7 days): next snaps cleanly to "latest" (/stats).
  const prev1 = resolveStatsWindow(today, latest.prevEndISO);
  assert.equal(prev1.fromISO, "2026-11-08");
  assert.equal(prev1.endISO, "2026-11-14");
  assert.equal(prev1.isLatest, false);
  assert.equal(prev1.prevEndISO, "2026-11-07");
  assert.equal(prev1.nextEndISO, "latest");

  // Two windows back: next steps forward 7 days to prev1's end.
  const prev2 = resolveStatsWindow(today, prev1.prevEndISO);
  assert.equal(prev2.fromISO, "2026-11-01");
  assert.equal(prev2.endISO, "2026-11-07");
  assert.equal(prev2.nextEndISO, "2026-11-14");

  // Explicit 14-day window (2 weeks setting & desktop companion) steps by 14 days.
  const latest14 = resolveStatsWindow(today, null, DESKTOP_STATS_WINDOW_DAYS);
  assert.equal(latest14.windowDays, 14);
  assert.equal(latest14.fromISO, "2026-11-08");
  assert.equal(latest14.endISO, "2026-11-21");
  assert.equal(latest14.prevEndISO, "2026-11-07");

  const prev14 = resolveStatsWindow(today, latest14.prevEndISO, 14);
  assert.equal(prev14.fromISO, "2026-10-25");
  assert.equal(prev14.endISO, "2026-11-07");
  assert.equal(prev14.nextEndISO, "latest");

  const prev28 = resolveStatsWindow(today, prev14.prevEndISO, 14);
  assert.equal(prev28.fromISO, "2026-10-11");
  assert.equal(prev28.endISO, "2026-10-24");
  assert.equal(prev28.nextEndISO, "2026-11-07");

  // Future or invalid dates degrade quietly to the latest window.
  assert.equal(resolveStatsWindow(today, "2026-12-01").isLatest, true);
  assert.equal(resolveStatsWindow(today, "not-a-date").isLatest, true);

  // Normalization & labels for supported window sizes.
  assert.equal(normalizeStatsWindowDays(7), 7);
  assert.equal(normalizeStatsWindowDays(14), 14);
  assert.equal(normalizeStatsWindowDays(21), 21);
  assert.equal(normalizeStatsWindowDays(28), 28);
  assert.equal(normalizeStatsWindowDays(10), 7);
  assert.equal(normalizeStatsWindowDays(null), 7);

  assert.deepEqual(statsWindowLabels(7), {
    latest: "Last 1 week",
    prev: "Previous week",
    next: "Next week",
    period: "this week",
  });
  assert.deepEqual(statsWindowLabels(14), {
    latest: "Last 2 weeks",
    prev: "Previous 2 weeks",
    next: "Next 2 weeks",
    period: "these 2 weeks",
  });
  assert.deepEqual(statsWindowLabels(28), {
    latest: "Last 4 weeks",
    prev: "Previous 4 weeks",
    next: "Next 4 weeks",
    period: "these 4 weeks",
  });
});

check("first habit time picks the earliest check-off among selected items", () => {
  const day = mkStatsDay("2026-11-21", 6, 1800, {
    h1: {
      itemId: "h1",
      status: "done",
      completedAtMs: Date.parse("2026-11-21T04:30:00Z"),
      completedTime: "09:30",
    },
    "mind:meditate": {
      itemId: "mind:meditate",
      status: "done",
      completedAtMs: Date.parse("2026-11-21T02:15:00Z"),
      completedTime: "07:15",
    },
    "heart:gratitude": {
      itemId: "heart:gratitude",
      status: "done",
      completedAtMs: Date.parse("2026-11-21T16:45:00Z"),
      completedTime: "21:45",
    },
    h2: { itemId: "h2", status: "missed" },
  });

  // With all selected, Meditation (07:15) is the earliest.
  const all = summarizeDay(day, new Set(["h1", "h2", "mind:meditate", "heart:gratitude"]));
  assert.equal(all.firstTime, "07:15");
  assert.equal(all.firstItemId, "mind:meditate");

  // Excluding Meditation shifts the first habit to h1 (09:30).
  const withoutMed = summarizeDay(day, new Set(["h1", "h2", "heart:gratitude"]));
  assert.equal(withoutMed.firstTime, "09:30");
  assert.equal(withoutMed.firstItemId, "h1");

  // No completed items with timestamps returns null.
  const none = summarizeDay(day, new Set(["h2"]));
  assert.equal(none.firstTime, null);
  assert.equal(none.firstItemId, null);
});

console.log("\nmind & heart — assigned practice times");

check("meditation, WOOP, disputation, and recitation follow exact duration rules", () => {
  // Meditation uses exact time meditated.
  assert.equal(meditationPracticeSeconds(0), 0);
  assert.equal(meditationPracticeSeconds(745), 745);
  assert.equal(meditationPracticeSeconds(-10), 0);

  // WOOP and Disputation are 10 minutes static when completed that day.
  assert.equal(WOOP_SECONDS, 600);
  assert.equal(DISPUTATION_SECONDS, 600);
  assert.equal(woopPracticeSeconds(0), 0);
  assert.equal(woopPracticeSeconds(1), 600);
  assert.equal(woopPracticeSeconds(3), 600);
  assert.equal(disputationPracticeSeconds(0), 0);
  assert.equal(disputationPracticeSeconds(1), 600);
  assert.equal(disputationPracticeSeconds(2), 600);

  // Daily recitation is 5 minutes static when completed.
  assert.equal(RECITATION_SECONDS, 300);
  assert.equal(recitationPracticeSeconds(false), 0);
  assert.equal(recitationPracticeSeconds(true), 300);
});

check("every gratitude and du'a template maps to its template-specific duration", () => {
  // Every template in lib/practices.ts must return a positive duration.
  for (const tpl of GRATITUDE_TEMPLATES) {
    const dur = journalPracticeDuration("gratitude", tpl.id, []);
    assert.ok(dur.minutes >= 1 && dur.seconds === dur.minutes * 60, `gratitude:${tpl.id}`);
  }
  for (const tpl of DUA_TEMPLATES) {
    const dur = journalPracticeDuration("dua", tpl.id, []);
    assert.ok(dur.minutes >= 1 && dur.seconds === dur.minutes * 60, `dua:${tpl.id}`);
  }

  // Spot-check each Gratitude template.
  assert.equal(journalPracticeDuration("gratitude", "three-lenses", []).seconds, 4 * 60);
  assert.equal(journalPracticeDuration("gratitude", "what-went-well", []).seconds, 5 * 60);
  assert.equal(journalPracticeDuration("gratitude", "savour", []).seconds, 7 * 60);
  assert.equal(journalPracticeDuration("gratitude", "letter", []).seconds, 12 * 60);
  // Counted Gratitude template scales with how many items were written.
  const fiveThings = Array.from({ length: 5 }, (_, i) => ({
    key: `thing-${i + 1}:text`,
    step: `Good thing ${i + 1}`,
    label: "Good thing",
    text: `Item ${i + 1}`,
  }));
  const goodFive = journalPracticeDuration("gratitude", "good-things", fiveThings);
  assert.equal(goodFive.minutes, 3);
  assert.equal(goodFive.seconds, 180);
  assert.equal(goodFive.label, "Good things · 5");

  // Spot-check each Du'a template.
  assert.equal(journalPracticeDuration("dua", "shukr-then-ask", []).seconds, 2 * 60);
  assert.equal(journalPracticeDuration("dua", "two-worlds", []).seconds, 4 * 60);
  assert.equal(journalPracticeDuration("dua", "circles", []).seconds, 5 * 60);
  assert.equal(journalPracticeDuration("dua", "adab", []).seconds, 8 * 60);
  const eightDuas = Array.from({ length: 8 }, (_, i) => ({
    key: `dua-${i + 1}:text`,
    step: `Du'a ${i + 1}`,
    label: "Du'a",
    text: `Ask ${i + 1}`,
  }));
  const duaEight = journalPracticeDuration("dua", "n-duas", eightDuas);
  assert.equal(duaEight.minutes, 4);
  assert.equal(duaEight.seconds, 240);

  // Legacy entries with no stored template fall back to the default template.
  assert.equal(journalPracticeDuration("gratitude", null, []).seconds, 2 * 60);
  assert.equal(journalPracticeDuration("dua", null, []).seconds, 8 * 60);
});

check("brain dump duration stays within 1–10 minutes and reading assumes 10 min if unlogged", () => {
  assert.equal(BRAIN_DUMP_MIN_SECONDS, 60);
  assert.equal(BRAIN_DUMP_MAX_SECONDS, 600);
  assert.equal(BRAIN_DUMP_DEFAULT_SECONDS, 300);

  // Typed dumps clamp to 1..10 min.
  assert.equal(brainDumpEntrySeconds({ seconds: 25, paper: false }), 60, "clamps up to 1m");
  assert.equal(brainDumpEntrySeconds({ seconds: 240, paper: false }), 240, "keeps actual 4m");
  assert.equal(brainDumpEntrySeconds({ seconds: 900, paper: false }), 600, "caps at 10m");
  // Paper dumps keep logged 1..10m, or default to 5m for legacy 0s rows.
  assert.equal(brainDumpEntrySeconds({ seconds: 0, paper: true }), 300);
  assert.equal(brainDumpEntrySeconds({ seconds: 480, paper: true }), 480);
  assert.equal(
    brainDumpDaySeconds([
      { seconds: 300, paper: false },
      { seconds: 180, paper: true },
    ]),
    480,
  );

  // Reading uses logged minutes or assumes 10 minutes.
  assert.equal(READING_DEFAULT_SECONDS, 600);
  assert.deepEqual(readingEntryDuration({ minutes: 25 }), { seconds: 1500, assumed: false });
  assert.deepEqual(readingEntryDuration({ minutes: null }), { seconds: 600, assumed: true });
  assert.deepEqual(readingEntryDuration({ minutes: undefined }), { seconds: 600, assumed: true });
  assert.deepEqual(readingDayDuration([{ minutes: null }]), {
    seconds: 600,
    assumedCount: 1,
    allAssumed: true,
  });
  assert.deepEqual(readingDayDuration([{ minutes: 20 }, { minutes: null }]), {
    seconds: 1800,
    assumedCount: 1,
    allAssumed: false,
  });

  // Reading schema accepts optional minutes and rejects out-of-range values.
  const baseReading = {
    bookId: "cm1234567890abcdefgh",
    date: "2026-11-21",
    fromPage: "10",
    toPage: "25",
  };
  assert.equal(readingLogSchema.parse({ ...baseReading, minutes: "" }).minutes, undefined);
  assert.equal(readingLogSchema.parse({ ...baseReading, minutes: "30" }).minutes, 30);
  assert.equal(readingLogSchema.safeParse({ ...baseReading, minutes: "0" }).success, false);
  assert.equal(readingLogSchema.safeParse({ ...baseReading, minutes: "999" }).success, false);
  assert.equal(
    readingLogSchema.safeParse({ ...baseReading, toPage: "10", minutes: "15" }).success,
    true,
    "logging reading time on its own counts as a reading",
  );
});

check("mind & heart practice durations add directly into daily and window productive totals", () => {
  const selected = new Set([
    "h1",
    "mind:meditate",
    "mind:wishes",
    "mind:reading",
    "heart:recitation",
  ]);

  const day1 = mkStatsDay("2026-11-20", 5, 1800, {
    h1: { itemId: "h1", status: "done" },
    "mind:meditate": { itemId: "mind:meditate", status: "done", practiceSeconds: 600 },
    "mind:wishes": { itemId: "mind:wishes", status: "done", practiceSeconds: 600 },
    "mind:reading": {
      itemId: "mind:reading",
      status: "done",
      practiceSeconds: 600,
      practiceTimeAssumed: true,
    },
    "heart:recitation": { itemId: "heart:recitation", status: "done", practiceSeconds: 300 },
  });

  // Day 2 has 0 timer time, only Mind/Heart practice time (15m reading + 5m recitation = 20m).
  const day2 = mkStatsDay(
    "2026-11-21",
    6,
    0,
    {
      h1: { itemId: "h1", status: "open" },
      "mind:meditate": { itemId: "mind:meditate", status: "open" },
      "mind:wishes": { itemId: "mind:wishes", status: "open" },
      "mind:reading": { itemId: "mind:reading", status: "done", practiceSeconds: 900 },
      "heart:recitation": { itemId: "heart:recitation", status: "done", practiceSeconds: 300 },
    },
    { isToday: true },
  );

  const s1 = summarizeDay(day1, selected);
  assert.equal(s1.practiceSeconds, 2100);
  assert.equal(s1.totalProductiveSeconds, 3900);

  const s2 = summarizeDay(day2, selected);
  assert.equal(s2.practiceSeconds, 1200);
  assert.equal(s2.totalProductiveSeconds, 1200);

  const rollup = summarizeRange([day1, day2], selected);
  assert.equal(rollup.totalPracticeSeconds, 3300);
  assert.equal(rollup.totalProductiveSeconds, 5100);
  assert.equal(rollup.activeTimeDays, 2, "day with only Mind/Heart time still counts as tracked");
  assert.equal(rollup.avgProductiveSeconds, 2550);
  assert.equal(rollup.todayProductiveSeconds, 1200);
  assert.equal(rollup.todayPracticeSeconds, 1200);

  // Deselecting WOOP removes its 10 minutes from the day's total cleanly.
  const withoutWoop = new Set(["h1", "mind:meditate", "mind:reading", "heart:recitation"]);
  assert.equal(summarizeDay(day1, withoutWoop).totalProductiveSeconds, 3300);
});

console.log("\nbody scenes — schedule-aware tending for exercises & fasting");

check("rest / off-schedule days hold a scene steady (0) while bonus days add +1", () => {
  // step(level, done, scheduled)
  assert.equal(tendStep(4, false, false), 4, "skipping a rest day costs 0");
  assert.equal(tendStep(4, true, false), 5, "doing a bonus day still adds +1");
  assert.equal(tendStep(4, false, true), 3, "missing a scheduled day costs -1");
  assert.equal(tendStep(4, true, true), 5, "keeping a scheduled day adds +1");
  assert.equal(tendStep(TEND_DAYS, true, false), TEND_DAYS, "capped at sixty");
  assert.equal(tendStep(14, true, false), 15, "fourteen is no longer the top");

  // Mon/Wed/Fri schedule (1, 3, 5) over 2+ weeks:
  // 2026-11-09 (Mon) .. 2026-11-22 (Sun — rest day!).
  const mwf = scheduledByWeekdays([1, 3, 5]);
  const label = (d: Date) => d.toISOString().slice(5, 10);
  // Done on Mon 9, Wed 11, Fri 13, Mon 16, (missed Wed 18!), Fri 20.
  const history = historySince(
    "2026-11-22",
    ["2026-11-09", "2026-11-11", "2026-11-13", "2026-11-16", "2026-11-20"],
    label,
    mwf,
  );
  // Mon 9 (+1=1), Tue rest (1), Wed 11 (+1=2), Thu rest (2), Fri 13 (+1=3),
  // Sat/Sun rest (3), Mon 16 (+1=4), Tue rest (4), Wed 18 MISSED (-1=3),
  // Thu rest (3), Fri 20 (+1=4), Sat 21 rest (4), Sun 22 today rest (4).
  const t = tend(history);
  assert.equal(t.level, 4);
  assert.equal(t.today, false);
  assert.equal(t.todayScheduled, false);
  assert.equal(t.ifSkipped, 4, "rest day today will not deduct tomorrow");
  assert.equal(t.ifDone, 5, "bonus workout today still adds +1");

  // Caption on a rest day reassures instead of nagging.
  const restCap = sceneCaption(SCENES.exercises, t);
  assert.equal(restCap.title, "Stage 4 of 60");
  assert.match(restCap.line, /Rest day/);

  // Bonus workout on Sunday rest day raises level from 4 -> 5!
  const withBonus = tend(
    historySince(
      "2026-11-22",
      ["2026-11-09", "2026-11-11", "2026-11-13", "2026-11-16", "2026-11-20", "2026-11-22"],
      label,
      mwf,
    ),
  );
  assert.equal(withBonus.level, 5);
  assert.equal(withBonus.today, true);
  assert.equal(sceneCaption(SCENES.exercises, withBonus).line, "Today brought the waterfall, flowing.");
});

check("fasting schedule, done-day bucketing, and body scene settings validate cleanly", () => {
  assert.deepEqual(normalizeFastDays([]), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(normalizeFastDays([4, 1, 4, 9]), [1, 4]);
  assert.equal(describeFastDays([0, 1, 2, 3, 4, 5, 6]), "Every day");
  assert.equal(describeFastDays([1, 4]), "Mon & Thu");
  assert.equal(describeFastDays([1, 2, 3, 4, 5]), "Weekdays");

  const tz = "Asia/Karachi"; // UTC+5
  const now = new Date("2026-11-22T12:00:00Z"); // 17:00 PKT on Sun 22 Nov
  const fasts = [
    // Completed fast ending Thu 19 Nov 12:15 PKT -> counts 2026-11-19.
    {
      id: "f1",
      startedAt: new Date("2026-11-18T15:00:00Z"),
      endedAt: new Date("2026-11-19T07:15:00Z"),
      targetMinutes: 960,
    },
    // Short ended fast on Mon 16 Nov -> still counts ("a shorter fast is still a fast").
    {
      id: "f2",
      startedAt: new Date("2026-11-16T01:00:00Z"),
      endedAt: new Date("2026-11-16T08:00:00Z"),
      targetMinutes: 960,
    },
    // Open fast started only 2h ago (target 16h) -> does NOT count today yet.
    {
      id: "f3",
      startedAt: new Date("2026-11-22T10:00:00Z"),
      endedAt: null,
      targetMinutes: 960,
    },
    // Future Suhoor intention for tomorrow -> does NOT count.
    {
      id: "f4",
      startedAt: new Date("2026-11-23T00:15:00Z"),
      endedAt: null,
      targetMinutes: 720,
    },
  ];
  assert.deepEqual(fastDoneDays(fasts, tz, now), ["2026-11-16", "2026-11-19"]);

  // An open fast that HAS reached its goal counts today immediately.
  const reachedOpen = [
    ...fasts.slice(0, 2),
    {
      id: "f5",
      startedAt: new Date("2026-11-21T19:00:00Z"),
      endedAt: null,
      targetMinutes: 960, // 17h elapsed >= 16h target
    },
  ];
  assert.deepEqual(fastDoneDays(reachedOpen, tz, now), [
    "2026-11-16",
    "2026-11-19",
    "2026-11-22",
  ]);

  // Mon & Thu schedule: Mon 16 done (+1), Tue/Wed rest (1), Thu 19 done (+1=2),
  // Fri/Sat/Sun rest (2).
  const sunnah = tend(
    historySince(
      "2026-11-22",
      ["2026-11-16", "2026-11-19"],
      (d) => d.toISOString().slice(5, 10),
      scheduledByWeekdays([1, 4]),
    ),
  );
  assert.equal(sunnah.level, 2);
  assert.equal(sunnah.todayScheduled, false);
  assert.match(sceneCaption(SCENES.fasting, sunnah).line, /Off-schedule day/);

  // Schemas accept new scene switches, fastDaysOfWeek, and exercise checkoffs.
  const planParsed = fastPlanSchema.parse({
    kind: "ISLAMIC",
    eatStart: "720",
    eatEnd: "1200",
    daysOfWeek: "4,1",
  });
  assert.deepEqual(planParsed.daysOfWeek, [1, 4]);
  assert.equal(
    fastPlanSchema.safeParse({ kind: "INTERMITTENT", eatStart: "720", eatEnd: "1200", daysOfWeek: "" }).success,
    false,
    "at least one fasting day required when supplied",
  );
  assert.equal(
    exerciseCheckoffSchema.safeParse({ exerciseId: "cm1234567890abcdefgh" }).success,
    true,
  );
  const s = settingsSchema.parse({
    timezone: "Asia/Karachi",
    weekStart: "1",
    pomodoroMinutes: "25",
    shortBreakMinutes: "5",
    longBreakMinutes: "15",
    longBreakEvery: "4",
    bodyExercisesSceneEnabled: false,
    bodyFastingSceneEnabled: true,
    fastDaysOfWeek: "1,4",
  });
  assert.equal(s.bodyExercisesSceneEnabled, false);
  assert.equal(s.bodyFastingSceneEnabled, true);
  assert.equal(s.endingSummaryEnabled, false, "endingSummaryEnabled defaults to false");
  assert.deepEqual(s.fastDaysOfWeek, [1, 4]);
});

console.log("\npractice schedules — weekdays, alternating breaks, and stats");

check("a stored schedule reads back cleaned, and anything mangled means every day", () => {
  assert.deepEqual(normalizeSchedule(null), EVERY_DAY_SCHEDULE);
  assert.deepEqual(normalizeSchedule("nonsense"), EVERY_DAY_SCHEDULE);
  assert.deepEqual(normalizeSchedule({ mode: "weekdays", daysOfWeek: [5, 1, 1, 9, 3] }), {
    mode: "weekdays",
    daysOfWeek: [1, 3, 5],
  });
  assert.deepEqual(normalizeSchedule({ mode: "weekdays", daysOfWeek: [] }), EVERY_DAY_SCHEDULE);
  assert.deepEqual(normalizeSchedule({ mode: "alternating", anchor: "2026-11-16" }), {
    mode: "alternating",
    anchor: "2026-11-16",
  });
  assert.deepEqual(normalizeSchedule({ mode: "alternating", anchor: "not-a-date" }), EVERY_DAY_SCHEDULE);
  assert.deepEqual(normalizeSchedule({ mode: "whenever", daysOfWeek: [1] }), EVERY_DAY_SCHEDULE);
  // A bare days list (no mode) still reads, for rows written before modes.
  assert.deepEqual(normalizeSchedule({ daysOfWeek: [2, 4] }), {
    mode: "weekdays",
    daysOfWeek: [2, 4],
  });
  // The routine-days helper: no routine yet schedules nothing at all.
  assert.deepEqual(weekdaysSchedule([]), { mode: "weekdays", daysOfWeek: [] });
  assert.deepEqual(weekdaysSchedule([6, 0, 6]), { mode: "weekdays", daysOfWeek: [0, 6] });
});

check("weekday schedules practice on picked days and break on the rest", () => {
  const mwf: PracticeSchedule = { mode: "weekdays", daysOfWeek: [1, 3, 5] };
  // 2026-11-16 is a Monday; 17 Tue, 18 Wed, 19 Thu, 20 Fri, 21 Sat, 22 Sun.
  assert.equal(isScheduledOn(mwf, parseLocalDate("2026-11-16")!), true);
  assert.equal(isScheduledOn(mwf, parseLocalDate("2026-11-17")!), false);
  assert.equal(isScheduledOn(mwf, parseLocalDate("2026-11-18")!), true);
  assert.equal(isScheduledOn(mwf, parseLocalDate("2026-11-19")!), false);
  assert.equal(isScheduledOn(mwf, parseLocalDate("2026-11-20")!), true);
  assert.equal(isScheduledOn(mwf, parseLocalDate("2026-11-22")!), false);
  assert.equal(isScheduledOnISO(mwf, "2026-11-16"), true);
  assert.equal(isScheduledOnISO(mwf, "junk"), true, "a bad day never unschedules");
  assert.equal(describeSchedule(mwf), "Mon, Wed, Fri");
  assert.equal(describeSchedule(EVERY_DAY_SCHEDULE), "Every day");
  assert.equal(describeSchedule({ mode: "weekdays", daysOfWeek: [1, 2, 3, 4, 5] }), "Weekdays");
  assert.equal(describeSchedule({ mode: "weekdays", daysOfWeek: [0, 6] }), "Weekends");
  assert.equal(describeSchedule({ mode: "alternating", anchor: "2026-11-16" }), "Every other day");
  // The picker runs Monday first, Sunday last, values untouched.
  assert.deepEqual(WEEKDAYS_MON_FIRST.map((d) => d.value), [1, 2, 3, 4, 5, 6, 0]);
});

check("alternating parity runs both ways from the anchor — start today or tomorrow", () => {
  // Anchor Monday 16 Nov: on Mon/Wed/Fri…, off Tue/Thu/Sat…, and backwards
  // every other day too (Sun 15 is the break before it, Sat 14 on).
  const alt: PracticeSchedule = { mode: "alternating", anchor: "2026-11-16" };
  assert.equal(isScheduledOn(alt, parseLocalDate("2026-11-16")!), true, "the anchor day itself");
  assert.equal(isScheduledOn(alt, parseLocalDate("2026-11-17")!), false, "the break after it");
  assert.equal(isScheduledOn(alt, parseLocalDate("2026-11-18")!), true);
  assert.equal(isScheduledOn(alt, parseLocalDate("2026-11-21")!), false);
  assert.equal(isScheduledOn(alt, parseLocalDate("2026-11-22")!), true);
  assert.equal(isScheduledOn(alt, parseLocalDate("2026-11-15")!), false, "parity runs backwards");
  assert.equal(isScheduledOn(alt, parseLocalDate("2026-11-14")!), true);

  // "Starts tomorrow" from Sunday 22 Nov: today is the break, Monday is on.
  const fromToday = choiceToSchedule(
    { mode: "alternating", daysOfWeek: [], startOffset: 1 },
    "2026-11-22",
  );
  assert.deepEqual(fromToday, { mode: "alternating", anchor: "2026-11-23" });
  assert.equal(isScheduledOn(fromToday, parseLocalDate("2026-11-22")!), false);
  assert.equal(isScheduledOn(fromToday, parseLocalDate("2026-11-23")!), true);

  // The choice a stored run opens on preserves its parity today.
  assert.equal(scheduleToChoice(alt, "2026-11-22").startOffset, 0, "today is on the run");
  assert.equal(scheduleToChoice(alt, "2026-11-21").startOffset, 1, "today is its break");
  assert.deepEqual(scheduleToChoice({ mode: "weekdays", daysOfWeek: [1, 3, 5] }, "2026-11-22"), {
    mode: "weekdays",
    daysOfWeek: [1, 3, 5],
    startOffset: 0,
  });

  // The preview lists the next practice days, break first when tomorrow-start.
  assert.deepEqual(nextScheduledDays(alt, "2026-11-22", 4), [
    "2026-11-22",
    "2026-11-24",
    "2026-11-26",
    "2026-11-28",
  ]);
  assert.deepEqual(nextScheduledDays(fromToday, "2026-11-22", 2), ["2026-11-23", "2026-11-25"]);
});

check("break days hold a scene steady in tend(), and practicing anyway still counts", () => {
  const label = (d: Date) => d.toISOString().slice(5, 10);
  const alt: PracticeSchedule = { mode: "alternating", anchor: "2026-11-16" };
  // On the run Mon 16, Wed 18, Fri 20, Sun 22 (today); breaks in between.
  const history = historySince(
    "2026-11-22",
    ["2026-11-16", "2026-11-18", "2026-11-20"],
    label,
    schedulePredicate(alt),
  );
  const t = tend(history);
  assert.equal(t.level, 3, "three kept days; the breaks between cost nothing");
  assert.equal(t.todayScheduled, true, "today is a scheduled (on) day");
  assert.equal(t.ifSkipped, 2, "missing today's scheduled practice would cost one");

  // The day after an on-day is a break: skipping it holds, doing it adds.
  const onBreak = tend(historySince("2026-11-23", ["2026-11-16", "2026-11-18", "2026-11-20", "2026-11-22"], label, schedulePredicate(alt)));
  assert.equal(onBreak.level, 4);
  assert.equal(onBreak.todayScheduled, false, "Mon 23 is the break");
  assert.equal(onBreak.ifSkipped, 4, "a break skipped holds steady");
  assert.equal(onBreak.ifDone, 5, "a break practiced anyway still adds");

  // Weekday schedules behave the same way through historySince.
  const mwf: PracticeSchedule = { mode: "weekdays", daysOfWeek: [1, 3, 5] };
  const tuesday = tend(historySince("2026-11-17", ["2026-11-16"], label, schedulePredicate(mwf)));
  assert.equal(tuesday.todayScheduled, false);
  assert.equal(tuesday.ifSkipped, 1, "Tuesday is not owed for a Mon/Wed/Fri practice");
});

check("practiceSchedule(user, …) folds fasting's columns and each JSON column", () => {
  const base = {
    mindBrainDumpSchedule: { mode: "weekdays", daysOfWeek: [2, 4] },
    mindJournalSchedule: null,
    mindMeditationSchedule: null,
    mindReadingSchedule: null,
    mindWoopSchedule: null,
    mindDisputationSchedule: null,
    mindMantraSchedule: null,
    mindGratitudeSchedule: null,
    mindDuaSchedule: null,
    heartRecitationSchedule: { mode: "alternating", anchor: "2026-11-16" },
    skillDevelopmentSchedule: { mode: "weekdays", daysOfWeek: [1, 3, 5] },
    skillFrogSchedule: { mode: "alternating", anchor: "2026-11-17" },
    fastScheduleMode: "weekdays",
    fastAlternatingAnchor: null,
    fastDaysOfWeek: [1, 4],
  } as Parameters<typeof practiceSchedule>[0];
  assert.deepEqual(practiceSchedule(base, "braindump"), {
    mode: "weekdays",
    daysOfWeek: [2, 4],
  });
  assert.deepEqual(practiceSchedule(base, "gratitude"), EVERY_DAY_SCHEDULE);
  assert.deepEqual(practiceSchedule(base, "recitation"), {
    mode: "alternating",
    anchor: "2026-11-16",
  });
  assert.deepEqual(practiceSchedule(base, "development"), {
    mode: "weekdays",
    daysOfWeek: [1, 3, 5],
  });
  assert.deepEqual(practiceSchedule(base, "frog"), {
    mode: "alternating",
    anchor: "2026-11-17",
  });
  assert.deepEqual(practiceSchedule(base, "fasting"), {
    mode: "weekdays",
    daysOfWeek: [1, 4],
  });
  const altFasting = {
    ...base,
    fastScheduleMode: "alternating",
    fastAlternatingAnchor: "2026-11-23",
  } as typeof base;
  assert.deepEqual(practiceSchedule(altFasting, "fasting"), {
    mode: "alternating",
    anchor: "2026-11-23",
  });
});

check("settings accepts schedule choices and rejects a dayless weekday pick", () => {
  const base = {
    timezone: "Asia/Karachi",
    weekStart: "1",
    pomodoroMinutes: "25",
    shortBreakMinutes: "5",
    longBreakMinutes: "15",
    longBreakEvery: "4",
  };
  const withSchedules = settingsSchema.parse({
    ...base,
    mindMeditationSchedule: JSON.stringify({ mode: "weekdays", daysOfWeek: [5, 1, 3] }),
    mindReadingSchedule: JSON.stringify({ mode: "alternating", startOffset: 1 }),
    heartRecitationSchedule: JSON.stringify({ mode: "alternating", startOffset: 0 }),
    fastScheduleMode: "alternating",
    fastScheduleStartOffset: "1",
    bodyExercisesScheduleMode: "alternating",
    bodyExercisesScheduleStartOffset: "0",
  });
  assert.deepEqual(withSchedules.mindMeditationSchedule, {
    mode: "weekdays",
    daysOfWeek: [1, 3, 5],
    startOffset: 0,
  });
  assert.deepEqual(withSchedules.mindReadingSchedule, {
    mode: "alternating",
    daysOfWeek: [],
    startOffset: 1,
  });
  assert.equal(withSchedules.fastScheduleMode, "alternating");
  assert.equal(withSchedules.bodyExercisesScheduleMode, "alternating");

  // Absent schedules stay absent — a practice that wasn't rendered keeps its own.
  const bare = settingsSchema.parse(base);
  assert.equal(bare.mindMeditationSchedule, undefined);
  assert.equal(bare.fastScheduleMode, "weekdays");

  assert.equal(
    settingsSchema.safeParse({
      ...base,
      mindMeditationSchedule: JSON.stringify({ mode: "weekdays", daysOfWeek: [] }),
    }).success,
    false,
    "pick at least one day",
  );
  assert.equal(
    settingsSchema.safeParse({
      ...base,
      mindMeditationSchedule: "not json",
    }).success,
    false,
  );
});

check("resolveDayTabs separates active today from off-day practices and honors deep links", () => {
  const enabled = ["braindump", "meditate", "reading", "wishes"] as const;
  const activeSet = new Set(["meditate", "wishes"]);
  const bare = resolveDayTabs(enabled, (tab) => activeSet.has(tab), undefined);
  assert.deepEqual(bare.activeTabs, ["meditate", "wishes"]);
  assert.deepEqual(bare.offDayTabs, ["braindump", "reading"]);
  assert.equal(bare.initialTab, "meditate");

  // Direct link to an enabled off-day tab is honored (e.g. book back-link).
  const deep = resolveDayTabs(enabled, (tab) => activeSet.has(tab), "reading");
  assert.equal(deep.initialTab, "reading");

  // Unknown or disabled tab falls back to first active tab.
  const unknown = resolveDayTabs(enabled, (tab) => activeSet.has(tab), "mantra");
  assert.equal(unknown.initialTab, "meditate");

  // Full rest day: bare URL lands on null (rest-day view), deep link still opens.
  const rest = resolveDayTabs(enabled, () => false, undefined);
  assert.deepEqual(rest.activeTabs, []);
  assert.deepEqual(rest.offDayTabs, ["braindump", "meditate", "reading", "wishes"]);
  assert.equal(rest.initialTab, null);
  const restDeep = resolveDayTabs(enabled, () => false, "braindump");
  assert.equal(restDeep.initialTab, "braindump");
});

check("partitionDayItems hides inactive Mind, Heart, and Habit items while preserving active and bonus", () => {
  const items = [
    { id: "mind:braindump", group: "mind" as const, title: "Brain dump", scheduleLabel: "Mon, Wed" },
    { id: "mind:meditate", group: "mind" as const, title: "Meditation", scheduleLabel: "Every other day" },
    { id: "mind:reading", group: "mind" as const, title: "Reading", scheduleLabel: "Sun" },
    { id: "mind:wishes", group: "mind" as const, title: "WOOP", scheduleLabel: "Tue" },
  ];
  const dayItems = {
    "mind:braindump": { itemId: "mind:braindump", status: "done" as const },
    "mind:meditate": { itemId: "mind:meditate", status: "open" as const },
    "mind:reading": { itemId: "mind:reading", status: "bonus" as const },
    "mind:wishes": { itemId: "mind:wishes", status: "inactive" as const },
  };
  const partitioned = partitionDayItems(items, dayItems);
  assert.deepEqual(
    partitioned.active.map((i) => i.id),
    ["mind:braindump", "mind:meditate"],
  );
  assert.deepEqual(
    partitioned.bonus.map((i) => i.id),
    ["mind:reading"],
  );
  assert.deepEqual(
    partitioned.inactive.map((i) => i.id),
    ["mind:wishes"],
  );
});

check("exercises alternating anchor stays pinned across days rather than shifting with today", () => {
  const anchorToday = encodeExercisesAnchor("2026-12-14", 0);
  const schedule = exercisesSchedule(
    { bodyExercisesScheduleMode: "alternating", bodyExercisesScheduleStartOffset: anchorToday },
    [1, 3, 5],
  );
  assert.equal(schedule.mode, "alternating");
  assert.equal(isScheduledOnISO(schedule, "2026-12-14"), true);
  assert.equal(isScheduledOnISO(schedule, "2026-12-15"), false);
  assert.equal(isScheduledOnISO(schedule, "2026-12-16"), true);

  const anchorTomorrow = encodeExercisesAnchor("2026-12-14", 1);
  const tomorrowSchedule = exercisesSchedule(
    { bodyExercisesScheduleMode: "alternating", bodyExercisesScheduleStartOffset: anchorTomorrow },
    [1, 3, 5],
  );
  assert.equal(isScheduledOnISO(tomorrowSchedule, "2026-12-14"), false);
  assert.equal(isScheduledOnISO(tomorrowSchedule, "2026-12-15"), true);
  assert.equal(isScheduledOnISO(tomorrowSchedule, "2026-12-16"), false);

  // Legacy 0/1 stored offsets still alternate reliably across consecutive days.
  const legacy = exercisesSchedule(
    { bodyExercisesScheduleMode: "alternating", bodyExercisesScheduleStartOffset: 0 },
    [],
  );
  assert.notEqual(
    isScheduledOnISO(legacy, "2026-12-14"),
    isScheduledOnISO(legacy, "2026-12-15"),
  );

  assert.equal(BODY_EXERCISES_ITEM_ID, "body:exercises");
  assert.equal(
    trackableItemHref({ id: BODY_EXERCISES_ITEM_ID, group: "body" }),
    "/body?tab=exercises",
  );
});

check("skills schedules, stats IDs, deep links, and settings validation work end-to-end", () => {
  assert.deepEqual(enabledSkillTabs({ development: true, frog: false }), ["development"]);
  assert.deepEqual(enabledSkillTabs({ development: false, frog: false }), []);
  assert.deepEqual(
    enabledSkillBoardTabs({ development: true, frog: false, cooking: true }),
    ["development", "cooking"],
  );
  assert.deepEqual(
    enabledSkillBoardTabs({ development: false, frog: false, cooking: true }),
    ["cooking"],
  );
  assert.equal(skillItemId("development"), "skills:development");
  assert.equal(skillItemId("frog"), "skills:frog");
  assert.equal(SKILL_PRACTICE_LABELS.development, "Development");
  assert.equal(SKILL_PRACTICE_LABELS.frog, "Eating the Frog");
  assert.equal(
    trackableItemHref({ id: skillItemId("development"), group: "skills" }),
    "/skills?tab=development",
  );
  assert.equal(
    trackableItemHref({ id: skillItemId("frog"), group: "skills" }),
    "/skills?tab=frog",
  );

  const parsed = settingsSchema.parse({
    timezone: "Asia/Karachi",
    weekStart: "1",
    pomodoroMinutes: "25",
    shortBreakMinutes: "5",
    longBreakMinutes: "15",
    longBreakEvery: "4",
    skillDevelopmentEnabled: true,
    skillDevelopmentSchedule: JSON.stringify({ mode: "weekdays", daysOfWeek: [1, 3, 5] }),
    skillFrogEnabled: true,
    skillFrogSchedule: JSON.stringify({ mode: "alternating", startOffset: 1 }),
  });
  assert.equal(parsed.skillDevelopmentEnabled, true);
  assert.deepEqual(parsed.skillDevelopmentSchedule, {
    mode: "weekdays",
    daysOfWeek: [1, 3, 5],
    startOffset: 0,
  });
  assert.equal(parsed.skillFrogEnabled, true);
  assert.deepEqual(parsed.skillFrogSchedule, {
    mode: "alternating",
    daysOfWeek: [],
    startOffset: 1,
  });
});

console.log("\nending summary — close flow, averages, and validation");

check("close ritual inserts ending summary first only when toggled on", () => {
  assert.deepEqual(closeSteps(false), ["one-thing", "worry", "handoff"]);
  assert.deepEqual(closeSteps(true), ["summary", "one-thing", "worry", "handoff"]);

  // Off: deep-linking to summary gracefully starts at one-thing.
  assert.equal(parseCloseStep("summary", false), "one-thing");
  assert.equal(parseCloseStep(undefined, false), "one-thing");

  // On: starts at summary and advances straight to one-thing -> worry -> handoff.
  assert.equal(parseCloseStep(undefined, true), "summary");
  assert.equal(parseCloseStep("summary", true), "summary");
  assert.equal(nextCloseStep("summary", true), "one-thing");
  assert.equal(nextCloseStep("one-thing", true), "worry");
  assert.equal(nextCloseStep("worry", true), "handoff");
  assert.equal(nextCloseStep("handoff", true), null);
  // Frogs chosen on the day: the close skips tomorrow's frogs.
  assert.deepEqual(closeSteps(false, false), ["worry", "handoff"]);
  assert.deepEqual(closeSteps(true, false), ["summary", "worry", "handoff"]);
  assert.equal(nextCloseStep("summary", true, false), "worry");
  assert.equal(parseCloseStep("one-thing", false, false), "worry", "a stale link lands on the first step there is");
});

check("ending summary compares today fairly against monthly and weekday averages", () => {
  const selected = new Set(["h1", "h2", "mind:meditate", ENDING_SUMMARY_ITEM_ID]);

  // Lookback leading up to Sunday 2026-11-22:
  // - Empty days before first active day (2026-11-01) must NOT dilute averages.
  // - Two prior Sundays (2026-11-08 and 2026-11-15) + one Saturday (2026-11-21).
  // - Today (2026-11-22) has 3/3 of non-summary habits done, 2h 30m (9000s) total,
  //   with ENDING_SUMMARY_ITEM_ID still "open" — must NOT penalize today before save!
  const days = [
    mkStatsDay("2026-11-01", 0, 0, {
      h1: { itemId: "h1", status: "missed" },
      h2: { itemId: "h2", status: "missed" },
      "mind:meditate": { itemId: "mind:meditate", status: "missed" },
      [ENDING_SUMMARY_ITEM_ID]: { itemId: ENDING_SUMMARY_ITEM_ID, status: "missed" },
    }),
    // First active day: Sun Nov 8 -> 1/3 habits (33%), 1h (3600s)
    mkStatsDay("2026-11-08", 0, 3000, {
      h1: { itemId: "h1", status: "done" },
      h2: { itemId: "h2", status: "missed" },
      "mind:meditate": { itemId: "mind:meditate", status: "done", practiceSeconds: 600 },
      [ENDING_SUMMARY_ITEM_ID]: { itemId: ENDING_SUMMARY_ITEM_ID, status: "done", practiceSeconds: 300 },
    }),
    // Sun Nov 15 -> 1/3 habits (33%), 1h (3600s)
    mkStatsDay("2026-11-15", 0, 3600, {
      h1: { itemId: "h1", status: "done" },
      h2: { itemId: "h2", status: "missed" },
      "mind:meditate": { itemId: "mind:meditate", status: "missed" },
      [ENDING_SUMMARY_ITEM_ID]: { itemId: ENDING_SUMMARY_ITEM_ID, status: "missed" },
    }),
    // Sat Nov 21 -> 3/3 habits (100%), 3h (10800s)
    mkStatsDay("2026-11-21", 6, 9600, {
      h1: { itemId: "h1", status: "done" },
      h2: { itemId: "h2", status: "done" },
      "mind:meditate": { itemId: "mind:meditate", status: "done", practiceSeconds: 1200 },
      [ENDING_SUMMARY_ITEM_ID]: { itemId: ENDING_SUMMARY_ITEM_ID, status: "done", practiceSeconds: 300 },
    }),
    // Today: Sun Nov 22 -> 3/3 habits (100%), 2h 30m (8400 focus + 600 meditate = 9000s)
    mkStatsDay(
      "2026-11-22",
      0,
      8400,
      {
        h1: { itemId: "h1", status: "done" },
        h2: { itemId: "h2", status: "done" },
        "mind:meditate": { itemId: "mind:meditate", status: "done", practiceSeconds: 600 },
        [ENDING_SUMMARY_ITEM_ID]: { itemId: ENDING_SUMMARY_ITEM_ID, status: "open" },
      },
      { isToday: true },
    ),
  ];

  const cmp = computeEndingSummaryComparison(days, selected, "2026-11-22");
  assert.equal(cmp.today.weekdayName, "Sunday");
  assert.equal(cmp.today.habitsDone, 3);
  assert.equal(cmp.today.habitsActive, 3, "ending summary itself does not penalize today on /close");
  assert.equal(cmp.today.habitsPercent, 100);
  assert.equal(cmp.today.productiveSeconds, 9000);
  assert.equal(cmp.today.practiceSeconds, 600);

  // Monthly baseline excludes empty Nov 1 and today Nov 22 -> 3 days (Nov 8, Nov 15, Nov 21):
  // done = 2 + 1 + 3 = 6 out of 9 active => 67%, avg done = 2.0/day
  // time = (3600 + 3600 + 10800) / 3 = 6000s (1h 40m)
  assert.equal(cmp.monthAvg.sampleDays, 3);
  assert.equal(cmp.monthAvg.avgHabitsPercent, 67);
  assert.equal(cmp.monthAvg.avgHabitsDone, 2);
  assert.equal(cmp.monthAvg.avgProductiveSeconds, 6000);
  assert.equal(cmp.deltas.vsMonthPercent, 33);
  assert.equal(cmp.deltas.vsMonthSeconds, 3000);

  // Sunday baseline -> 2 prior Sundays (Nov 8 and Nov 15):
  // done = 2 + 1 = 3 out of 6 active => 50%, avg done = 1.5/day
  // time = (3600 + 3600) / 2 = 3600s (1h)
  assert.equal(cmp.weekdayAvg.sampleDays, 2);
  assert.equal(cmp.weekdayAvg.avgHabitsPercent, 50);
  assert.equal(cmp.weekdayAvg.avgHabitsDone, 1.5);
  assert.equal(cmp.weekdayAvg.avgProductiveSeconds, 3600);
  assert.equal(cmp.deltas.vsWeekdayPercent, 50);
  assert.equal(cmp.deltas.vsWeekdaySeconds, 5400);

  // Delta formatting stays calm and clear.
  assert.equal(formatDeltaPercent(33), "+33%");
  assert.equal(formatDeltaPercent(-8), "-8%");
  assert.equal(formatDeltaPercent(0), "On avg");
  assert.equal(formatDeltaDuration(3000), "+50m");
  assert.equal(formatDeltaDuration(-5400), "-1h 30m");
  assert.equal(formatDeltaDuration(30), "On avg");

  // Brand-new user with no prior active days gets clean empty baselines.
  const firstDayOnly = computeEndingSummaryComparison(
    [days[4]],
    selected,
    "2026-11-22",
  );
  assert.equal(firstDayOnly.monthAvg.sampleDays, 0);
  assert.equal(firstDayOnly.weekdayAvg.sampleDays, 0);
  assert.equal(firstDayOnly.deltas.vsMonthPercent, null);
  assert.equal(firstDayOnly.deltas.vsMonthSeconds, null);
});

check("ending summary notes helpers and validation treat all reflection fields as optional", () => {
  assert.equal(hasEndingSummaryNotes({ keepDoing: null, tryTomorrow: null, avoid: null }), false);
  assert.equal(hasEndingSummaryNotes({ keepDoing: "   ", tryTomorrow: "", avoid: null }), false);
  assert.equal(hasEndingSummaryNotes({ keepDoing: "Morning walk first", tryTomorrow: null, avoid: null }), true);
  assert.equal(countEndingSummaryNotes({ keepDoing: "Walk", tryTomorrow: "Phone outside", avoid: "" }), 2);

  // Empty form still passes so reviewing the day counts as the habit even without notes.
  const emptyParsed = endingSummarySchema.parse({
    keepDoing: "",
    tryTomorrow: "   ",
    avoid: "",
    habitsDone: "5",
    habitsTotal: "6",
    productiveSeconds: "7200",
  });
  assert.equal(emptyParsed.keepDoing, undefined);
  assert.equal(emptyParsed.tryTomorrow, undefined);
  assert.equal(emptyParsed.avoid, undefined);
  assert.equal(emptyParsed.habitsDone, 5);
  assert.equal(emptyParsed.habitsTotal, 6);
  assert.equal(emptyParsed.productiveSeconds, 7200);

  // Settings schema enables endingSummaryEnabled when checked, and validates statsWindowDays.
  const enabledSettings = settingsSchema.parse({
    timezone: "Asia/Karachi",
    weekStart: "1",
    pomodoroMinutes: "25",
    shortBreakMinutes: "5",
    longBreakMinutes: "15",
    longBreakEvery: "4",
    endingSummaryEnabled: true,
  });
  assert.equal(enabledSettings.endingSummaryEnabled, true);
  assert.equal(enabledSettings.statsWindowDays, 7, "statsWindowDays defaults to 7 (1 week)");

  const twoWeekSettings = settingsSchema.parse({
    timezone: "Asia/Karachi",
    weekStart: "1",
    pomodoroMinutes: "25",
    shortBreakMinutes: "5",
    longBreakMinutes: "15",
    longBreakEvery: "4",
    statsWindowDays: "14",
  });
  assert.equal(twoWeekSettings.statsWindowDays, 14);
  assert.equal(
    settingsSchema.safeParse({
      timezone: "Asia/Karachi",
      weekStart: "1",
      pomodoroMinutes: "25",
      shortBreakMinutes: "5",
      longBreakMinutes: "15",
      longBreakEvery: "4",
      statsWindowDays: "10",
    }).success,
    false,
    "unsupported statsWindowDays value rejected",
  );
});

check("close lists only still-open selected habits with deep links and parses missed reasons", () => {
  const catalog = [
    { id: "h1", group: "habit" as const, title: "Morning walk", scheduleLabel: "Every day" },
    { id: "h2", group: "habit" as const, title: "Read", scheduleLabel: "Mon, Wed" },
    { id: "h3", group: "habit" as const, title: "Stretch", scheduleLabel: "Every day" },
    { id: ENDING_SUMMARY_ITEM_ID, group: "habit" as const, title: "Ending summary", scheduleLabel: "Every evening" },
    { id: "mind:meditate", group: "mind" as const, title: "Meditation", scheduleLabel: "Mind" },
    { id: "heart:gratitude", group: "heart" as const, title: "Gratitude", scheduleLabel: "Heart" },
  ];

  const today = mkStatsDay(
    "2026-11-22",
    0,
    0,
    {
      h1: { itemId: "h1", status: "done" },
      h2: { itemId: "h2", status: "inactive" }, // off-day -> must not show as open
      h3: { itemId: "h3", status: "open" },
      [ENDING_SUMMARY_ITEM_ID]: { itemId: ENDING_SUMMARY_ITEM_ID, status: "open" },
      "mind:meditate": { itemId: "mind:meditate", status: "open" },
      "heart:gratitude": { itemId: "heart:gratitude", status: "skipped" },
    },
    { isToday: true },
  );

  const selected = new Set(catalog.map((i) => i.id));
  const open = incompleteTodayItems(catalog, today, selected);

  // Only h3 and mind:meditate remain open (done, inactive, skipped, and ending summary itself are excluded).
  assert.deepEqual(
    open.map((entry) => [entry.item.id, entry.href]),
    [
      ["h3", "/habits#habit-h3"],
      ["mind:meditate", "/mind?tab=meditate"],
    ],
  );
  assert.equal(trackableItemHref(catalog[5]), "/heart?tab=gratitude");

  // Missed notes parser drops blank entries, deduplicates, and integrates into schema & note counts.
  const parsedNotes = parseMissedNotes([
    { itemId: "h3", title: "Stretch", reason: "  Got home late  " },
    { itemId: "h3", title: "Stretch", reason: "Duplicate ignored" },
    { itemId: "mind:meditate", title: "Meditation", reason: "   " },
    { bad: true },
  ]);
  assert.deepEqual(parsedNotes, [
    { itemId: "h3", title: "Stretch", reason: "Got home late" },
  ]);

  const validated = endingSummarySchema.parse({
    missedNotes: JSON.stringify(parsedNotes),
  });
  assert.deepEqual(validated.missedNotes, parsedNotes);
  assert.equal(
    hasEndingSummaryNotes({
      keepDoing: null,
      tryTomorrow: null,
      avoid: null,
      missedNotes: parsedNotes,
    }),
    true,
  );
  assert.equal(
    countEndingSummaryNotes({
      keepDoing: "Walk",
      tryTomorrow: null,
      avoid: null,
      missedNotes: parsedNotes,
    }),
    2,
  );
});

console.log("\ndesktop companion — PKCE auth, tokens & API validation");

check("desktop tokens, PKCE S256 verification, and loopback port guard behave securely", () => {
  const tok = generateDesktopToken();
  assert.ok(tok.rawToken.startsWith(DESKTOP_TOKEN_PREFIX));
  assert.equal(tok.tokenHash, hashDesktopSecret(tok.rawToken));
  assert.equal(tok.prefix, tok.rawToken.slice(0, 10));
  assert.equal(extractBearerToken(`Bearer ${tok.rawToken}`), tok.rawToken);
  assert.equal(extractBearerToken(`bearer ${tok.rawToken}`), tok.rawToken);
  assert.equal(extractBearerToken("Bearer bad_short"), null);
  assert.equal(extractBearerToken("Basic abcdef"), null);

  const authCode = generateDesktopAuthCode();
  assert.equal(authCode.codeHash, hashDesktopSecret(authCode.rawCode));

  const verifier = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_";
  const challenge = computePkceChallenge(verifier);
  assert.equal(verifyPkceChallenge(verifier, challenge), true);
  assert.equal(verifyPkceChallenge(`${verifier}x`, challenge), false);
  assert.equal(verifyPkceChallenge("too-short", challenge), false);

  assert.equal(validateLoopbackPort("43210"), 43210);
  assert.equal(validateLoopbackPort("1024"), 1024);
  assert.equal(validateLoopbackPort("65535"), 65535);
  assert.equal(validateLoopbackPort("80"), null, "privileged ports rejected");
  assert.equal(validateLoopbackPort("70000"), null, "out-of-range port rejected");
  assert.equal(validateLoopbackPort("43210@evil.com"), null, "host injection rejected");

  assert.equal(isValidAuthNonce(challenge), true);
  assert.equal(isValidAuthNonce("short"), false);
  assert.equal(isValidAuthNonce("bad/chars+here!"), false);
  assert.equal(sanitizeDeviceLabel("  Ubuntu   Laptop  "), "Ubuntu Laptop");
  assert.equal(sanitizeDeviceLabel("   "), "Ubuntu Desktop");
});

check("desktop API zod schemas validate exchange, settings, start, and timer actions", () => {
  const verifier = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_";
  assert.ok(desktopExchangeSchema.safeParse({ code: "1234567890abcdef", codeVerifier: verifier }).success);
  assert.equal(desktopExchangeSchema.safeParse({ code: "short", codeVerifier: verifier }).success, false);

  assert.ok(
    desktopSettingsPatchSchema.safeParse({
      pomodoroMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      longBreakEvery: 4,
      autoStartBreaks: true,
      soundEnabled: false,
    }).success,
  );
  assert.equal(desktopSettingsPatchSchema.safeParse({ unknownField: 1 }).success, false);

  assert.ok(
    desktopStartSessionSchema.safeParse({
      clientKey: "client-key-1234",
      mode: "FLOW",
      targetSeconds: 1500,
      intervals: 2,
      shortBreakSeconds: 300,
    }).success,
  );

  assert.ok(desktopTimerActionSchema.safeParse({ action: "pause" }).success);
  assert.ok(desktopTimerActionSchema.safeParse({ action: "appendFlowRound" }).success);
  assert.ok(desktopTimerActionSchema.safeParse({ action: "extend", seconds: 300 }).success);
  assert.ok(desktopTimerActionSchema.safeParse({ action: "returnNote", note: "Finishing auth tests" }).success);
  assert.ok(desktopTimerActionSchema.safeParse({ action: "end", completedTask: true }).success);
  assert.ok(desktopTimerActionSchema.safeParse({ action: "adjust", minutes: 35 }).success);
  assert.equal(desktopTimerActionSchema.safeParse({ action: "extend", seconds: 99999 }).success, false);

  assert.ok(desktopToggleTaskSchema.safeParse({ done: true }).success);
  assert.ok(desktopToggleTaskSchema.safeParse({ done: true, note: "Felt focused", minutes: 20 }).success);
  assert.equal(desktopToggleTaskSchema.safeParse({ done: "yes" }).success, false);
});

console.log("\nskills — development roadmaps and notes");

check("Skills starts with Development, and it keeps a station", () => {
  assert.deepEqual([...SKILL_TABS], ["development", "frog"], "Development first, then Eating the Frog");
  assert.ok(SCENE_KEYS.includes("development"));
  assert.ok(SCENE_KEYS.includes("frog"));
  const station = SCENES.development;
  assert.equal(station.noun, "station");
  assert.equal(sceneCaption(station, tend(days("..............x"))).line, "Today brought the core module.");
  assert.equal(sceneCaption(station, tend(days("..............."))).line, "Learn something today to bring the core module.");
  assert.equal(sceneCaption(station, tend(days(kept(61)))).title, "The station is complete, and the sun is coming up over the Earth.");
  assert.equal(station.stages.at(-1)?.id, "sunrise", "the sun comes up last");
});

check("five roadmaps, each climbing the same four tiers", () => {
  assert.deepEqual([...DEV_LANGUAGE_KEYS], ["python", "javascript", "java", "rust", "go"]);
  for (const key of DEV_LANGUAGE_KEYS) {
    const lang = DEV_LANGUAGES[key];
    assert.equal(lang.key, key);
    assert.deepEqual(
      lang.tiers.map((tier) => tier.title),
      ["Foundations", "Core language", "Going deeper", "Job-ready"],
      `${key}: four tiers in order`,
    );
    const modules = modulesOf(key);
    assert.ok(modules.length >= 18, `${key}: a real roadmap, not a sketch`);
    assert.equal(new Set(modules.map((m) => m.id)).size, modules.length, `${key}: module ids are unique`);
    const ids = topicIdsOf(key);
    assert.equal(new Set(ids).size, ids.length, `${key}: topic ids are unique`);
    assert.ok(ids.length >= 100, `${key}: enough topics to reach an entry-level job`);
    for (const mod of modules) {
      assert.ok(mod.topics.length >= 3, `${key}.${mod.id}: at least three topics`);
      for (const topic of mod.topics) {
        assert.ok(topic.id.startsWith(`${key}.${mod.id}.`), `${topic.id} is namespaced`);
        assert.ok(topic.id.length <= 160, `${topic.id} fits the schema`);
      }
    }
    // The fundamentals every language covers.
    for (const core of ["basics", "control", "errors", "testing", "dsa", "projects"]) {
      assert.ok(findModule(key, core), `${key} has ${core}`);
    }
  }
  // The deeper stacks job posts ask for.
  assert.ok(findModule("python", "fastapi"));
  assert.ok(findModule("javascript", "express"));
  assert.ok(findModule("java", "spring"));
  assert.ok(findModule("rust", "web"));
  assert.ok(findModule("go", "concurrency"));
  assert.ok(topicIdsOf("python").includes("python.errors.try-except"));
  assert.ok(topicIdsOf("python").includes("python.errors.else-and-finally"));
});

check("topic ids are slugs, and map back to their language", () => {
  assert.equal(slugify("try / except"), "try-except");
  assert.equal(slugify('if __name__ == "__main__"'), "if-name-main");
  assert.equal(slugify("  Box<T>  "), "box-t");
  assert.equal(languageOfTopic("python.errors.try-except"), "python");
  assert.equal(languageOfTopic("python.errors.not-a-topic"), null, "a made-up topic isn't on the roadmap");
  assert.equal(languageOfTopic("cobol.basics.variables"), null);
  assert.ok(isDevLanguage("go"));
  assert.ok(!isDevLanguage("cobol"));
});

check("progress counts crossed-off topics, and next is the first module still open", () => {
  const none = new Set<string>();
  const python = languageProgress("python", none);
  assert.equal(python.done, 0);
  assert.equal(python.ratio, 0);
  assert.equal(nextModule("python", none)?.id, "setup");
  const setup = findModule("python", "setup")!;
  const afterSetup = new Set(setup.topics.map((topic) => topic.id));
  assert.equal(nextModule("python", afterSetup)?.id, "basics", "a finished module hands on to the next");
  assert.equal(languageProgress("python", afterSetup).done, setup.topics.length);
  const all = new Set(topicIdsOf("go"));
  assert.equal(languageProgress("go", all).ratio, 1);
  assert.equal(nextModule("go", all), null, "every topic crossed off");
  // Ticks from another language don't count.
  assert.equal(languageProgress("rust", all).done, 0);
});

check("a note needs a language and a line; topics are bounded", () => {
  const base = { language: "python", date: "2026-11-29", body: "try/except/finally: finally always runs." };
  assert.ok(devLogSchema.safeParse(base).success);
  assert.ok(devLogSchema.safeParse({ ...base, moduleId: "errors", topics: ["python.errors.try-except"], syncTopics: "true" }).success);
  assert.equal(devLogSchema.safeParse({ ...base, moduleId: "" }).data?.moduleId, undefined, "no module is fine");
  assert.equal(devLogSchema.safeParse({ ...base, body: "   " }).success, false, "a blank note isn't a note");
  assert.equal(devLogSchema.safeParse({ ...base, language: "cobol" }).success, false);
  assert.equal(devLogSchema.safeParse({ ...base, date: "yesterday" }).success, false);
  assert.ok(devTopicsSchema.safeParse({ language: "go", topics: ["go.basics.constants-and-iota"], checked: "true" }).success);
  assert.equal(devTopicsSchema.safeParse({ language: "go", topics: [], checked: "true" }).success, false);
});

console.log("\neating the frog — the day's frogs and the pond");

check("a day counts once it had a frog and every frog was eaten", () => {
  assert.equal(frogDayKept([]), false, "no frog chosen is a missed day");
  assert.equal(frogDayKept([{ eaten: true }]), true);
  assert.equal(frogDayKept([{ eaten: true }, { eaten: false }]), false, "half the frogs isn't the day");
  assert.equal(frogDayKept([{ eaten: true }, { eaten: true }]), true);
});

check("a day holds as many frogs as are put on the pond, in that order", () => {
  const f = (key: string) => ({ key });
  const keys = (pond: { key: string }[]) => pond.map((frog) => frog.key).join(",");
  let pond = placeOnPond([], f("a"), null);
  pond = placeOnPond(pond, f("b"), null);
  pond = placeOnPond(pond, f("c"), null);
  pond = placeOnPond(pond, f("d"), null);
  assert.equal(keys(pond), "a,b,c,d", "tapping adds to the end, past any old limit");
  assert.equal(keys(placeOnPond(pond, f("e"), 1)), "a,e,b,c,d", "dropped on a taken pad, it slots in there");
  assert.equal(keys(placeOnPond(pond, f("a"), 2)), "b,c,a,d", "a pad dragged onto another moves to its place");
  assert.equal(keys(placeOnPond(pond, f("b"), 0)), "b,a,c,d");
  assert.equal(keys(placeOnPond(pond, f("e"), Number.MAX_SAFE_INTEGER)), "a,b,c,d,e", "dropped on the open pond: the end");
  assert.equal(keys(placeOnPond(pond, f("c"), null)), "a,b,d,c", "no doubles: it moves");
  const full = Array.from({ length: MAX_FROGS }, (_, i) => f(String(i)));
  assert.equal(placeOnPond(full, f("x"), 0).length, MAX_FROGS, "a full pond pushes nothing off");
  assert.equal(keys(placeOnPond(full, f("3"), 0)).split(",")[0], "3", "but still reorders");
});

check("every practice but the pond can be a frog, and says where it's done", () => {
  assert.ok(isFrogPractice("meditate"));
  assert.ok(isFrogPractice("development"));
  assert.equal(isFrogPractice("frog"), false, "eating the frog can't be its own frog");
  assert.equal(isFrogPractice("cobol"), false);
  for (const practice of FROG_PRACTICES) {
    assert.ok(PRACTICE_INFO[practice].href.startsWith("/"), `${practice} links somewhere`);
  }
  assert.equal(FROG_PRACTICES.length, SCENE_KEYS.length - 1);
});

check("frog lines read plainly", () => {
  assert.equal(countFrogs(1), "one frog");
  assert.equal(countFrogs(2), "two frogs");
  assert.equal(countFrogs(7), "seven frogs");
  assert.equal(countFrogs(12), "12 frogs");
  assert.equal(frogProgress([]), "No frog chosen yet");
  assert.equal(frogProgress([{ eaten: false }]), "Still on the plate");
  assert.equal(frogProgress([{ eaten: true }]), "Eaten");
  assert.equal(frogProgress([{ eaten: true }, { eaten: false }]), "One eaten, one to go");
  assert.equal(frogProgress([{ eaten: true }, { eaten: true }]), "Both eaten");
  assert.equal(frogProgress([{ eaten: false }, { eaten: false }, { eaten: false }]), "Three frogs to eat");
  assert.equal(frogKey({ kind: "practice", id: "meditate" }), "practice:meditate");
});

check("the pond keeps by the same rule: a missed frog day takes the newest stage", () => {
  const pond = SCENES.frog;
  assert.equal(pond.noun, "pond");
  assert.deepEqual(stageIdsAt(pond, 3), ["spawn", "pad", "hatchlings"]);
  assert.equal(sceneCaption(pond, tend(days("..............x"))).line, "Today brought a clutch of frogspawn in the shallows.");
  assert.equal(sceneCaption(pond, tend(days("..............."))).line, "Eat your frog today to bring a clutch of frogspawn in the shallows.");
  assert.equal(sceneCaption(pond, tend(days(kept(61)))).title, "The whole pond is singing, and the giant lily is open.");
  assert.equal(tend(days("xxx.x")).level, 3, "three, one missed, then one more");
});

console.log("\nmantra — grounding sentences typed out");

check("mantra set cleans unknown ids, deduplicates, enforces max 5, and falls back to starter set", () => {
  const live = new Set(["cm12345678901234567890123"]);
  assert.deepEqual(readMantraSet(null, live), [...DEFAULT_MANTRA_SET]);
  assert.deepEqual(readMantraSet([], live), [...DEFAULT_MANTRA_SET]);
  assert.deepEqual(
    readMantraSet(
      [
        "not-behind",
        "not-behind",
        "does-not-exist",
        `${CUSTOM_MANTRA_PREFIX}cm12345678901234567890123`,
        `${CUSTOM_MANTRA_PREFIX}archived`,
        "weather-not-verdict",
        "tend-to-today",
        "quiet-effort",
        "still-capable",
      ],
      live,
    ),
    [
      "not-behind",
      `${CUSTOM_MANTRA_PREFIX}cm12345678901234567890123`,
      "weather-not-verdict",
      "tend-to-today",
      "quiet-effort",
    ],
  );
  assert.equal(MANTRA_MAX_ITEMS, 5);
  assert.ok(MANTRAS.every((m) => findMantra(m.id)?.text === m.text));
  assert.ok(MIND_TABS.includes("mantra"));
  assert.ok(mantraMatchesQuery(findMantra("not-behind")!, "timeline"));
  assert.ok(mantraMatchesQuery(findMantra("weather-not-verdict")!, "dark"));
  const quranMantras = MANTRAS.filter((m) => m.group === "quran");
  const hadithMantras = MANTRAS.filter((m) => m.group === "hadith");
  assert.ok(quranMantras.length >= 6);
  assert.ok(hadithMantras.length >= 6);
  assert.ok([...quranMantras, ...hadithMantras].every((m) => Boolean(m.ref)));
  assert.ok(mantraMatchesQuery(findMantra("quran-sharh")!, "94:5"));
  assert.ok(mantraMatchesQuery(findMantra("hadith-think-of-me")!, "bukhari"));
});

check("mantra typing evaluation is forgiving on case and smart punctuation, strict on spelling", () => {
  const target = "I'm not behind — my timeline is mine.";
  const partial = evaluateMantraTyping(target, "i\u2019m not behind - my");
  assert.equal(partial.allCorrectSoFar, true);
  assert.equal(partial.completed, false);
  assert.equal(partial.firstMismatchIndex, null);

  const typo = evaluateMantraTyping(target, "i'm not behnid");
  assert.equal(typo.allCorrectSoFar, false);
  assert.equal(typo.completed, false);
  assert.equal(typo.firstMismatchIndex, 11);

  const done = evaluateMantraTyping(target, "i'm not behind - my timeline is mine.");
  assert.equal(done.allCorrectSoFar, true);
  assert.equal(done.completed, true);
});

check("mantra validation enforces 1..5 items and custom text bounds", () => {
  assert.equal(mantraSetSchema.safeParse({ set: JSON.stringify(["not-behind"]) }).success, true);
  assert.equal(mantraSetSchema.safeParse({ set: JSON.stringify([]) }).success, false);
  assert.equal(
    mantraSetSchema.safeParse({ set: JSON.stringify(["a", "b", "c", "d", "e", "f"]) }).success,
    false,
  );
  assert.equal(customMantraSchema.safeParse({ text: "   " }).success, false);
  assert.equal(customMantraSchema.safeParse({ text: "Ok" }).success, false);
  assert.equal(
    customMantraSchema.parse({ text: "  I can   start again today.  " }).text,
    "I can start again today.",
  );
});

check("medicines active range is inclusive of endDate and labels days left", () => {
  const today = new Date("2026-12-17T00:00:00.000Z");
  assert.equal(isMedicineActiveOn(new Date("2026-12-16T00:00:00.000Z"), today), false);
  assert.equal(isMedicineActiveOn(new Date("2026-12-17T00:00:00.000Z"), today), true);
  assert.equal(isMedicineActiveOn(new Date("2026-12-20T00:00:00.000Z"), today), true);
  assert.equal(daysLeftLabel(new Date("2026-12-17T00:00:00.000Z"), today), "Last day");
  assert.equal(daysLeftLabel(new Date("2026-12-18T00:00:00.000Z"), today), "1 day left");
  assert.equal(daysLeftLabel(new Date("2026-12-20T00:00:00.000Z"), today), "3 days left");
  assert.equal(currentMedicineSlot(8 * 60), "MORNING");
  assert.equal(currentMedicineSlot(12 * 60), "AFTERNOON");
  assert.equal(currentMedicineSlot(18 * 60), "NIGHT");
});

check("medicines dose counting ignores removed/unscheduled slots and summarizes cleanly", () => {
  const summary = summarizeDoses({
    morningDose: "1 tablet",
    afternoonDose: null,
    nightDose: "2 tsp",
  });
  assert.equal(summary, "Morning: 1 tablet · Night: 2 tsp");

  const counts = countTodayDoses([
    {
      morningDose: "1 tablet",
      afternoonDose: null,
      nightDose: "2 tsp",
      takenSlots: ["MORNING", "AFTERNOON"],
    },
    {
      morningDose: null,
      afternoonDose: "5 ml",
      nightDose: null,
      takenSlots: [],
    },
  ]);
  assert.deepEqual(counts, { total: 3, taken: 1, remaining: 2 });
});

check("medicine validation requires a name, valid endDate, and at least one dose", () => {
  assert.equal(
    medicineSchema.safeParse({
      name: "Amoxicillin",
      morningDose: "1 capsule",
      afternoonDose: "",
      nightDose: "1 capsule",
      foodTiming: "AFTER_FOOD",
      endDate: "2026-12-24",
    }).success,
    true,
  );
  const noDose = medicineSchema.safeParse({
    name: "Amoxicillin",
    morningDose: "   ",
    afternoonDose: "",
    nightDose: "",
    foodTiming: "BEFORE_FOOD",
    endDate: "2026-12-24",
  });
  assert.equal(noDose.success, false);
  assert.equal(
    medicineSchema.safeParse({
      name: " ",
      morningDose: "1 tablet",
      foodTiming: "AFTER_FOOD",
      endDate: "2026-12-24",
    }).success,
    false,
  );
  assert.equal(
    toggleMedicineDoseSchema.safeParse({
      medicineId: "clx1234567890",
      slot: "MORNING",
      taken: true,
    }).success,
    true,
  );
});

check("cooking recipes format time, split method lines, search ingredients, and validate", () => {
  assert.equal(formatMinutes(25), "25 min");
  assert.equal(formatMinutes(60), "1 hr");
  assert.equal(formatMinutes(75), "1 hr 15 min");
  assert.equal(formatMinutes(120), "2 hr");
  assert.deepEqual(methodSteps(" Mix well\n\nBake for 20 minutes "), ["Mix well", "Bake for 20 minutes"]);
  assert.deepEqual(methodSteps(null), []);

  const recipe = {
    title: "Chana masala",
    description: "Weeknight dinner",
    ingredients: ["2 cups chickpeas", "1 onion", "2 tsp garam masala"],
  };
  assert.equal(recipeMatchesQuery(recipe, ""), true);
  assert.equal(recipeMatchesQuery(recipe, "chickpeas"), true);
  assert.equal(recipeMatchesQuery(recipe, "weeknight garam"), true);
  assert.equal(recipeMatchesQuery(recipe, "paneer"), false);

  const parsed = recipeSchema.parse({
    title: " Chana masala ",
    description: " ",
    minutes: "25",
    ingredients: JSON.stringify(["", " 2 cups chickpeas ", "1 onion", "   "]),
    method: "Simmer\nServe",
  });
  assert.equal(parsed.title, "Chana masala");
  assert.equal(parsed.description, undefined);
  assert.equal(parsed.minutes, 25);
  assert.deepEqual(parsed.ingredients, ["2 cups chickpeas", "1 onion"]);
  assert.equal(parsed.method, "Simmer\nServe");

  assert.equal(
    recipeSchema.safeParse({ title: "Soup", minutes: "20", ingredients: JSON.stringify(["", " "]) }).success,
    false,
    "a recipe needs at least one ingredient",
  );
  assert.equal(
    recipeSchema.safeParse({ title: "", minutes: "20", ingredients: JSON.stringify(["Water"]) }).success,
    false,
  );
});

console.log("\ntierlist — S through F habit rankings");

check("all built-in Mind, Heart, Body, Skills, and Close habits start in Unset by default", () => {
  assert.deepEqual([...TIERS], ["S", "A", "B", "C", "D", "E", "F"]);
  assert.equal(TIERLIST_HABITS.length, 18);

  const initial = normalizeTierlist(null);
  assert.equal(rankedCount(initial), 0);
  assert.deepEqual(unsetHabits(initial), [...TIERLIST_HABIT_IDS]);
  for (const id of TIERLIST_HABIT_IDS) {
    assert.equal(tierOfHabit(initial, id), "UNSET");
  }
});

check("placing, moving, reordering, and unsetting habits stays pure and deduplicated", () => {
  let state = emptyTierlist();
  state = placeHabit(state, "mind:meditate", "S");
  state = placeHabit(state, "heart:prayer", "S");
  state = placeHabit(state, "body:exercises", "A");
  state = placeHabit(state, "skills:cooking", "F");

  assert.deepEqual(state.S, ["mind:meditate", "heart:prayer"]);
  assert.deepEqual(state.A, ["body:exercises"]);
  assert.deepEqual(state.F, ["skills:cooking"]);
  assert.equal(rankedCount(state), 4);
  assert.equal(unsetHabits(state).length, TIERLIST_HABITS.length - 4);
  assert.equal(tierOfHabit(state, "heart:prayer"), "S");

  // Reorder within tier via nudge
  const nudged = nudgeHabit(state, "heart:prayer", -1);
  assert.deepEqual(nudged.S, ["heart:prayer", "mind:meditate"]);
  assert.equal(tierlistsEqual(state, nudged), false);

  // Move to another tier removes from old tier cleanly
  const moved = placeHabit(nudged, "mind:meditate", "B", 0);
  assert.deepEqual(moved.S, ["heart:prayer"]);
  assert.deepEqual(moved.B, ["mind:meditate"]);

  // Move back to Unset
  const unset = placeHabit(moved, "skills:cooking", "UNSET");
  assert.deepEqual(unset.F, []);
  assert.equal(tierOfHabit(unset, "skills:cooking"), "UNSET");
});

check("normalizeTierlist and tierlistSchema strip unknown IDs and deduplicate across tiers", () => {
  const dirty = normalizeTierlist({
    S: ["heart:prayer", "unknown:foo", "heart:prayer"],
    A: ["heart:prayer", "mind:reading"],
    E: ["body:medicines"],
    Z: ["mind:mantra"],
  });
  assert.deepEqual(dirty.S, ["heart:prayer"]);
  assert.deepEqual(dirty.A, ["mind:reading"]);
  assert.deepEqual(dirty.E, ["body:medicines"]);
  assert.equal(rankedCount(dirty), 3);

  const parsed = tierlistSchema.parse({
    S: ["mind:braindump"],
    A: ["mind:braindump", "body:fasting"],
    B: [],
    C: [],
    D: [],
    E: [],
    F: ["close:ending-summary"],
  });
  assert.deepEqual(parsed.S, ["mind:braindump"]);
  assert.deepEqual(parsed.A, ["body:fasting"]);
  assert.deepEqual(parsed.F, ["close:ending-summary"]);

  assert.equal(
    tierlistSchema.safeParse({
      S: ["not-a-real-habit"],
      A: [],
      B: [],
      C: [],
      D: [],
      E: [],
      F: [],
    }).success,
    false,
  );
});

check("every built-in habit renders a distinct non-empty SVG logo emblem", () => {
  const rendered = new Set<string>();
  for (const id of TIERLIST_HABIT_IDS) {
    const markup = renderToStaticMarkup(createElement(HabitLogo, { id }));
    assert.ok(markup.startsWith("<svg"), `${id} should render an SVG`);
    assert.equal(rendered.has(markup), false, `${id} should have a distinct logo`);
    rendered.add(markup);
  }
  assert.equal(rendered.size, TIERLIST_HABIT_IDS.length);
});

console.log("\nmind journal — freeform notebook and writer's study");

check("mind journal helpers count words, rotate sparks, excerpt, search, and credit time", () => {
  assert.ok(MIND_TABS.includes("journal"));
  assert.equal(journalWordCount("   "), 0);
  assert.equal(journalWordCount("A gleam of\n  light from within."), 6);
  assert.equal(nextJournalPrompt(null), JOURNAL_PROMPTS[0]);
  assert.equal(nextJournalPrompt(JOURNAL_PROMPTS[0]), JOURNAL_PROMPTS[1]);
  assert.equal(nextJournalPrompt(JOURNAL_PROMPTS[JOURNAL_PROMPTS.length - 1]), JOURNAL_PROMPTS[0]);
  assert.equal(journalExcerpt("Short note.", 50), "Short note.");
  assert.ok(journalExcerpt("a ".repeat(120), 40).endsWith("…"));

  const entry = {
    title: "Morning walk",
    prompt: "What felt most alive?",
    body: "Watched the light hit the trees before opening a single tab.",
  };
  assert.equal(journalMatchesQuery(entry, ""), true);
  assert.equal(journalMatchesQuery(entry, "walk trees"), true);
  assert.equal(journalMatchesQuery(entry, "spreadsheets"), false);

  const assumed = mindJournalDayDuration([{ minutes: null }]);
  assert.equal(assumed.seconds, MIND_JOURNAL_DEFAULT_SECONDS);
  assert.equal(assumed.allAssumed, true);
  const logged = mindJournalDayDuration([{ minutes: 15 }, { minutes: 5 }]);
  assert.equal(logged.seconds, 20 * 60);
  assert.equal(logged.allAssumed, false);
});

check("mindJournalSchema validates body, optional title/prompt, and minutes", () => {
  const ok = mindJournalSchema.parse({
    title: "  Self-reliance note ",
    body: "  Trust your own observation first. ",
    prompt: " ",
    minutes: "15",
  });
  assert.equal(ok.title, "Self-reliance note");
  assert.equal(ok.body, "Trust your own observation first.");
  assert.equal(ok.prompt, null);
  assert.equal(ok.minutes, 15);

  assert.equal(mindJournalSchema.safeParse({ body: "   " }).success, false);
  assert.equal(mindJournalSchema.safeParse({ body: "Good", minutes: "0" }).success, false);
});

console.log(`\n${passed} checks passed.\n`);
