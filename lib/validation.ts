/**
 * Input schemas shared by every Server Action.
 *
 * Server Functions are reachable by a direct POST, not only through our own UI,
 * so nothing that arrives in one is trusted: every action parses its input here
 * and re-scopes every id by `userId` before touching a row.
 */

import { z } from "zod";

import { MINUTES_PER_DAY, MIN_BLOCK_MINUTES } from "@/lib/block-math";
import { BEAT_MINUTES } from "@/lib/block-beats";
import { CALENDAR_COLOR_NAMES } from "@/lib/calendar-colors";
import { SHADOW_LAWS } from "@/lib/shadow-laws";
import { MAX_FEEDBACK_LENGTH } from "@/lib/feedback";
import {
  MEDICINE_DOSE_MAX,
  MEDICINE_FOOD_TIMINGS,
  MEDICINE_NAME_MAX,
  MEDICINE_NOTES_MAX,
  MEDICINE_SLOTS,
} from "@/lib/medicines";
import type { HabitSlot } from "@/lib/generated/prisma/client";
import { MONEY_COLOR_NAMES } from "@/lib/money-palette";
import { parseMoneyToCents } from "@/lib/money";
import { MAX_LOG } from "@/lib/habit-bar";
import { COUNT_MAX, SET_MAX_ITEMS } from "@/lib/recitation-limits";
import { MANTRA_MAX_ITEMS, MANTRA_TEXT_MAX, MANTRA_TEXT_MIN } from "@/lib/mantra-limits";
import {
  MAX_INTERVALS,
  MAX_LOGGED_SECONDS,
  MAX_MANUAL_LOG_MINUTES,
  MAX_TARGET_SECONDS,
} from "@/lib/timer-math";
import {
  DEFAULT_REMIND_IN,
  DEFAULT_REMIND_RENEW,
  MAX_REMIND_DAYS,
} from "@/lib/subscriptions";
import { DISPUTATION_MAX } from "@/lib/disputation";
import { FOCUS_BODY_PARTS } from "@/lib/exercise-routine";
import { DUMP_KINDS, DUMP_MAX_CHARS, DUMP_MAX_TASKS, DUMP_TASK_CHARS } from "@/lib/brain-dump";
import {
  ENDING_SUMMARY_MAX_CHARS,
  MISSED_NOTES_MAX,
  MISSED_NOTE_MAX_CHARS,
  parseMissedNotes,
} from "@/lib/ending-summary";
import {
  DEFAULT_STATS_WINDOW_DAYS,
  STATS_WINDOW_OPTIONS,
} from "@/lib/stats-summary";
import { WOOP_MAX } from "@/lib/woop";
import {
  PRACTICE_MAX_COUNT,
  PRACTICE_MIN_COUNT,
  buildPracticeItems,
  findTemplate,
  type PracticeKind,
} from "@/lib/practices";
import {
  MAX_SESSION_SECONDS,
  findMeditation,
  optionsValid,
  plannedSeconds,
  type MeditationOptions,
} from "@/lib/meditations";
import {
  BOOK_AUTHOR_MAX,
  BOOK_PAGES_MAX,
  BOOK_SUMMARY_MAX,
  BOOK_TITLE_MAX,
  READING_MAX_MINUTES,
  READING_NOTE_MAX,
  READING_QUOTE_MAX,
  isBookCover,
} from "@/lib/reading";
import {
  RECIPE_DESCRIPTION_MAX,
  RECIPE_INGREDIENT_MAX,
  RECIPE_MAX_INGREDIENTS,
  RECIPE_METHOD_MAX,
  RECIPE_MINUTES_MAX,
  RECIPE_MINUTES_MIN,
  RECIPE_TITLE_MAX,
} from "@/lib/cooking";
import { DEV_LANGUAGE_KEYS, DEV_NOTE_MAX } from "@/lib/dev-roadmaps";
import {
  JOURNAL_BODY_MAX,
  JOURNAL_MAX_MINUTES,
  JOURNAL_PROMPT_MAX,
  JOURNAL_TITLE_MAX,
} from "@/lib/journal";
import { TIERLIST_HABITS, normalizeTierlist } from "@/lib/tierlist";

export const cuid = z.string().min(1).max(64);

const title = z
  .string()
  .trim()
  .min(1, "Give it a name.")
  .max(200, "That's a long name — try to keep it under 200 characters.");

const notes = z.string().trim().max(5000).optional().or(z.literal(""));

const priority = z.enum(["P1", "P2", "P3", "P4"]);
const timerMode = z.enum(["POMODORO", "BASIC", "FLOW"]);

/** The form collects minutes because that's how people think about time. */
const estimateMinutes = z.coerce
  .number()
  .int()
  .min(1)
  .max(MAX_TARGET_SECONDS / 60);

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date.");

const emptyToUndefined = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    schema.optional(),
  );

/** The most steps a task can have. Past this it isn't a task, it's a project. */
export const MAX_STEPS = 20;

const stepInput = z.object({
  /**
   * Present for steps that already exist. Carrying it is what makes editing a
   * task's title non-destructive: without an id the save path can't tell a
   * renamed step from a new one, and the only correct implementation left is
   * delete-all-and-recreate, which silently unticks everything you'd done.
   */
  id: cuid.optional(),
  title: z.string().trim().min(1).max(200),
  estimateMinutes: z
    .number()
    .int()
    .min(1)
    .max(MAX_TARGET_SECONDS / 60)
    .nullable()
    .optional(),
});

export type StepInput = z.infer<typeof stepInput>;

/**
 * Steps travel as one JSON field rather than parallel `steps[]` /
 * `stepMinutes[]` arrays.
 *
 * Parallel arrays silently misalign the moment one row omits its optional
 * value — the browser just doesn't send an empty file/number in some cases —
 * and a misalignment here attaches step 3's estimate to step 2 with no error
 * anywhere. One field, one shape.
 *
 * Malformed JSON degrades to "no steps" instead of throwing: a task saved
 * without its steps is recoverable, a 500 on save is not.
 */
export const stepsField = z.preprocess(
  (value) => {
    if (typeof value !== "string" || value.trim() === "") return [];
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  z.array(stepInput).max(MAX_STEPS).default([]),
);

export const createTodoSchema = z.object({
  title,
  notes: emptyToUndefined(notes),
  projectId: emptyToUndefined(cuid),
  priority: priority.default("P4"),
  dueDate: emptyToUndefined(isoDate),
  estimateMinutes: emptyToUndefined(estimateMinutes),
  defaultMode: timerMode.default("POMODORO"),
  plannedIntervals: emptyToUndefined(
    z.coerce.number().int().min(1).max(MAX_INTERVALS),
  ),
  steps: stepsField,
  /** The calendar hue the task wears. Default teal = the calendar's work colour. */
  color: z.enum(CALENDAR_COLOR_NAMES).default("teal"),
});

/**
 * "When will you do it" — the implementation intention's time half. The form
 * collects HH:MM because that's how people think about time; the database
 * stores minutes from midnight, in User.timezone.
 */
const timeAnchor = emptyToUndefined(
  z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a HH:MM time.")
    .transform((value) => {
      const [hours, minutes] = value.split(":").map(Number);
      return hours * 60 + minutes;
    }),
);

export const createHabitSchema = createTodoSchema
  .omit({ dueDate: true })
  .extend({
    /** 0 = Sunday .. 6 = Saturday. */
    daysOfWeek: z
      .array(z.coerce.number().int().min(0).max(6))
      .min(1, "Pick at least one day.")
      .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
    startDate: emptyToUndefined(isoDate),
    endDate: emptyToUndefined(isoDate),
    unit: z.enum(["MINUTES", "COUNT"]).default("MINUTES"),
    /**
     * The one bar: the smallest version that counts. Required, because a
     * habit with no named act has no definition of done — a default here
     * would be a lie the form tells on the user's behalf. 120 characters is a
     * sentence, not a paragraph: "Do the warmup", "One push-up", "Read a page".
     */
    minimalTask: z
      .string()
      .trim()
      .min(1, "Name the smallest version that counts.")
      .max(120, "Keep it to a sentence — that is the point of it."),
    timeAnchor,

    /**
     * Which parts of the day the habit belongs to — the windows the habit is
     * *offered* in. ALWAYS is exclusive of the other three and stored alone,
     * so the database never holds a row that says both "always" and "5–9".
     * Absent (e.g. a hand-written POST) reads as ALWAYS rather than as a habit
     * that can never show anywhere.
     */
    slots: z
      .array(z.enum(["MORNING", "AFTERNOON", "EVENING", "ALWAYS"]))
      .default(["ALWAYS"])
      .transform((slots): HabitSlot[] =>
        slots.includes("ALWAYS") ? ["ALWAYS"] : [...new Set(slots)],
      )
      .refine((slots) => slots.length > 0, {
        message: "Pick at least one part of the day.",
      }),

    // When on, the day isn't DONE until a written note lands on the
    // occurrence. Not `z.coerce.boolean()` — `Boolean("false")` is true — see
    // `includeCue` below for the same trap.
    requiresFeedback: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    /** The question asked when closing the day. Empty -> the default prompt. */
    feedbackPrompt: emptyToUndefined(z.string().trim().max(200)),
    /** Temptation bundling: what this habit is paired with. Display only. */
    pairing: emptyToUndefined(z.string().trim().max(120)),

    /**
     * Habit stacking. `cueMode` discriminates rather than "whichever field came
     * back non-empty": the form can leave a stale label behind when you switch
     * to a habit anchor, and guessing from the payload would resurrect it.
     */
    cueMode: z.enum(["none", "habit", "label"]).default("none"),
    cueTaskId: emptyToUndefined(cuid),
    cueLabel: emptyToUndefined(z.string().trim().min(1).max(120)),
    cueMinutes: z.coerce.number().int().min(1).max(240).default(5),
  })
  .refine((value) => value.cueMode !== "habit" || Boolean(value.cueTaskId), {
    message: "Pick the habit this one comes after.",
    path: ["cueTaskId"],
  })
  .refine((value) => value.cueMode !== "label" || Boolean(value.cueLabel), {
    // An empty cue is the one failure mode that makes stacking useless: "after
    // something" is exactly the vagueness the technique exists to remove.
    message: "Name the thing that comes right before it.",
    path: ["cueLabel"],
  });

export const updateTodoSchema = createTodoSchema.extend({ id: cuid });
export const updateHabitSchema = createHabitSchema.extend({ id: cuid });

// ---------------------------------------------------------------- shadow patterns

export const shadowPatternSchema = z.object({
  name: z.string().trim().min(1, "Name the pattern.").max(80),
  law: z.enum(SHADOW_LAWS).nullish(),
  plan: emptyToUndefined(z.string().trim().max(200)),
});
export const updateShadowPatternSchema = shadowPatternSchema.extend({ id: cuid });

/** Today's mark on a pattern. Null clears it. */
export const markShadowSchema = z.object({
  patternId: cuid,
  mark: z.enum(["NOTICED", "CHOSE"]).nullable(),
});

/**
 * Journal bodies have a max but deliberately no min: "nothing is worrying me
 * tonight" is a real answer, and the ritual must accept it without complaint.
 */
export const journalSchema = z.object({
  body: z.string().trim().max(5000),
});

const optionalEndingNote = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value === null ? undefined : value;
    const trimmed = value.trim();
    return trimmed.length === 0 ? undefined : trimmed;
  },
  z.string().max(ENDING_SUMMARY_MAX_CHARS).optional(),
);

const missedNoteItemSchema = z.object({
  itemId: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(200),
  reason: z.string().trim().min(1).max(MISSED_NOTE_MAX_CHARS),
});

const missedNotesField = z.preprocess((value) => {
  if (Array.isArray(value)) return parseMissedNotes(value);
  if (typeof value !== "string" || value.trim() === "") return [];
  try {
    return parseMissedNotes(JSON.parse(value));
  } catch {
    return [];
  }
}, z.array(missedNoteItemSchema).max(MISSED_NOTES_MAX).default([]));

/**
 * End-of-day summary written on /close. Every reflection field is optional —
 * reviewing the day and saving is the habit, even on quiet nights.
 */
export const endingSummarySchema = z.object({
  keepDoing: optionalEndingNote,
  tryTomorrow: optionalEndingNote,
  avoid: optionalEndingNote,
  missedNotes: missedNotesField,
  habitsDone: emptyToUndefined(z.coerce.number().int().min(0).max(500)),
  habitsTotal: emptyToUndefined(z.coerce.number().int().min(0).max(500)),
  productiveSeconds: emptyToUndefined(
    z.coerce.number().int().min(0).max(MAX_LOGGED_SECONDS),
  ),
});

export const selectOneThingSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    taskId: cuid.optional(),
    title: z.string().trim().max(200).optional(),
  })
  .refine((value) => Boolean(value.taskId || value.title), {
    message: "Pick something or type it.",
  });

/**
 * The one thing, set up in full.
 *
 * Everything a todo can carry except the deadline: the day it's the one thing
 * for *is* the deadline, so asking would be a question with one answer.
 */
export const createOneThingSchema = createTodoSchema
  .omit({ dueDate: true })
  .extend({ date: isoDate });

export const quickAddSchema = z.object({
  /** The raw single-line input, parsed for "20m", "#project" and "p1". */
  input: z.string().trim().min(1).max(300),
});

export const toggleTaskSchema = z.object({
  taskId: cuid,
  done: z.coerce.boolean(),
});

/** Re-colour a task from the calendar, where its colour is actually worn. */
export const updateTaskColorSchema = z.object({
  taskId: cuid,
  color: z.enum(CALENDAR_COLOR_NAMES),
});

/**
 * The "how long did that take" dialog: ticking done on a day with no logged
 * time, and booking the time back so the stats stay honest.
 *
 * Minutes, floored at one (the app never guesses below a minute) and capped at
 * ten hours. The per-task floor is a UI concern — the server only needs the
 * absolute bounds.
 */
export const logAndCompleteSchema = z.object({
  taskId: cuid,
  date: isoDate,
  minutes: z.coerce
    .number()
    .int("Whole minutes, please.")
    .min(1, "Log at least a minute.")
    .max(MAX_MANUAL_LOG_MINUTES, "That's more than 10 hours."),
});

/**
 * Closing a habit from the day list: the written note (required for feedback
 * habits), plus the time to book when the clock never ran. Both optional on
 * the wire — the action decides what a habit actually needs.
 */
export const completeWithNoteSchema = z.object({
  taskId: cuid,
  date: isoDate,
  minutes: emptyToUndefined(
    z.coerce.number().int().min(1).max(MAX_MANUAL_LOG_MINUTES),
  ),
  note: emptyToUndefined(z.string().trim().min(1).max(MAX_FEEDBACK_LENGTH)),
});

export const toggleOccurrenceSchema = z.object({
  taskId: cuid,
  date: isoDate,
  status: z.enum(["PENDING", "DONE", "SKIPPED"]),
});

/** The +1 button and the "I did 12" field, in one shape. */
export const habitProgressSchema = z
  .object({
    taskId: cuid,
    date: isoDate,
    set: emptyToUndefined(z.coerce.number().int().min(0).max(MAX_LOG)),
    increment: emptyToUndefined(z.coerce.number().int().min(-MAX_LOG).max(MAX_LOG)),
  })
  .refine((value) => value.set !== undefined || value.increment !== undefined, {
    message: "Nothing to change.",
  });

export const toggleStepSchema = z.object({
  stepId: cuid,
  done: z.coerce.boolean(),
});

// ---------------------------------------------------------------- calendar

const minuteOfDay = z.coerce.number().int().min(0).max(MINUTES_PER_DAY);

/**
 * "Bring the habit's cue along" — defaults to yes, and absence means yes.
 *
 * Not `z.coerce.boolean()`: `Boolean("false")` is `true`, so a checkbox that
 * posts its state as a string would be permanently on. An explicit two-value
 * enum is the only shape where "the user unticked it" survives the wire, and
 * defaulting to true means a caller that predates cues still gets one.
 */
const includeCue = z
  .enum(["true", "false"])
  .default("true")
  .transform((value) => value === "true");

/**
 * How many tasks one block may hold.
 *
 * Eight, not unlimited: a block is a stretch of time you are actually going to
 * spend, and a list longer than this is a project wearing a calendar block's
 * clothes. Low enough, too, that the grid can still render every one of them.
 */
export const MAX_BLOCK_TASKS = 8;

const blockShape = {
  /**
   * Optional, because a block that is *for* its tasks needs no second name
   * invented for it. The rule that keeps "lunch" honest is `isNamedOrStaffed`:
   * a block is either named, or it has something in it.
   */
  title: z.string().trim().max(200).default(""),
  notes: emptyToUndefined(notes),
  /** `taskIds[]`, repeated — a set, deliberately in no promised order. */
  taskIds: z
    .array(cuid)
    .max(MAX_BLOCK_TASKS, `A block holds at most ${MAX_BLOCK_TASKS} tasks.`)
    .default([]),
  date: isoDate,
  startMinute: minuteOfDay,
  endMinute: minuteOfDay,
  kind: z.enum(["WORK", "RECOVERY", "BUFFER", "DAYDREAM"]).default("WORK"),
  includeCue,
  /**
   * Interval mode. Empty is an ordinary block; otherwise 15 or 30 and nothing
   * else — see BEAT_MINUTES.
   */
  beatMinutes: emptyToUndefined(
    z.coerce
      .number()
      .int()
      .refine((value) => (BEAT_MINUTES as readonly number[]).includes(value), {
        message: "Intervals are 15 or 30 minutes.",
      }),
  ),
};

/**
 * `end > start` is checked here rather than left to `clampSpan` on the way in,
 * because a form that silently lengthens a block you meant to shorten is worse
 * than one that says no. The clamp still runs afterwards — it's the guard for
 * drag input, where coercion IS the right answer.
 */
const longEnough = {
  message: `A block needs to be at least ${MIN_BLOCK_MINUTES} minutes long.`,
  path: ["endMinute"],
};

const isLongEnough = (value: { startMinute: number; endMinute: number }) =>
  value.endMinute - value.startMinute >= MIN_BLOCK_MINUTES;

type BlockShape = z.infer<z.ZodObject<typeof blockShape>>;

/**
 * A block with no tasks is a named claim on time ("gym", "lunch") and has to
 * say what it is. A block with tasks already says what it is — the tasks are
 * the answer, so an empty title is complete rather than unfinished.
 */
const isNamedOrStaffed = (value: BlockShape) =>
  value.title.length > 0 || value.taskIds.length > 0;

const namedOrStaffed = {
  message: "Name the block, or put a task in it.",
  path: ["title"],
};

export const createBlockSchema = z
  .object(blockShape)
  .refine(isLongEnough, longEnough)
  .refine(isNamedOrStaffed, namedOrStaffed);

export const updateBlockSchema = z
  .object({ ...blockShape, id: cuid })
  .refine(isLongEnough, longEnough)
  .refine(isNamedOrStaffed, namedOrStaffed);

/** Drag-to-move and drag-to-resize. Coerced, never rejected — see clampSpan. */
export const moveBlockSchema = z.object({
  id: cuid,
  date: isoDate,
  startMinute: minuteOfDay,
  endMinute: minuteOfDay,
});

/**
 * Ticking one task inside a block.
 *
 * Block-scoped: `doneAt` lands on the join row, never on the task. It is the
 * block's own question, asked one line at a time.
 */
export const toggleBlockTaskSchema = z.object({
  blockId: cuid,
  taskId: cuid,
  done: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
});

/**
 * Ticking one interval of a beat block by hand — the "did something else"
 * path, and the way to fix a tick after the fact. The index is checked against
 * the block's own length on the server; this only bounds it.
 */
export const toggleBlockBeatSchema = z.object({
  blockId: cuid,
  index: z.coerce.number().int().min(0).max(MINUTES_PER_DAY),
  done: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
});

/**
 * Dragging a task from the panel straight onto a block that already exists —
 * "this belongs in that two hours". The counterpart to `scheduleTask`, which
 * makes a new block: here the time is already claimed and only the workload
 * changes.
 */
export const addTaskToBlockSchema = z.object({
  blockId: cuid,
  taskId: cuid,
});

/** "Put this task somewhere sensible today" — the one-click scheduling path. */
export const scheduleTaskSchema = z.object({
  taskId: cuid,
  date: isoDate,
  /** Omitted means "find the first free slot big enough". */
  startMinute: emptyToUndefined(minuteOfDay),
  minutes: emptyToUndefined(z.coerce.number().int().min(MIN_BLOCK_MINUTES).max(MINUTES_PER_DAY)),
  includeCue,
});

export const deleteBlockSchema = z.object({ id: cuid });

/**
 * Correcting the time logged against a finished session.
 *
 * Minutes, because that is the unit the number was wrong in — nobody left a
 * timer running by 61,200 seconds, they left it running overnight. Zero is
 * valid and means "this didn't happen"; the row stays, the time goes.
 */
export const adjustSessionSchema = z.object({
  sessionId: cuid,
  minutes: z.coerce
    .number()
    .int("Whole minutes, please.")
    .min(0, "That can't be negative.")
    .max(MAX_LOGGED_SECONDS / 60, "That's more than a day."),
});

export const projectSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z.enum(["teal", "clay", "sage", "sand", "ink"]).default("teal"),
});

/** n for the counted gratitude and du'a templates. */
/** A minute of the local day, 0-1439: the eating window's ends. */
const windowMinute = z.coerce.number().int().min(0).max(1439);

/**
 * One practice's schedule, as the settings picker sends it: JSON in a hidden
 * field holding a `ScheduleChoice` (lib/practice-schedule.ts) — `weekdays`
 * with its picked days, or `alternating` with a 0/1 start offset (first
 * practice day today or tomorrow). The action turns the choice into a stored
 * schedule anchored in the user's own today; the anchor never crosses the
 * wire, so a client can't anchor a run in someone else's calendar.
 *
 * Absent means "leave it as it is" — a practice that's switched off isn't
 * rendered with a picker, and its hidden field carries nothing.
 */
export const practiceScheduleField = z
  .string()
  .transform((raw, ctx) => {
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      ctx.addIssue({ code: "custom", message: "That schedule didn't come through." });
      return z.NEVER;
    }
  })
  .pipe(
    z.discriminatedUnion("mode", [
      z.object({
        mode: z.literal("weekdays"),
        daysOfWeek: z
          .array(z.coerce.number().int().min(0).max(6))
          .min(1, "Pick at least one day.")
          .max(7)
          .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
        startOffset: z.coerce.number().int().min(0).max(1).optional().default(0),
      }),
      z.object({
        mode: z.literal("alternating"),
        daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).max(7).optional().default([]),
        startOffset: z.coerce.number().int().min(0).max(1).default(0),
      }),
    ]),
  )
  .optional();

const practiceCount = z.coerce.number().int().min(PRACTICE_MIN_COUNT).max(PRACTICE_MAX_COUNT);

export const settingsSchema = z.object({
  timezone: z.string().min(1).max(64),
  weekStart: z.coerce.number().int().min(0).max(6),
  pomodoroMinutes: z.coerce.number().int().min(1).max(180),
  shortBreakMinutes: z.coerce.number().int().min(1).max(60),
  longBreakMinutes: z.coerce.number().int().min(1).max(120),
  longBreakEvery: z.coerce.number().int().min(2).max(12),
  autoStartBreaks: z.coerce.boolean().default(false),
  autoStartNextFocus: z.coerce.boolean().default(false),
  soundEnabled: z.coerce.boolean().default(true),
  hapticsEnabled: z.coerce.boolean().default(true),
  returnAlertsEnabled: z.coerce.boolean().default(true),
  prayerRemindersEnabled: z.coerce.boolean().default(false),
  /** Empty means "leave the app default" — the action stores null. */
  prayerCity: emptyToUndefined(z.string().trim().min(1).max(80)),
  mindWoopEnabled: z.coerce.boolean().default(true),
  mindDisputationEnabled: z.coerce.boolean().default(true),
  mindGratitudeEnabled: z.coerce.boolean().default(true),
  mindDuaEnabled: z.coerce.boolean().default(true),
  mindMeditationEnabled: z.coerce.boolean().default(true),
  mindReadingEnabled: z.coerce.boolean().default(true),
  mindBrainDumpEnabled: z.coerce.boolean().default(true),
  mindJournalEnabled: z.coerce.boolean().default(true),
  mindMantraEnabled: z.coerce.boolean().default(true),
  heartRecitationEnabled: z.coerce.boolean().default(true),
  // Per-practice schedules (lib/practice-schedule.ts), as picker choices.
  // Optional throughout: absent leaves that practice's schedule untouched.
  mindBrainDumpSchedule: practiceScheduleField,
  mindJournalSchedule: practiceScheduleField,
  mindMeditationSchedule: practiceScheduleField,
  mindReadingSchedule: practiceScheduleField,
  mindWoopSchedule: practiceScheduleField,
  mindDisputationSchedule: practiceScheduleField,
  mindMantraSchedule: practiceScheduleField,
  mindGratitudeSchedule: practiceScheduleField,
  mindDuaSchedule: practiceScheduleField,
  heartRecitationSchedule: practiceScheduleField,
  skillDevelopmentEnabled: z.coerce.boolean().default(true),
  skillDevelopmentSchedule: practiceScheduleField,
  skillFrogEnabled: z.coerce.boolean().default(true),
  skillFrogSchedule: practiceScheduleField,
  skillCookingEnabled: z.coerce.boolean().default(true),
  gratitudeTemplate: z
    .string()
    .refine((id) => findTemplate("gratitude", id) !== null, "Pick a gratitude template.")
    .default("good-things"),
  gratitudeCount: practiceCount.default(3),
  duaTemplate: z
    .string()
    .refine((id) => findTemplate("dua", id) !== null, "Pick a du'a template.")
    .default("adab"),
  duaCount: practiceCount.default(3),
  bodyExercisesEnabled: z.coerce.boolean().default(true),
  bodyFastingEnabled: z.coerce.boolean().default(true),
  bodyMedicinesEnabled: z.coerce.boolean().default(true),
  bodyExercisesSceneEnabled: z.coerce.boolean().default(true),
  bodyFastingSceneEnabled: z.coerce.boolean().default(true),
  endingSummaryEnabled: z.coerce.boolean().default(false),
  frogAtClose: z.coerce.boolean().default(true),
  statsWindowDays: z.coerce
    .number()
    .int()
    .refine(
      (days) => STATS_WINDOW_OPTIONS.some((opt) => opt.days === days),
      "Pick 1, 2, 3, or 4 weeks.",
    )
    .default(DEFAULT_STATS_WINDOW_DAYS),
  fastKind: z.enum(["INTERMITTENT", "ISLAMIC"]).default("INTERMITTENT"),
  fastEatStart: windowMinute.default(720),
  fastEatEnd: windowMinute.default(1200),
  fastDaysOfWeek: z
    .union([
      z.string().transform((raw) =>
        raw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .map(Number),
      ),
      z.array(z.coerce.number()),
    ])
    .optional()
    .transform((list) => {
      if (!list) return [0, 1, 2, 3, 4, 5, 6];
      return [...new Set(list)].sort((a, b) => a - b);
    })
    .pipe(
      z
        .array(z.number().int().min(0).max(6))
        .min(1, "Pick at least one fasting day.")
        .max(7),
    ),
  // Fasting's schedule mode + alternating start, beside fastDaysOfWeek.
  // Written by the settings form (the /body plan popover only touches
  // weekdays, and leaves the mode alone).
  fastScheduleMode: z.enum(["weekdays", "alternating"]).default("weekdays"),
  fastScheduleStartOffset: z.coerce.number().int().min(0).max(1).default(0),
  // Exercises may alternate too. Its weekdays are the routine's training
  // days, chosen in the /body builder — never here.
  bodyExercisesScheduleMode: z.enum(["weekdays", "alternating"]).default("weekdays"),
  bodyExercisesScheduleStartOffset: z.coerce.number().int().min(0).max(1).default(0),
});

// ---------------------------------------------------------------- budget

/**
 * Money arrives as a decimal string ("1250.50") and is converted to integer
 * paise at the action boundary. The format is checked here, the range there —
 * see `parseMoneyToCents` and `MAX_AMOUNT_CENTS` in lib/money.ts.
 */
const moneyAmount = z
  .string()
  .trim()
  .min(1, "Enter an amount.")
  .refine((value) => parseMoneyToCents(value) !== null, {
    message: "That doesn't look like an amount — e.g. 1250 or 1250.50.",
  });

export const moneyTransactionSchema = z.object({
  /** Present when editing an existing transaction. */
  id: cuid.optional(),
  kind: z.enum(["INCOME", "EXPENSE"]),
  amount: moneyAmount,
  /** The account this money sits in — every entry lands in one. */
  accountId: cuid,
  categoryId: cuid,
  /** Present only when the expense is assigned to an envelope. */
  budgetId: emptyToUndefined(cuid).optional(),
  /** Omitted means today. */
  date: emptyToUndefined(isoDate),
  note: notes,
});

/**
 * Every palette token a category may wear — the global incomes' four, the
 * global expenses' ten, and the ten custom shades. Clay stays out — see
 * lib/budget.ts.
 */
export const moneyCategorySchema = z.object({
  /** Present when editing an existing category. */
  id: cuid.optional(),
  kind: z.enum(["INCOME", "EXPENSE"]),
  name: z
    .string()
    .trim()
    .min(1, "Give it a name.")
    .max(40, "Keep it under 40 characters."),
  color: z.enum(MONEY_COLOR_NAMES).default("teal"),
});

export const deleteMoneyTransactionSchema = z.object({ id: cuid });

export const archiveMoneyCategorySchema = z.object({ id: cuid });

/**
 * A spending envelope. Dates are local calendar days (YYYY-MM-DD); the range
 * check (end after start) happens here, the calendar-day resolution in the
 * action.
 */
export const moneyBudgetSchema = z.object({
  /** Present when editing an existing budget. */
  id: cuid.optional(),
  name: z
    .string()
    .trim()
    .min(1, "Give it a name.")
    .max(40, "Keep it under 40 characters."),
  amount: moneyAmount,
  startsOn: isoDate,
  endsOn: isoDate,
}).superRefine((value, ctx) => {
  if (
    value.endsOn &&
    value.startsOn &&
    value.endsOn < value.startsOn
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["endsOn"],
      message: "It ends before it starts.",
    });
  }
});

export const deleteMoneyBudgetSchema = z.object({ id: cuid });

export const removeFromBudgetSchema = z.object({ id: cuid });

/** A place money lives: a name and a palette token. */
export const moneyAccountSchema = z.object({
  /** Present when editing an existing account. */
  id: cuid.optional(),
  name: z
    .string()
    .trim()
    .min(1, "Give it a name.")
    .max(40, "Keep it under 40 characters."),
  color: z.enum(MONEY_COLOR_NAMES).default("teal"),
  /** Money already in the account when you started tracking. Omitted = 0. */
  openingAmount: emptyToUndefined(moneyAmount),
});

export const archiveMoneyAccountSchema = z.object({ id: cuid });

export const deleteMoneyAccountSchema = z.object({ id: cuid });

/** Moving money between two of the user's own accounts. */
export const logTransferSchema = z.object({
  amount: moneyAmount,
  fromAccountId: cuid,
  toAccountId: cuid,
  /** Omitted means today. */
  date: emptyToUndefined(isoDate),
  note: notes,
}).superRefine((value, ctx) => {
  if (
    value.fromAccountId &&
    value.toAccountId &&
    value.fromAccountId === value.toAccountId
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["toAccountId"],
      message: "It's the same account — there's nothing to move.",
    });
  }
});

/**
 * An IOU: money promised between you and someone else, before it moves.
 * The counterparty is a name, not an entity — free text, like a note that
 * happens to be the whole point.
 */
export const moneyDebtSchema = z.object({
  /** Present when editing an existing IOU. */
  id: cuid.optional(),
  direction: z.enum(["I_OWE", "OWED_TO_ME"]),
  counterparty: z
    .string()
    .trim()
    .min(1, "Who's it with?")
    .max(80, "Keep the name under 80 characters."),
  amount: moneyAmount,
  /** Omitted means today. */
  date: emptyToUndefined(isoDate),
  note: notes,
});

export const settleDebtSchema = z.object({ id: cuid });

export const deleteDebtSchema = z.object({ id: cuid });

/**
 * Settling an IOU logs a real transaction in the same breath it crosses the
 * debt off — the money moved, so the ledger must know. Everything the
 * transaction needs is validated exactly like `moneyTransactionSchema`; the
 * `debtId` is what the action crosses off.
 */
export const settleDebtTransactionSchema = moneyTransactionSchema.extend({
  debtId: cuid,
});

/**
 * How far out a reminder warns, in days — 0 is only on the day itself.
 * Absent means the default for that kind of reminder.
 */
const remindDaysBefore = (defaultValue: number) =>
  z.coerce
    .number("Enter a number of days.")
    .int("Whole days only.")
    .min(0, "Can't remind you after it renews.")
    .max(MAX_REMIND_DAYS, `Up to ${MAX_REMIND_DAYS} days.`)
    .default(defaultValue);

/**
 * A plain reminder: a task, the day it's for, and how far out to warn.
 */
export const reminderSchema = z.object({
  /** Present when editing an existing reminder. */
  id: cuid.optional(),
  title: z
    .string()
    .trim()
    .min(1, "What's the task?")
    .max(80, "Keep it under 80 characters."),
  date: isoDate,
  remindDaysBefore: remindDaysBefore(DEFAULT_REMIND_IN),
});

/**
 * A subscription is a reminder that also bills on a cycle. `date` is any known
 * renewal day; the next one is derived from it by the cycle, so it may be in
 * the past. The account email is optional, but when it's there it should be one.
 */
export const subscriptionSchema = reminderSchema.extend({
  title: z
    .string()
    .trim()
    .min(1, "What's it called?")
    .max(80, "Keep the name under 80 characters."),
  amount: moneyAmount,
  cycle: z.enum(["WEEKLY", "MONTHLY", "YEARLY"]),
  accountEmail: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    z
      .string()
      .trim()
      .max(120, "Keep the email under 120 characters.")
      .pipe(z.email("That doesn't look like an email."))
      .optional(),
  ),
  remindDaysBefore: remindDaysBefore(DEFAULT_REMIND_RENEW),
  note: notes,
});

export const reminderIdSchema = z.object({ id: cuid });

// ---------------------------------------------------------------- action result

// ---------------------------------------------------------------- mind

const required = (max: number, message: string) =>
  z.string().trim().min(1, message).max(max, "Keep it shorter than that.");

/** One WOOP. Every part is required: a wish with no obstacle is just a wish. */
export const wishSchema = z.object({
  id: emptyToUndefined(cuid),
  wish: required(WOOP_MAX.wish, "Name the wish."),
  outcome: required(WOOP_MAX.outcome, "Picture the best outcome."),
  obstacle: required(WOOP_MAX.obstacle, "Name the obstacle in you."),
  plan: required(WOOP_MAX.plan, "Say what you'll do when it shows up."),
});

export const wishStatusSchema = z.object({
  id: cuid,
  status: z.enum(["ACTIVE", "ACHIEVED", "RELEASED"]),
});

/** 0..10, or absent. An empty string from the form is "not rated". */
const conviction = emptyToUndefined(z.coerce.number().int().min(0).max(10));

/** Rereading a disputation, with how strongly the old belief is held now. */
export const disputationRevisitSchema = z.object({
  id: cuid,
  belief: conviction,
});

/**
 * A brain dump, typed or done on paper. `tasks` arrives as a JSON list of the
 * lines circled at the sort; a typed dump needs something on the page.
 */
export const brainDumpSchema = z
  .object({
    kind: z.enum(DUMP_KINDS),
    body: z.string().max(DUMP_MAX_CHARS, "That's longer than a dump can keep.").default(""),
    paper: z.coerce.boolean().default(false),
    seconds: z.coerce.number().int().min(0).max(60 * 60).default(0),
    tasks: z
      .string()
      .default("[]")
      .transform((raw, ctx) => {
        try {
          const list: unknown = JSON.parse(raw);
          if (Array.isArray(list) && list.every((item) => typeof item === "string")) return list as string[];
        } catch {
          // Not JSON: reported below.
        }
        ctx.addIssue({ code: "custom", message: "Those tasks didn't come through." });
        return z.NEVER;
      })
      .pipe(
        z
          .array(z.string().trim().min(1).max(DUMP_TASK_CHARS))
          .max(DUMP_MAX_TASKS, `Up to ${DUMP_MAX_TASKS} at a time.`),
      ),
  })
  .refine((dump) => dump.paper || dump.body.trim().length > 0, {
    message: "There's nothing on the page yet.",
    path: ["body"],
  });

// ---------------------------------------------------------------- recitation

/** Longest a written recitation's fields may be. */
export const RECITATION_MAX = { title: 80, text: 4000 } as const;

/**
 * The daily recitation set, as JSON in a form field: up to thirty keys, each
 * said 1 to 1000 times. Whether each key is a real catalogue id or one of
 * your own recitations is checked by the action, which knows whose they are.
 */
export const recitationSetSchema = z.object({
  set: z
    .string()
    .transform((raw, ctx) => {
      try {
        return JSON.parse(raw) as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: "That set didn't come through." });
        return z.NEVER;
      }
    })
    .pipe(
      z
        .array(
          z.object({
            key: z.string().min(1).max(80),
            count: z.coerce.number().int().min(1, "At least once.").max(COUNT_MAX, `At most ${COUNT_MAX} times.`),
          }),
        )
        .min(1, "Keep at least one recitation in the set.")
        .max(SET_MAX_ITEMS, `Up to ${SET_MAX_ITEMS} in a set.`),
    ),
});

/** A recitation you write yourself. A title, and at least one way to read it. */
export const customRecitationSchema = z
  .object({
    id: cuid.optional(),
    title: z.string().trim().min(1, "Give it a name.").max(RECITATION_MAX.title, "Keep the name shorter."),
    arabic: z.string().trim().max(RECITATION_MAX.text, "That's longer than a recitation can keep.").default(""),
    transliteration: z.string().trim().max(RECITATION_MAX.text, "That's longer than a recitation can keep.").default(""),
    translation: z.string().trim().max(RECITATION_MAX.text, "That's longer than a recitation can keep.").default(""),
  })
  .refine((row) => row.arabic || row.transliteration || row.translation, {
    message: "Write the words in at least one of Arabic, transliteration or translation.",
    path: ["arabic"],
  });

// ---------------------------------------------------------------- mantra

/** Longest a custom mantra sentence may be. */
export const MANTRA_MAX = { text: MANTRA_TEXT_MAX } as const;

/**
 * The daily mantra set, as JSON in a form field: 1 to 5 keys, each a shared
 * catalogue id or "custom:<id>". Ownership of custom ids is checked in the
 * server action.
 */
export const mantraSetSchema = z.object({
  set: z
    .string()
    .transform((raw, ctx) => {
      try {
        return JSON.parse(raw) as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: "That set didn't come through." });
        return z.NEVER;
      }
    })
    .pipe(
      z
        .array(z.string().min(1).max(80))
        .min(1, "Keep at least one mantra in your set.")
        .max(MANTRA_MAX_ITEMS, `Up to ${MANTRA_MAX_ITEMS} mantras at a time.`),
    ),
});

/** A custom mantra sentence written by the user. */
export const customMantraSchema = z.object({
  id: cuid.optional(),
  text: z
    .string()
    .trim()
    .transform((value) => value.replace(/\s+/g, " "))
    .pipe(
      z
        .string()
        .min(MANTRA_TEXT_MIN, "Write a full sentence or phrase.")
        .max(MANTRA_TEXT_MAX, `Keep it under ${MANTRA_TEXT_MAX} characters so it stays easy to type.`),
    ),
});

const lens = emptyToUndefined(
  z.string().trim().max(DISPUTATION_MAX.lens, "Keep it shorter than that."),
);

/**
 * One ABCDE. A, B, C and E are required; D is argued through up to four
 * lenses and needs at least one — a disputation with nothing in D is just a
 * record of the belief winning.
 */
export const disputationSchema = z
  .object({
    id: emptyToUndefined(cuid),
    adversity: required(DISPUTATION_MAX.adversity, "Say what happened."),
    belief: required(DISPUTATION_MAX.belief, "Write the belief down."),
    beliefBefore: conviction,
    consequences: required(DISPUTATION_MAX.consequences, "Say what it made you feel or do."),
    evidence: lens,
    alternatives: lens,
    implications: lens,
    usefulness: lens,
    energization: required(DISPUTATION_MAX.energization, "Say what shifted."),
    beliefAfter: conviction,
  })
  .refine(
    (value) =>
      Boolean(value.evidence || value.alternatives || value.implications || value.usefulness),
    { message: "Argue back through at least one lens.", path: ["evidence"] },
  );

// ---------------------------------------------------------------- practices

export const practiceKindSchema = z.enum(["gratitude", "dua"]);

/** Which template a practice uses. The id must be one lib/practices.ts knows. */
export const practiceTemplateSchema = z
  .object({
    kind: practiceKindSchema,
    template: z.string().min(1).max(40),
    count: practiceCount,
  })
  .refine((value) => findTemplate(value.kind, value.template) !== null, {
    message: "That template doesn't exist.",
    path: ["template"],
  });

/**
 * One day's gratitude or du'a page. `answers` arrives as JSON keyed by
 * `step:field`; the transform checks it against the template and returns the
 * snapshot that gets stored, labels and all.
 */
export const practiceEntrySchema = z
  .object({
    kind: practiceKindSchema,
    template: z.string().min(1).max(40),
    count: practiceCount,
    answers: z.preprocess((raw) => {
      if (typeof raw !== "string") return raw;
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }, z.record(z.string(), z.string().max(5000))),
  })
  .transform((value, ctx) => {
    const template = findTemplate(value.kind as PracticeKind, value.template);
    if (!template) {
      ctx.addIssue({ code: "custom", message: "That template doesn't exist.", path: ["template"] });
      return z.NEVER;
    }
    const built = buildPracticeItems(template, value.count, value.answers);
    if (!built.ok) {
      ctx.addIssue({ code: "custom", message: built.message, path: ["answers"] });
      return z.NEVER;
    }
    return { kind: value.kind, template: template.id, count: value.count, items: built.items };
  });

export type ActionState =
  | { status: "idle" }
  | { status: "success"; message?: string }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> };

export const idleState: ActionState = { status: "idle" };

export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}

/** Turn a FormData into the plain object shape the schemas expect. */
export function formValues(formData: FormData): Record<string, unknown> {
  const values: Record<string, unknown> = {};

  for (const [key, value] of formData.entries()) {
    if (key.endsWith("[]")) {
      const name = key.slice(0, -2);
      const existing = values[name];
      values[name] = Array.isArray(existing) ? [...existing, value] : [value];
      continue;
    }
    values[key] = value;
  }

  return values;
}

// ---------------------------------------------------------------- meditation

/**
 * One sitting, as the session sends it. The kind must exist, its options
 * must be exactly what the catalog would run (so a hand-made request can't
 * file a 3-3-3-3 box), the planned length must match the options, and the
 * time sat can't run past the plan by more than a minute. Dhikr has no
 * planned length and runs until the count is done.
 */
export const meditationSessionSchema = z
  .object({
    kind: z.string().min(1).max(40),
    options: z.string().max(400).transform((raw, ctx) => {
      try {
        const value = JSON.parse(raw) as unknown;
        if (value && typeof value === "object" && !Array.isArray(value)) return value as MeditationOptions;
      } catch {
        // fall through
      }
      ctx.addIssue({ code: "custom", message: "Those options didn't arrive." });
      return z.NEVER;
    }),
    seconds: z.coerce.number().int().min(1).max(MAX_SESSION_SECONDS),
    count: emptyToUndefined(z.coerce.number().int().min(0).max(100_000)),
    completed: z.enum(["true", "false"]).transform((value) => value === "true"),
    startedAt: z.coerce.date(),
  })
  .superRefine((value, ctx) => {
    const meditation = findMeditation(value.kind);
    if (!meditation) {
      ctx.addIssue({ code: "custom", path: ["kind"], message: "That meditation doesn't exist." });
      return;
    }
    if (!optionsValid(meditation, value.options)) {
      ctx.addIssue({ code: "custom", path: ["options"], message: "Those options are out of range." });
      return;
    }
    const planned = plannedSeconds(meditation, value.options);
    if (planned > 0 && value.seconds > planned + 60) {
      ctx.addIssue({ code: "custom", path: ["seconds"], message: "That's longer than the session." });
    }
    if (value.startedAt.getTime() > Date.now() + 60_000) {
      ctx.addIssue({ code: "custom", path: ["startedAt"], message: "A session can't start in the future." });
    }
  });

// ---------------------------------------------------------------- reading

const page = z.coerce.number().int().min(0, "Pages start at 0.").max(BOOK_PAGES_MAX, "That's past any book.");
const bookStatus = z.enum(["READING", "UP_NEXT", "FINISHED", "SET_ASIDE"]);

/**
 * A book, added or edited. A percent book runs 0..100 and needs no length;
 * a paged one may leave its length blank. Where you already are has to be
 * inside the book.
 */
export const bookSchema = z
  .object({
    id: emptyToUndefined(cuid),
    title: z
      .string()
      .trim()
      .min(1, "What's it called?")
      .max(BOOK_TITLE_MAX, `Keep the title under ${BOOK_TITLE_MAX} characters.`),
    author: z.string().trim().max(BOOK_AUTHOR_MAX, `Keep the author under ${BOOK_AUTHOR_MAX} characters.`).optional().or(z.literal("")),
    unit: z.enum(["PAGE", "PERCENT"]),
    totalPages: emptyToUndefined(z.coerce.number().int().min(1, "A book has at least a page.").max(BOOK_PAGES_MAX, "That's past any book.")),
    startPage: emptyToUndefined(page),
    cover: z.string().refine(isBookCover, "Pick a cover."),
    status: bookStatus.optional(),
  })
  .superRefine((value, ctx) => {
    const start = value.startPage ?? 0;
    if (value.unit === "PERCENT" && start > 100) {
      ctx.addIssue({ code: "custom", path: ["startPage"], message: "Somewhere from 0 to 100%." });
    }
    if (value.unit === "PAGE" && value.totalPages !== undefined && start >= value.totalPages) {
      ctx.addIssue({ code: "custom", path: ["startPage"], message: `The book has ${value.totalPages} pages.` });
    }
  });

/**
 * One reading. Its pages are checked against the book, and its day against
 * the user's today, in the action (lib/reading.ts), since neither is known
 * here. A reading needs pages moved or something written: a note on its
 * own ("still thinking about chapter 3") is a reading too.
 */
export const readingLogSchema = z
  .object({
    id: emptyToUndefined(cuid),
    bookId: cuid,
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a day."),
    fromPage: page,
    toPage: page,
    minutes: emptyToUndefined(
      z.coerce
        .number()
        .int("Use whole minutes.")
        .min(1, "At least 1 minute.")
        .max(READING_MAX_MINUTES, `Keep one sitting under ${READING_MAX_MINUTES} minutes.`),
    ),
    note: z.string().trim().max(READING_NOTE_MAX, `Keep the note under ${READING_NOTE_MAX} characters.`).optional().or(z.literal("")),
    quote: z.string().trim().max(READING_QUOTE_MAX, `Keep the line under ${READING_QUOTE_MAX} characters.`).optional().or(z.literal("")),
    quotePage: emptyToUndefined(page),
    finished: z.enum(["true", "false"]).optional().transform((value) => value === "true"),
  })
  .superRefine((value, ctx) => {
    if (value.toPage < value.fromPage) {
      ctx.addIssue({ code: "custom", path: ["toPage"], message: "Where you stopped comes after where you started." });
    }
    if (value.toPage === value.fromPage && !value.note && !value.quote && value.minutes === undefined) {
      ctx.addIssue({ code: "custom", path: ["toPage"], message: "Move the page on, or write a note." });
    }
  });

export const bookStatusSchema = z.object({ id: cuid, status: bookStatus });

export const bookSummarySchema = z.object({
  id: cuid,
  summary: z.string().trim().max(BOOK_SUMMARY_MAX, "That's longer than this can hold.").optional().or(z.literal("")),
});

// ---------------------------------------------------------------- fasting

/** A `datetime-local` value, read in the user's timezone by the action. */
const localDateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Pick a date and a time.");

const fastKind = z.enum(["INTERMITTENT", "ISLAMIC"]);

export const fastStartSchema = z.object({
  /** Omitted means now (intermittent) or the coming Fajr (Islamic). */
  startedAt: emptyToUndefined(localDateTime),
  /** Sent by the panel so a just-switched kind is the one used. */
  kind: emptyToUndefined(fastKind),
});

export const fastEndSchema = z.object({
  id: cuid,
  /** Omitted means now. */
  endedAt: emptyToUndefined(localDateTime),
});

export const fastUpdateSchema = z.object({
  id: cuid,
  startedAt: localDateTime,
  /** Omitted for the fast that's still running. */
  endedAt: emptyToUndefined(localDateTime),
});

const fastDaysList = z
  .union([
    z.string().transform((raw) =>
      raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map(Number),
    ),
    z.array(z.coerce.number()),
  ])
  .transform((list) => [...new Set(list)].sort((a, b) => a - b))
  .pipe(
    z
      .array(z.number().int().min(0).max(6))
      .min(1, "Pick at least one fasting day.")
      .max(7),
  );

export const fastPlanSchema = z
  .object({
    kind: fastKind.default("INTERMITTENT"),
    eatStart: windowMinute,
    eatEnd: windowMinute,
    daysOfWeek: fastDaysList.optional(),
    /** Alternating mirror of the settings picker; absent leaves the mode as-is. */
    schedule: practiceScheduleField,
  })
  .refine((value) => value.eatStart !== value.eatEnd, {
    message: "The window needs to open and close at different times.",
    path: ["eatEnd"],
  });

export const exerciseCheckoffSchema = z.object({
  exerciseId: cuid,
});

// ---------------------------------------------------------------- exercises

export const EXERCISE_GOALS = [
  "HIP_FLEXOR_MOBILITY",
  "GLUTE_STRENGTH",
  "HAMSTRING_LENGTH",
  "CORE_STABILITY",
  "LOWER_BACK_RELIEF",
  "UPPER_BACK_STRENGTH",
  "CHEST_MOBILITY",
  "POSTURE_AWARENESS",
  "NECK_MOBILITY",
  "NECK_STRENGTH",
  "CALF_MOBILITY",
  "WRIST_MOBILITY",
  "LEG_STRENGTH",
  "PUSH_STRENGTH",
  "BALANCE",
  "CARDIO",
  "HIP_MOBILITY",
  "ANKLE_MOBILITY",
  "CALF_STRENGTH",
] as const;

export const BODY_PARTS = [
  "HIP_FLEXORS",
  "QUADS",
  "GLUTES",
  "HAMSTRINGS",
  "CORE",
  "LOWER_BACK",
  "UPPER_BACK",
  "SHOULDERS",
  "CHEST",
  "SPINE",
  "FULL_BODY",
  "NECK",
  "CALVES",
  "FOREARMS",
  "ADDUCTORS",
  "ANKLES",
  "ARMS",
] as const;

/** The routine builder offers 1 to 7 training days — any week shape is allowed. */
export const ROUTINE_DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;

/** How many exercises a single day may carry. */
export const MAX_EXERCISES_PER_DAY = 5;

const weekday = z.coerce.number().int().min(0).max(6);
const exerciseId = cuid;

/**
 * Name the exact days, in the app's 0 = Sunday convention, and how many
 * exercises each picked day should carry (1..MAX_EXERCISES_PER_DAY).
 * `counts` is index-aligned with `days` after dedupe/sort.
 */
export const routineDaysSchema = z
  .object({
    daysPerWeek: z.coerce.number().int().min(1).max(7),
    days: z
      .array(weekday)
      .max(7)
      .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
    counts: z.array(z.coerce.number().int().min(1).max(MAX_EXERCISES_PER_DAY)),
    equipment: z.enum(["YOGA", "DUMBBELL", "MIX"]).default("MIX"),
    /** The intensity the week is built at. Defaults gentle — the safer week
     * for a crafted POST that never answered the question. */
    difficulty: z.enum(["EASY", "CHALLENGING"]).default("EASY"),
    dayTypes: z.array(z.enum(["STANDARD", "FLOW", "RECOVERY"])).optional(),
    /** The body parts the week is built around. None => the whole body. */
    focusParts: z
      .array(z.enum(FOCUS_BODY_PARTS))
      .max(FOCUS_BODY_PARTS.length)
      .default([])
      .transform((parts) => [...new Set(parts)]),
  })
  .superRefine((value, ctx) => {
    if (value.days.length !== value.daysPerWeek) {
      ctx.addIssue({
        code: "custom",
        path: ["days"],
        message: `Pick exactly ${value.daysPerWeek} days.`,
      });
    }
    if (value.counts.length !== value.days.length) {
      ctx.addIssue({
        code: "custom",
        path: ["counts"],
        message: "Pick how many exercises each day will carry.",
      });
    }
    if (
      value.dayTypes !== undefined &&
      value.dayTypes.length !== value.days.length
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["dayTypes"],
        message: "Name a kind for every day.",
      });
    }
  });

/** One slot of the week, named by where it sits rather than what's in it. */
export const routineSlotSchema = z.object({
  routineId: cuid,
  dayOfWeek: weekday,
  position: z
    .coerce.number()
    .int()
    .min(0)
    .max(MAX_EXERCISES_PER_DAY - 1),
});

/** Swap one slot of the routine for a different exercise. */
export const swapRoutineExerciseSchema = routineSlotSchema.extend({
  exerciseId,
});

export const routineIdSchema = z.object({ routineId: cuid });

// ---------------------------------------------------------------- skills

const devLanguage = z.enum(DEV_LANGUAGE_KEYS, { message: "Pick a language." });
/** A module or topic id: checked against the roadmap in the action. */
const devId = z.string().trim().min(1).max(160);

/**
 * One Development note. `topics` (with `syncTopics`) is the module's checklist
 * as the dialog left it: the action makes that module's ticks match.
 */
export const devLogSchema = z.object({
  id: emptyToUndefined(cuid),
  language: devLanguage,
  moduleId: emptyToUndefined(devId),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a day."),
  body: z
    .string()
    .trim()
    .min(1, "Write a line about what you learned.")
    .max(DEV_NOTE_MAX, `Keep one note under ${DEV_NOTE_MAX.toLocaleString("en-GB")} characters.`),
  topics: z.array(devId).max(60).optional(),
  syncTopics: z.enum(["true", "false"]).optional(),
});

/** Cross topics off, or put them back. */
export const devTopicsSchema = z.object({
  language: devLanguage,
  topics: z.array(devId).min(1).max(200),
  checked: z.enum(["true", "false"]),
});

/**
 * Ingredients travel as one JSON list rather than parallel inputs so the
 * order is unambiguous. Blank rows are dropped; a recipe still needs at least
 * one line to cook from.
 */
const recipeIngredientsField = z.preprocess(
  (value) => {
    let parsed: unknown = value;
    if (typeof value === "string") {
      try {
        parsed = JSON.parse(value);
      } catch {
        return [];
      }
    }
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  },
  z
    .array(
      z
        .string()
        .max(RECIPE_INGREDIENT_MAX, `Keep each ingredient under ${RECIPE_INGREDIENT_MAX} characters.`),
    )
    .min(1, "Add at least one ingredient.")
    .max(RECIPE_MAX_INGREDIENTS, `Up to ${RECIPE_MAX_INGREDIENTS} ingredients.`),
);

/** Optional recipe prose: whitespace-only input is the same as leaving it blank. */
const optionalRecipeText = (max: number, message: string) =>
  z.preprocess(
    (value) => {
      if (typeof value !== "string") return value === null ? undefined : value;
      const trimmed = value.trim();
      return trimmed.length === 0 ? undefined : trimmed;
    },
    z.string().max(max, message).optional(),
  );

/** One recipe kept in the Cooking skill. */
export const recipeSchema = z.object({
  id: emptyToUndefined(cuid),
  title: z
    .string()
    .trim()
    .min(1, "Give the recipe a name.")
    .max(RECIPE_TITLE_MAX, `Keep the name under ${RECIPE_TITLE_MAX} characters.`),
  description: optionalRecipeText(
    RECIPE_DESCRIPTION_MAX,
    `Keep the note under ${RECIPE_DESCRIPTION_MAX} characters.`,
  ),
  minutes: z.coerce
    .number("Enter how long it takes.")
    .int("Whole minutes, please.")
    .min(RECIPE_MINUTES_MIN, "At least a minute.")
    .max(RECIPE_MINUTES_MAX, "Keep it under a week."),
  ingredients: recipeIngredientsField,
  method: optionalRecipeText(
    RECIPE_METHOD_MAX,
    `Keep the method under ${RECIPE_METHOD_MAX.toLocaleString("en-GB")} characters.`,
  ),
});

// ---------------------------------------------------------------- medicines

const medicineDose = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z
    .string()
    .trim()
    .max(MEDICINE_DOSE_MAX, `Keep each dose under ${MEDICINE_DOSE_MAX} characters.`)
    .nullable()
    .default(null),
);

const medicineFields = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the medicine a name.")
    .max(MEDICINE_NAME_MAX, `Keep the name under ${MEDICINE_NAME_MAX} characters.`),
  morningDose: medicineDose,
  afternoonDose: medicineDose,
  nightDose: medicineDose,
  foodTiming: z.enum(MEDICINE_FOOD_TIMINGS, {
    message: "Choose before food, after food, or either.",
  }).default("AFTER_FOOD"),
  endDate: isoDate,
  notes: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z
      .string()
      .trim()
      .max(MEDICINE_NOTES_MAX, `Keep the note under ${MEDICINE_NOTES_MAX} characters.`)
      .nullable()
      .default(null),
  ),
});

function requireAtLeastOneDose(
  value: { morningDose: string | null; afternoonDose: string | null; nightDose: string | null },
  ctx: z.RefinementCtx,
) {
  if (!value.morningDose && !value.afternoonDose && !value.nightDose) {
    ctx.addIssue({
      code: "custom",
      path: ["doses"],
      message: "Enter at least one dose (morning, afternoon, or night).",
    });
  }
}

export const medicineSchema = medicineFields.superRefine(requireAtLeastOneDose);

export const updateMedicineSchema = medicineFields
  .extend({ id: cuid })
  .superRefine(requireAtLeastOneDose);

export const medicineIdSchema = z.object({ id: cuid });

export const toggleMedicineDoseSchema = z.object({
  medicineId: cuid,
  slot: z.enum(MEDICINE_SLOTS),
  taken: z.boolean(),
});

// ---------------------------------------------------------------- tierlist

const tierlistHabitId = z.enum(
  TIERLIST_HABITS.map((h) => h.id) as [
    (typeof TIERLIST_HABITS)[number]["id"],
    ...(typeof TIERLIST_HABITS)[number]["id"][],
  ],
);

const tierLane = z.array(tierlistHabitId).max(TIERLIST_HABITS.length).default([]);

/**
 * S -> F habit tierlist saved from /settings/tierlist. Normalized after parse
 * so a hand-crafted POST with duplicate IDs across tiers can never store the
 * same habit in two tiers.
 */
export const tierlistSchema = z
  .object({
    S: tierLane,
    A: tierLane,
    B: tierLane,
    C: tierLane,
    D: tierLane,
    E: tierLane,
    F: tierLane,
  })
  .transform((value) => normalizeTierlist(value));

// ---------------------------------------------------------------- mind journal

export const mindJournalSchema = z.object({
  id: emptyToUndefined(cuid),
  title: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z
      .string()
      .trim()
      .max(JOURNAL_TITLE_MAX, `Keep the title under ${JOURNAL_TITLE_MAX} characters.`)
      .nullable()
      .default(null),
  ),
  body: z
    .string()
    .trim()
    .min(1, "Write a thought before saving.")
    .max(JOURNAL_BODY_MAX, `Keep each entry under ${JOURNAL_BODY_MAX.toLocaleString("en-GB")} characters.`),
  prompt: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z
      .string()
      .trim()
      .max(JOURNAL_PROMPT_MAX)
      .nullable()
      .default(null),
  ),
  minutes: emptyToUndefined(
    z.coerce
      .number()
      .int("Whole minutes, please.")
      .min(1, "Log at least 1 minute.")
      .max(JOURNAL_MAX_MINUTES, `Keep logged time under ${JOURNAL_MAX_MINUTES} minutes.`),
  ),
});

