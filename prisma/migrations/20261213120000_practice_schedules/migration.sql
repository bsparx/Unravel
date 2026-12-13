-- AlterTable
-- Per-practice schedules (lib/practice-schedule.ts): each Mind/Heart practice
-- gains a small JSON schedule — picked weekdays, or an every-other-day run
-- anchored on its first "on" day. Null is every day, exactly as before, so
-- existing rows need no backfill. Fasting gains the mode beside its existing
-- fastDaysOfWeek weekdays.
ALTER TABLE "User"
ADD COLUMN "mindBrainDumpSchedule" JSONB,
ADD COLUMN "mindMeditationSchedule" JSONB,
ADD COLUMN "mindReadingSchedule" JSONB,
ADD COLUMN "mindWoopSchedule" JSONB,
ADD COLUMN "mindDisputationSchedule" JSONB,
ADD COLUMN "mindMantraSchedule" JSONB,
ADD COLUMN "mindGratitudeSchedule" JSONB,
ADD COLUMN "mindDuaSchedule" JSONB,
ADD COLUMN "heartRecitationSchedule" JSONB,
ADD COLUMN "fastScheduleMode" TEXT NOT NULL DEFAULT 'weekdays',
ADD COLUMN "fastAlternatingAnchor" TEXT,
ADD COLUMN "bodyExercisesScheduleMode" TEXT NOT NULL DEFAULT 'weekdays',
ADD COLUMN "bodyExercisesScheduleStartOffset" INTEGER NOT NULL DEFAULT 0;
