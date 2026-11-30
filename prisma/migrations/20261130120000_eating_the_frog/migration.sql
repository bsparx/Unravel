-- Eating the Frog joins Skills: up to five frogs a day, each a to-do, a habit
-- or a practice, and two settings. Additive only: DayLog.selectedTaskId (the
-- old "one thing") stays where it is, and every day it was set is copied in
-- as that day's frog, so the pond starts with the frogs already eaten.

-- AlterTable
ALTER TABLE "User" ADD COLUMN "frogAtClose" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "frogCount" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "Frog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "position" INTEGER NOT NULL,
    "taskId" TEXT,
    "practice" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Frog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Frog_userId_date_idx" ON "Frog"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Frog_userId_date_taskId_key" ON "Frog"("userId", "date", "taskId");

-- CreateIndex
CREATE UNIQUE INDEX "Frog_userId_date_practice_key" ON "Frog"("userId", "date", "practice");

-- AddForeignKey
ALTER TABLE "Frog" ADD CONSTRAINT "Frog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Frog" ADD CONSTRAINT "Frog_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Every "one thing" chosen so far becomes that day's frog.
INSERT INTO "Frog" ("id", "userId", "date", "position", "taskId", "createdAt")
SELECT 'daylog_' || "id", "userId", "date", 0, "selectedTaskId", COALESCE("selectedAt", "createdAt")
FROM "DayLog"
WHERE "selectedTaskId" IS NOT NULL
ON CONFLICT DO NOTHING;
