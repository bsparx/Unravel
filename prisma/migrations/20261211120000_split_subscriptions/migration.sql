-- A reminder is a task and the day it's for. A subscription is a reminder of
-- type SUBSCRIPTION that also bills on a cycle, so its price, account and lead
-- time move into a 1-1 Subscription row. The two existing subscriptions keep
-- their ids, so each one becomes its own subscription row.

-- CreateTable
CREATE TABLE "Subscription" (
    "reminderId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "cycle" "SubscriptionCycle" NOT NULL DEFAULT 'MONTHLY',
    "accountEmail" TEXT,
    "remindDaysBefore" INTEGER NOT NULL DEFAULT 7,
    "note" TEXT,
    "cancelledAt" TIMESTAMP(3),

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("reminderId")
);

-- Copy the subscription details across.
INSERT INTO "Subscription" ("reminderId", "amountCents", "cycle", "accountEmail", "remindDaysBefore", "note", "cancelledAt")
SELECT "id", "amountCents", "cycle", "accountEmail", "remindDaysBefore", "note", "cancelledAt"
FROM "Reminder"
WHERE "type" = 'SUBSCRIPTION';

-- DropIndex
DROP INDEX "Reminder_userId_cancelledAt_renewsOn_idx";

-- AlterTable
ALTER TABLE "Reminder" DROP COLUMN "amountCents",
DROP COLUMN "cycle",
DROP COLUMN "accountEmail",
DROP COLUMN "remindDaysBefore",
DROP COLUMN "note",
DROP COLUMN "cancelledAt";

-- RenameColumn
ALTER TABLE "Reminder" RENAME COLUMN "name" TO "title";
ALTER TABLE "Reminder" RENAME COLUMN "renewsOn" TO "date";

-- AlterEnum: PLAIN becomes a type, and it becomes the default.
CREATE TYPE "ReminderType_new" AS ENUM ('PLAIN', 'SUBSCRIPTION');
ALTER TABLE "Reminder" ALTER COLUMN "type" DROP DEFAULT;
ALTER TABLE "Reminder" ALTER COLUMN "type" TYPE "ReminderType_new" USING ("type"::text::"ReminderType_new");
DROP TYPE "ReminderType";
ALTER TYPE "ReminderType_new" RENAME TO "ReminderType";
ALTER TABLE "Reminder" ALTER COLUMN "type" SET DEFAULT 'PLAIN';

-- CreateIndex
CREATE INDEX "Reminder_userId_date_idx" ON "Reminder"("userId", "date");

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_reminderId_fkey" FOREIGN KEY ("reminderId") REFERENCES "Reminder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
