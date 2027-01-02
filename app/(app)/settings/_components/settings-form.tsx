"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

import { FastKindPicker } from "@/components/fasting/kind-picker";
import { FastWindowPicker } from "@/components/fasting/window-picker";
import { PracticeSchedulePicker } from "@/components/practice-schedule-picker";
import { Button } from "@/components/ui/button";
import { ResearchLink } from "@/components/guides/guide-card";
import { InfoTip } from "@/components/info-tip";
import {
  PracticeTemplatePicker,
  type TemplateChoice,
} from "@/components/practice-template-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WEEKDAYS } from "@/lib/dates";
import type { FastKindId, FastWindow } from "@/lib/fasting";
import type { PracticeSchedule, ScheduleChoice } from "@/lib/practice-schedule";
import {
  STATS_WINDOW_OPTIONS,
  type StatsWindowDays,
} from "@/lib/stats-summary";
import { idleState } from "@/lib/validation";

import { updateSettings } from "../actions";
import { ResetProgressButton } from "./reset-progress-button";

export type SettingsValues = {
  timezone: string;
  weekStart: number;
  pomodoroMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakEvery: number;
  returnAlertsEnabled: boolean;
  autoStartBreaks: boolean;
  autoStartNextFocus: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  prayerRemindersEnabled: boolean;
  prayerCity: string;
  mindWoopEnabled: boolean;
  mindDisputationEnabled: boolean;
  mindGratitudeEnabled: boolean;
  mindDuaEnabled: boolean;
  mindMeditationEnabled: boolean;
  mindReadingEnabled: boolean;
  mindBrainDumpEnabled: boolean;
  mindJournalEnabled: boolean;
  mindMantraEnabled: boolean;
  heartRecitationEnabled: boolean;
  gratitudeTemplate: string;
  gratitudeCount: number;
  duaTemplate: string;
  duaCount: number;
  bodyExercisesEnabled: boolean;
  bodyFastingEnabled: boolean;
  bodyMedicinesEnabled: boolean;
  bodyExercisesSceneEnabled: boolean;
  bodyFastingSceneEnabled: boolean;
  skillDevelopmentEnabled: boolean;
  skillFrogEnabled: boolean;
  skillCookingEnabled: boolean;
  endingSummaryEnabled: boolean;
  frogAtClose: boolean;
  statsWindowDays: StatsWindowDays;
  fastKind: FastKindId;
  fastEatStart: number;
  fastEatEnd: number;
  fastDaysOfWeek: number[];
  /** The user's local today, for the schedule pickers' alternating previews. */
  todayISO: string;
  /** Each practice's stored schedule and the picker choice it opens on. */
  braindumpSchedule: { schedule: PracticeSchedule; choice: ScheduleChoice };
  journalSchedule: { schedule: PracticeSchedule; choice: ScheduleChoice };
  meditationSchedule: { schedule: PracticeSchedule; choice: ScheduleChoice };
  readingSchedule: { schedule: PracticeSchedule; choice: ScheduleChoice };
  wishesSchedule: { schedule: PracticeSchedule; choice: ScheduleChoice };
  disputationsSchedule: { schedule: PracticeSchedule; choice: ScheduleChoice };
  mantraSchedule: { schedule: PracticeSchedule; choice: ScheduleChoice };
  gratitudeSchedule: { schedule: PracticeSchedule; choice: ScheduleChoice };
  duaSchedule: { schedule: PracticeSchedule; choice: ScheduleChoice };
  recitationSchedule: { schedule: PracticeSchedule; choice: ScheduleChoice };
  fastingSchedule: { schedule: PracticeSchedule; choice: ScheduleChoice };
  developmentSchedule: { schedule: PracticeSchedule; choice: ScheduleChoice };
  frogSchedule: { schedule: PracticeSchedule; choice: ScheduleChoice };
  exercisesScheduleMode: "weekdays" | "alternating";
  exercisesScheduleStartOffset: 0 | 1;
};

export function SettingsForm({
  values,
  timezones,
}: {
  values: SettingsValues;
  timezones: string[];
}) {
  const [state, formAction, pending] = useActionState(
    updateSettings,
    idleState,
  );

  useEffect(() => {
    if (state.status === "success") toast.success(state.message ?? "Saved.");
    if (state.status === "error") toast.error(state.message);
  }, [state]);

  // The pickers only show under a practice that's on, so the boxes are
  // controlled; everything else on the form stays uncontrolled.
  const [gratitudeOn, setGratitudeOn] = useState(values.mindGratitudeEnabled);
  const [duaOn, setDuaOn] = useState(values.mindDuaEnabled);
  const [gratitude, setGratitude] = useState<TemplateChoice>({
    template: values.gratitudeTemplate,
    count: values.gratitudeCount,
  });
  const [dua, setDua] = useState<TemplateChoice>({
    template: values.duaTemplate,
    count: values.duaCount,
  });

  const [exercisesOn, setExercisesOn] = useState(values.bodyExercisesEnabled);
  const [exercisesSceneOn, setExercisesSceneOn] = useState(
    values.bodyExercisesSceneEnabled,
  );
  const [fastingOn, setFastingOn] = useState(values.bodyFastingEnabled);
  const [medicinesOn, setMedicinesOn] = useState(values.bodyMedicinesEnabled);
  const [fastingSceneOn, setFastingSceneOn] = useState(
    values.bodyFastingSceneEnabled,
  );
  const [fastKind, setFastKind] = useState<FastKindId>(values.fastKind);
  const [fastWindow, setFastWindow] = useState<FastWindow>({
    eatStart: values.fastEatStart,
    eatEnd: values.fastEatEnd,
  });
  const [fastDays, setFastDays] = useState<number[]>(values.fastDaysOfWeek);

  // Schedule pickers keep their choice in state and mirror it into a hidden
  // field the action reads; untouched, the field carries the opening choice,
  // so a save re-anchors an alternating run onto today/tomorrow at the same
  // parity it already had.
  const [scheduleChoices, setScheduleChoices] = useState<
    Record<string, ScheduleChoice | undefined>
  >({});
  const scheduleField = (name: string, schedule: PracticeSchedule, initial: ScheduleChoice) => (
    <>
      <PracticeSchedulePicker
        value={schedule}
        todayISO={values.todayISO}
        label={name}
        onChange={(choice) => {
          setScheduleChoices((prev) => ({ ...prev, [name]: choice }));
          if (name === "fastSchedule" && choice.mode === "weekdays" && choice.daysOfWeek.length > 0) {
            setFastDays(choice.daysOfWeek);
          }
        }}
      />
      <input
        type="hidden"
        name={name}
        value={JSON.stringify(scheduleChoices[name] ?? initial)}
      />
    </>
  );

  // Exercises: weekdays are the routine's training days (chosen on /body),
  // so here there's only the mode and an alternating start to pick.
  const [exercisesScheduleMode, setExercisesScheduleMode] = useState<
    "weekdays" | "alternating"
  >(values.exercisesScheduleMode);
  const [exercisesStartOffset, setExercisesStartOffset] = useState<0 | 1>(
    values.exercisesScheduleStartOffset,
  );

  const [mindBrainDumpOn, setMindBrainDumpOn] = useState(values.mindBrainDumpEnabled);
  const [mindJournalOn, setMindJournalOn] = useState(values.mindJournalEnabled);
  const [mindMeditationOn, setMindMeditationOn] = useState(values.mindMeditationEnabled);
  const [mindReadingOn, setMindReadingOn] = useState(values.mindReadingEnabled);
  const [mindWoopOn, setMindWoopOn] = useState(values.mindWoopEnabled);
  const [mindDisputationOn, setMindDisputationOn] = useState(values.mindDisputationEnabled);
  const [mindMantraOn, setMindMantraOn] = useState(values.mindMantraEnabled);
  const [recitationOn, setRecitationOn] = useState(values.heartRecitationEnabled);
  const [skillDevelopmentOn, setSkillDevelopmentOn] = useState(values.skillDevelopmentEnabled);
  const [skillFrogOn, setSkillFrogOn] = useState(values.skillFrogEnabled);
  const [skillCookingOn, setSkillCookingOn] = useState(values.skillCookingEnabled);
  const [frogAtClose, setFrogAtClose] = useState(values.frogAtClose);

  const error = (field: string) =>
    state.status === "error" ? state.fieldErrors?.[field] : undefined;

  return (
    <>
      {/* Submitted through onSubmit, not `action`: a form action resets the
          form afterwards, and Radix answers a reset by setting each
          controlled checkbox back to its first value. A practice you had just
          switched off showed as on again, and the next save turned it on. */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          startTransition(() => formAction(formData));
        }}
        className="space-y-10"
      >
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-title">Your day</h2>
            <p className="text-muted-foreground text-label">
              Everything is grouped by day in this timezone. Changing it affects
              what counts as &ldquo;today&rdquo; from now on — it doesn&apos;t
              move anything already logged.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="timezone">Timezone</Label>
              <Select name="timezone" defaultValue={values.timezone}>
                <SelectTrigger id="timezone" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {timezones.map((zone) => (
                    <SelectItem key={zone} value={zone}>
                      {zone}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {error("timezone") && (
                <p role="alert" className="text-destructive text-label">
                  {error("timezone")}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="weekStart">Week starts on</Label>
              <Select name="weekStart" defaultValue={String(values.weekStart)}>
                <SelectTrigger id="weekStart" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WEEKDAYS.map((day) => (
                    <SelectItem key={day.value} value={String(day.value)}>
                      {day.long}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="font-display text-title">Timer defaults</h2>
            <p className="text-muted-foreground text-label">
              Used whenever a task doesn&apos;t say otherwise. Sessions already
              logged keep the settings they ran with.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField
              id="pomodoroMinutes"
              label="Focus block"
              suffix="minutes"
              defaultValue={values.pomodoroMinutes}
              min={1}
              max={180}
              error={error("pomodoroMinutes")}
            />
            <NumberField
              id="shortBreakMinutes"
              label="Short break"
              suffix="minutes"
              defaultValue={values.shortBreakMinutes}
              min={1}
              max={60}
              error={error("shortBreakMinutes")}
            />
            <NumberField
              id="longBreakMinutes"
              label="Long break"
              suffix="minutes"
              defaultValue={values.longBreakMinutes}
              min={1}
              max={120}
              error={error("longBreakMinutes")}
            />
            <NumberField
              id="longBreakEvery"
              label="Long break after"
              suffix="focus blocks"
              defaultValue={values.longBreakEvery}
              min={2}
              max={12}
              error={error("longBreakEvery")}
            />
          </div>

          <div className="space-y-3 pt-2">
            <CheckboxField
              id="autoStartBreaks"
              label="Start breaks automatically"
              hint="Otherwise the timer waits for you at the end of each focus block."
              defaultChecked={values.autoStartBreaks}
            />
            <CheckboxField
              id="autoStartNextFocus"
              label="Start the next focus block automatically"
              hint="Off by default — coming back deliberately is usually the better habit."
              defaultChecked={values.autoStartNextFocus}
            />
            <CheckboxField
              id="soundEnabled"
              label="Play a sound when a block ends"
              hint="A short chime. Useful when the tab isn't in front of you."
              defaultChecked={values.soundEnabled}
            />
            <CheckboxField
              id="hapticsEnabled"
              label="Buzz partway through a block"
              hint="A short pulse at halfway and again near the end, so you can feel the time passing without looking. Phones only."
              defaultChecked={values.hapticsEnabled}
            />
            <CheckboxField
              id="returnAlertsEnabled"
              label="Tell me when a break has run over"
              hint="A browser notification, then a few reminders if it keeps running. The only one that reaches you in another app, which is where a break usually goes."
              defaultChecked={values.returnAlertsEnabled}
            />
          </div>
        </section>

        <section id="mind" className="scroll-mt-8 space-y-4">
          <div>
            <h2 className="font-display text-title flex items-center gap-1">
              Mind <InfoTip term="mind" />
            </h2>
            <p className="text-muted-foreground text-label">
              Choose which practices appear on the Mind page: all of them, some,
              or none. With all seven off, Mind leaves the sidebar. Nothing you
              have written is deleted when a practice is switched off.
            </p>
          </div>

          <div className="space-y-5">
            <div className="space-y-3">
              <CheckboxField
                id="mindBrainDumpEnabled"
                label="Brain dump"
                hint="A few minutes writing out whatever is in your head, unfiltered. Circle what's actionable and it goes on your task list; the rest folds away. Done on paper counts too."
                checked={mindBrainDumpOn}
                onCheckedChange={setMindBrainDumpOn}
                extra={<ResearchLink guide="braindump" />}
              />
              <ScheduleBlock
                label="Brain dump schedule"
                on={mindBrainDumpOn}
                field={scheduleField(
                  "mindBrainDumpSchedule",
                  values.braindumpSchedule.schedule,
                  values.braindumpSchedule.choice,
                )}
              />
            </div>
            <div className="space-y-3">
              <CheckboxField
                id="mindJournalEnabled"
                label="Journal"
                hint="A quiet, unedited notebook for catching your own thoughts and observations, with optional prompt sparks and starred entries. Each day you write builds the writer's study."
                checked={mindJournalOn}
                onCheckedChange={setMindJournalOn}
              />
              <ScheduleBlock
                label="Journal schedule"
                on={mindJournalOn}
                field={scheduleField(
                  "mindJournalSchedule",
                  values.journalSchedule.schedule,
                  values.journalSchedule.choice,
                )}
              />
            </div>
            <div className="space-y-3">
              <CheckboxField
                id="mindMeditationEnabled"
                label="Meditation"
                hint="Breathing (box, 4-7-8 and more), dhikr, body scan and stillness, from easy to hard, on a full-screen timer. Each day you sit keeps a moonlit garden."
                checked={mindMeditationOn}
                onCheckedChange={setMindMeditationOn}
                extra={<ResearchLink guide="meditate" />}
              />
              <ScheduleBlock
                label="Meditation schedule"
                on={mindMeditationOn}
                field={scheduleField(
                  "mindMeditationSchedule",
                  values.meditationSchedule.schedule,
                  values.meditationSchedule.choice,
                )}
              />
            </div>
            <div className="space-y-3">
              <CheckboxField
                id="mindReadingEnabled"
                label="Reading"
                hint="The books you're reading on a shelf. Log where you started and stopped, and what stayed with you; each book gathers its own notes."
                checked={mindReadingOn}
                onCheckedChange={setMindReadingOn}
              />
              <ScheduleBlock
                label="Reading schedule"
                on={mindReadingOn}
                field={scheduleField(
                  "mindReadingSchedule",
                  values.readingSchedule.schedule,
                  values.readingSchedule.choice,
                )}
              />
            </div>
            <div className="space-y-3">
              <CheckboxField
                id="mindWoopEnabled"
                label="Wishes (WOOP)"
                hint="Wish, Outcome, Obstacle, Plan. For something you want and the thing in you that gets in the way."
                checked={mindWoopOn}
                onCheckedChange={setMindWoopOn}
                extra={<ResearchLink guide="wishes" />}
              />
              <ScheduleBlock
                label="Wishes schedule"
                on={mindWoopOn}
                field={scheduleField(
                  "mindWoopSchedule",
                  values.wishesSchedule.schedule,
                  values.wishesSchedule.choice,
                )}
              />
            </div>
            <div className="space-y-3">
              <CheckboxField
                id="mindDisputationEnabled"
                label="Disputations (ABCDE)"
                hint="For a gloomy thought after a setback: write it down and argue back."
                checked={mindDisputationOn}
                onCheckedChange={setMindDisputationOn}
                extra={<ResearchLink guide="disputations" />}
              />
              <ScheduleBlock
                label="Disputations schedule"
                on={mindDisputationOn}
                field={scheduleField(
                  "mindDisputationSchedule",
                  values.disputationsSchedule.schedule,
                  values.disputationsSchedule.choice,
                )}
              />
            </div>
            <div className="space-y-3">
              <CheckboxField
                id="mindMantraEnabled"
                label="Mantra"
                hint="Up to five grounding sentences you choose beforehand and type out slowly. Opens quietly once when you open the app and haven't done them yet."
                checked={mindMantraOn}
                onCheckedChange={setMindMantraOn}
              />
              <ScheduleBlock
                label="Mantra schedule"
                on={mindMantraOn}
                field={scheduleField(
                  "mindMantraSchedule",
                  values.mantraSchedule.schedule,
                  values.mantraSchedule.choice,
                )}
              />
            </div>
          </div>
        </section>

        <section id="heart" className="scroll-mt-8 space-y-4">
          <div>
            <h2 className="font-display text-title flex items-center gap-1">
              Heart <InfoTip term="heart" />
            </h2>
            <p className="text-muted-foreground text-label">
              Choose which practices appear on the Heart page. With all four
              off, Heart leaves the sidebar. Your prayers, pages and recitation
              days are kept when a practice is switched off.
            </p>
          </div>

          <div className="space-y-5">
            <div id="prayers" className="scroll-mt-8 space-y-3">
              <CheckboxField
                id="prayerRemindersEnabled"
                label="The five daily prayers"
                hint="Fajr, Zuhr, Asr, Maghrib and Isha with their windows for your city, to mark as you pray them. Each day all five are prayed lights a town in the snow. The windows also show on the calendar."
                defaultChecked={values.prayerRemindersEnabled}
              />
              <div className="space-y-2 sm:pl-7">
                <Label htmlFor="prayerCity">Prayer city</Label>
                <Input
                  id="prayerCity"
                  name="prayerCity"
                  type="text"
                  maxLength={80}
                  placeholder="Karachi"
                  defaultValue={values.prayerCity}
                  className="max-w-xs"
                />
                <p className="text-muted-foreground text-label">
                  Times come from the Aladhan API and move with sunrise and sunset on their own. Islamic fasting uses
                  this city too.
                </p>
                {error("prayerCity") && (
                  <p role="alert" className="text-destructive text-label">
                    {error("prayerCity")}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <CheckboxField
                id="mindGratitudeEnabled"
                label="Gratitude"
                hint="A page a day of what was good. Light a lantern for each one."
                checked={gratitudeOn}
                onCheckedChange={setGratitudeOn}
                extra={<ResearchLink guide="gratitude" />}
              />
              {gratitudeOn && (
                <>
                  <div className="space-y-2 sm:pl-7">
                    <p className="text-label flex items-center gap-1 font-medium">
                      Gratitude template <InfoTip term="template" />
                    </p>
                    <PracticeTemplatePicker kind="gratitude" value={gratitude} onChange={setGratitude} />
                  </div>
                  <ScheduleBlock
                    label="Gratitude schedule"
                    on={gratitudeOn}
                    field={scheduleField(
                      "mindGratitudeSchedule",
                      values.gratitudeSchedule.schedule,
                      values.gratitudeSchedule.choice,
                    )}
                  />
                </>
              )}
              <input type="hidden" name="gratitudeTemplate" value={gratitude.template} />
              <input type="hidden" name="gratitudeCount" value={gratitude.count} />
            </div>

            <div className="space-y-3">
              <CheckboxField
                id="mindDuaEnabled"
                label="Du'a"
                hint="A page a day of what you ask Allah for, in English prompts. Once a day; today's page stays editable."
                checked={duaOn}
                onCheckedChange={setDuaOn}
                extra={<ResearchLink guide="dua" />}
              />
              {duaOn && (
                <>
                  <div className="space-y-2 sm:pl-7">
                    <p className="text-label flex items-center gap-1 font-medium">
                      Du&apos;a template <InfoTip term="template" />
                    </p>
                    <PracticeTemplatePicker kind="dua" value={dua} onChange={setDua} />
                  </div>
                  <ScheduleBlock
                    label="Du'a schedule"
                    on={duaOn}
                    field={scheduleField(
                      "mindDuaSchedule",
                      values.duaSchedule.schedule,
                      values.duaSchedule.choice,
                    )}
                  />
                </>
              )}
              <input type="hidden" name="duaTemplate" value={dua.template} />
              <input type="hidden" name="duaCount" value={dua.count} />
            </div>

            <div className="space-y-3">
              <CheckboxField
                id="heartRecitationEnabled"
                label="Daily recitation"
                hint="A set you choose of Quran, remembrance and Prophetic du'as (the three Quls, Ayat al-Kursi, the end of al-Baqarah, Sahih supplications and more) in Arabic with transliteration and translation, said with a counter. Each day you finish it keeps an oasis."
                checked={recitationOn}
                onCheckedChange={setRecitationOn}
              />
              <ScheduleBlock
                label="Daily recitation schedule"
                on={recitationOn}
                field={scheduleField(
                  "heartRecitationSchedule",
                  values.recitationSchedule.schedule,
                  values.recitationSchedule.choice,
                )}
              />
            </div>
          </div>
        </section>

        <section id="body" className="scroll-mt-8 space-y-4">
          <div>
            <h2 className="font-display text-title flex items-center gap-1">
              Body <InfoTip term="body" />
            </h2>
            <p className="text-muted-foreground text-label">
              Choose what appears on the Body page. With all off, Body leaves
              the sidebar and the bottom bar. Your routine, fasts and medicines
              are kept when a section is switched off.
            </p>
          </div>

          <div className="space-y-5">
            <div className="space-y-3">
              <CheckboxField
                id="bodyExercisesEnabled"
                label="Exercises"
                hint="Your corrective week of yoga and dumbbells, and the body-map catalog. Checking off even one exercise counts the day."
                checked={exercisesOn}
                onCheckedChange={setExercisesOn}
              />
              {exercisesOn ? (
                <>
                  <div className="sm:pl-7">
                    <CheckboxField
                      id="bodyExercisesSceneEnabled"
                      label="Show scene (The waterfall grove)"
                      hint="A 14-stage scene that grows by one on each training day you check off at least one exercise, and holds steady on rest days."
                      checked={exercisesSceneOn}
                      onCheckedChange={setExercisesSceneOn}
                    />
                  </div>
                  <div className="space-y-2 sm:pl-7">
                    <p className="text-label font-medium">Exercise schedule</p>
                    <div
                      className="flex flex-wrap items-center gap-1.5"
                      role="group"
                      aria-label="Exercise schedule pattern"
                    >
                      <ModeToggleButton
                        active={exercisesScheduleMode === "weekdays"}
                        onClick={() => setExercisesScheduleMode("weekdays")}
                      >
                        Routine days
                      </ModeToggleButton>
                      <ModeToggleButton
                        active={exercisesScheduleMode === "alternating"}
                        onClick={() => setExercisesScheduleMode("alternating")}
                      >
                        Every other day
                      </ModeToggleButton>
                    </div>
                    {exercisesScheduleMode === "alternating" ? (
                      <div
                        className="flex flex-wrap items-center gap-1.5"
                        role="group"
                        aria-label="Exercise schedule start"
                      >
                        <ModeToggleButton
                          active={exercisesStartOffset === 0}
                          onClick={() => setExercisesStartOffset(0)}
                        >
                          Starts today
                        </ModeToggleButton>
                        <ModeToggleButton
                          active={exercisesStartOffset === 1}
                          onClick={() => setExercisesStartOffset(1)}
                        >
                          Starts tomorrow
                        </ModeToggleButton>
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-micro">
                        Your training days come from your routine on Body.
                        Alternating trains one day, rests the next.
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <input
                  type="hidden"
                  name="bodyExercisesSceneEnabled"
                  value={String(exercisesSceneOn)}
                />
              )}
              <input type="hidden" name="bodyExercisesScheduleMode" value={exercisesScheduleMode} />
              <input
                type="hidden"
                name="bodyExercisesScheduleStartOffset"
                value={exercisesStartOffset}
              />
            </div>

            <div className="space-y-3">
              <CheckboxField
                id="bodyFastingEnabled"
                label="Fasting"
                hint="Intermittent (one eating window a day, by the clock) or Islamic (Fajr to Maghrib). A ring for the fast in progress and a log of real start and end times."
                checked={fastingOn}
                onCheckedChange={setFastingOn}
              />
              {fastingOn ? (
                <div className="space-y-4 sm:pl-7">
                  <CheckboxField
                    id="bodyFastingSceneEnabled"
                    label="Show scene (The olive orchard)"
                    hint="A 14-stage scene that grows by one on each fasting day you complete a fast, and holds steady on off-schedule days."
                    checked={fastingSceneOn}
                    onCheckedChange={setFastingSceneOn}
                  />
                  <FastKindPicker value={fastKind} onChange={setFastKind} />
                  {fastKind === "INTERMITTENT" ? (
                    <div className="space-y-2">
                      <p className="text-label flex items-center gap-1 font-medium">
                        Eating window <InfoTip term="fast-window" />
                      </p>
                      <FastWindowPicker value={fastWindow} onChange={setFastWindow} />
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-label">
                      Fajr and Maghrib come from the prayer city under Heart above, so
                      the fast follows the sun through the year.
                    </p>
                  )}
                  <div className="space-y-2">
                    <p className="text-label font-medium">Fast schedule</p>
                    {scheduleField(
                      "fastSchedule",
                      values.fastingSchedule.schedule,
                      values.fastingSchedule.choice,
                    )}
                    {error("fastDaysOfWeek") && (
                      <p role="alert" className="text-destructive text-label">
                        {error("fastDaysOfWeek")}
                      </p>
                    )}
                  </div>
                  {error("fastEatEnd") && (
                    <p role="alert" className="text-destructive text-label">
                      {error("fastEatEnd")}
                    </p>
                  )}
                </div>
              ) : (
                <input
                  type="hidden"
                  name="bodyFastingSceneEnabled"
                  value={String(fastingSceneOn)}
                />
              )}
              <input type="hidden" name="fastKind" value={fastKind} />
              <input type="hidden" name="fastEatStart" value={fastWindow.eatStart} />
              <input type="hidden" name="fastEatEnd" value={fastWindow.eatEnd} />
              <input type="hidden" name="fastDaysOfWeek" value={fastDays.join(",")} />
              {/* When fasting is switched off, neither picker renders; carry
                  the opening choice so a save never resets the schedule. */}
              {!fastingOn && (
                <input
                  type="hidden"
                  name="fastSchedule"
                  value={JSON.stringify(scheduleChoices["fastSchedule"] ?? values.fastingSchedule.choice)}
                />
              )}
            </div>

            <div className="space-y-3">
              <CheckboxField
                id="bodyMedicinesEnabled"
                label="Medicines"
                hint="Track prescribed medicines with morning, afternoon and night doses, before or after food, and an end date. Shows a daily checklist until each course ends."
                checked={medicinesOn}
                onCheckedChange={setMedicinesOn}
              />
            </div>
          </div>
        </section>

        <section id="skills" className="scroll-mt-8 space-y-4">
          <div>
            <h2 className="font-display text-title flex items-center gap-1">
              Skills <InfoTip term="skills" />
            </h2>
            <p className="text-muted-foreground text-label">
              Choose which skills appear on the Skills page and when each daily
              practice is scheduled. With all three off, Skills leaves the
              sidebar. Your notes, roadmaps, recipes and frog history are kept
              when something is switched off.
            </p>
          </div>

          <div className="space-y-5">
            <div className="space-y-3">
              <CheckboxField
                id="skillDevelopmentEnabled"
                label="Development"
                hint="A little coding or something new learned on your chosen days, logged against a language roadmap. Each day with a note adds to the orbital station."
                checked={skillDevelopmentOn}
                onCheckedChange={setSkillDevelopmentOn}
              />
              <ScheduleBlock
                label="Development schedule"
                on={skillDevelopmentOn}
                field={scheduleField(
                  "skillDevelopmentSchedule",
                  values.developmentSchedule.schedule,
                  values.developmentSchedule.choice,
                )}
              />
            </div>

            <div id="frog" className="scroll-mt-8 space-y-3">
              <CheckboxField
                id="skillFrogEnabled"
                label="Eating the Frog"
                hint="The things that matter most each day, done before anything else. A frog can be a to-do, a habit, or a practice from Mind, Heart, Body or Skills. Every day each frog is eaten, the pond grows."
                checked={skillFrogOn}
                onCheckedChange={setSkillFrogOn}
              />
              {skillFrogOn ? (
                <>
                  <div className="sm:pl-7">
                    <CheckboxField
                      id="frogAtClose"
                      label="Choose tomorrow's frogs when I close the day"
                      hint="Closing the day asks for tomorrow's frogs, so the morning starts already decided. Off, you choose them on the day itself, on Today or on Skills."
                      checked={frogAtClose}
                      onCheckedChange={setFrogAtClose}
                    />
                  </div>
                  <ScheduleBlock
                    label="Eating the Frog schedule"
                    on={skillFrogOn}
                    field={scheduleField(
                      "skillFrogSchedule",
                      values.frogSchedule.schedule,
                      values.frogSchedule.choice,
                    )}
                  />
                </>
              ) : (
                <input type="hidden" name="frogAtClose" value={String(frogAtClose)} />
              )}
            </div>

            <div id="cooking" className="scroll-mt-8 space-y-3">
              <CheckboxField
                id="skillCookingEnabled"
                label="Cooking"
                hint="Your recipe book: keep recipes with their ingredients and how long each one takes. Recipes are kept when Cooking is switched off."
                checked={skillCookingOn}
                onCheckedChange={setSkillCookingOn}
              />
            </div>
          </div>
        </section>

        <section id="close" className="scroll-mt-8 space-y-4">
          <div>
            <h2 className="font-display text-title flex items-center gap-1">
              Close the day <InfoTip term="endingSummary" />
            </h2>
            <p className="text-muted-foreground text-label">
              Review how the day went before setting it down. Everything you
              write stays in Statistics and shows up the next day on Today and
              Day.
            </p>
          </div>

          <CheckboxField
            id="endingSummaryEnabled"
            label="Ending summary"
            hint="When closing the day, compare today's habits and hours against your monthly and weekday averages, note what worked, what to try tomorrow, and what to avoid — and count the summary itself as a daily habit in Statistics."
            defaultChecked={values.endingSummaryEnabled}
          />
        </section>

        <section id="stats" className="scroll-mt-8 space-y-4">
          <div>
            <h2 className="font-display text-title">Statistics</h2>
            <p className="text-muted-foreground text-label">
              How many days each rolling window on the Statistics page shows at
              once. Defaults to 1 week so the overview stays quick to scan.
            </p>
          </div>

          <div className="max-w-xs space-y-2">
            <Label htmlFor="statsWindowDays">Default range</Label>
            <Select
              name="statsWindowDays"
              defaultValue={String(values.statsWindowDays)}
            >
              <SelectTrigger id="statsWindowDays" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATS_WINDOW_OPTIONS.map((option) => (
                  <SelectItem key={option.days} value={String(option.days)}>
                    {option.label} ({option.days} days)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {error("statsWindowDays") && (
              <p role="alert" className="text-destructive text-label">
                {error("statsWindowDays")}
              </p>
            )}
          </div>
        </section>

        <div className="border-border border-t pt-6">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save settings"}
          </Button>
        </div>
      </form>

      <section className="mt-16 space-y-4">
        <div>
          <h2 className="font-display text-title">Danger zone</h2>
          <p className="text-muted-foreground text-label">
            Wipes every day you have logged and every minute on the clock —
            done days, missed days, feedback notes and streaks. Habits,
            schedules and settings stay exactly as they are.
          </p>
        </div>
        <ResetProgressButton />
      </section>
    </>
  );
}

/** A practice's schedule block: the label the choice describes (“Every other
 *  day”, “Mon, Wed, Fri”) and the picker under it, indented under the
 *  practice's switch. Renders nothing while the practice is off — its
 *  schedule simply isn't this save's business. */
function ScheduleBlock({
  label,
  on,
  field,
}: {
  label: string;
  on: boolean;
  field: React.ReactNode;
}) {
  if (!on) return null;
  return (
    <div className="space-y-2 sm:pl-7">
      <p className="text-label font-medium">{label}</p>
      {field}
    </div>
  );
}

function ModeToggleButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={
        active
          ? "focus-visible:ring-ring rounded-full border border-primary bg-accent px-3 py-1 text-micro font-medium text-accent-foreground transition-colors focus-visible:ring-2 focus-visible:outline-none"
          : "focus-visible:ring-ring text-muted-foreground hover:bg-muted/60 hover:text-foreground rounded-full border border-border px-3 py-1 text-micro font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
      }
    >
      {children}
    </button>
  );
}

function NumberField({
  id,
  label,
  suffix,
  defaultValue,
  min,
  max,
  error,
}: {
  id: string;
  label: string;
  suffix: string;
  defaultValue: number;
  min: number;
  max: number;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          name={id}
          type="number"
          min={min}
          max={max}
          defaultValue={defaultValue}
          className="w-24 text-center tabular-nums"
        />
        <span className="text-muted-foreground text-label">{suffix}</span>
      </div>
      {error && (
        <p role="alert" className="text-destructive text-label">
          {error}
        </p>
      )}
    </div>
  );
}

function CheckboxField({
  id,
  label,
  hint,
  defaultChecked,
  checked,
  onCheckedChange,
  extra,
}: {
  id: string;
  label: string;
  hint: string;
  /** Under the hint: a "Research on this" link, say. */
  extra?: React.ReactNode;
  defaultChecked?: boolean;
  /** Controlled, when something else on the form depends on the box. */
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start gap-3">
      <Checkbox
        id={id}
        name={id}
        {...(checked === undefined
          ? { defaultChecked }
          : { checked, onCheckedChange: (next) => onCheckedChange?.(next === true) })}
      />
      <div className="grid gap-0.5">
        <Label htmlFor={id} className="font-normal">
          {label}
        </Label>
        <p className="text-muted-foreground text-label">{hint}</p>
        {extra}
      </div>
    </div>
  );
}
