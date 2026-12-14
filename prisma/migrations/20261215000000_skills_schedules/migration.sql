-- AlterTable
-- Skills (Development & Eating the Frog): switchable in Settings and
-- schedulable with the same JSON schedule shape as Mind and Heart
-- (lib/practice-schedule.ts). Null schedule means every day; enabled defaults
-- to true so existing accounts keep both skills on without backfill.
ALTER TABLE "User"
ADD COLUMN "skillDevelopmentEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "skillDevelopmentSchedule" JSONB,
ADD COLUMN "skillFrogEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "skillFrogSchedule" JSONB;
