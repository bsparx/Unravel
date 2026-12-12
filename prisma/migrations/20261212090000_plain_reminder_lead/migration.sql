-- A plain reminder gets the same lead time a subscription has: /day starts
-- warning this many days out, 1 by default. Subscriptions keep their own
-- column on the Subscription row, untouched.

-- AlterTable
ALTER TABLE "Reminder" ADD COLUMN "remindDaysBefore" INTEGER NOT NULL DEFAULT 1;
