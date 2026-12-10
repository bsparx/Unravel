-- A subscription becomes one type of reminder. Rename in place so the
-- existing rows (and their ids) survive, and backfill the type as SUBSCRIPTION.

-- CreateEnum
CREATE TYPE "ReminderType" AS ENUM ('SUBSCRIPTION');

-- RenameTable
ALTER TABLE "Subscription" RENAME TO "Reminder";

-- RenameForeignKey
ALTER TABLE "Reminder" RENAME CONSTRAINT "Subscription_userId_fkey" TO "Reminder_userId_fkey";

-- RenameIndex
ALTER INDEX "Subscription_pkey" RENAME TO "Reminder_pkey";
ALTER INDEX "Subscription_userId_cancelledAt_renewsOn_idx" RENAME TO "Reminder_userId_cancelledAt_renewsOn_idx";

-- AddColumn
ALTER TABLE "Reminder" ADD COLUMN "type" "ReminderType" NOT NULL DEFAULT 'SUBSCRIPTION';
