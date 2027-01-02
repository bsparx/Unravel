-- AlterTable
-- Journal on /mind: switchable and schedulable like the other Mind practices,
-- with a dedicated MindJournalEntry table for freeform daily reflections.
ALTER TABLE "User"
ADD COLUMN "mindJournalEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "mindJournalSchedule" JSONB;

-- CreateTable
CREATE TABLE "MindJournalEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "title" TEXT,
    "body" TEXT NOT NULL,
    "prompt" TEXT,
    "starred" BOOLEAN NOT NULL DEFAULT false,
    "minutes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MindJournalEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MindJournalEntry_userId_date_idx" ON "MindJournalEntry"("userId", "date");

-- CreateIndex
CREATE INDEX "MindJournalEntry_userId_starred_createdAt_idx" ON "MindJournalEntry"("userId", "starred", "createdAt");

-- AddForeignKey
ALTER TABLE "MindJournalEntry" ADD CONSTRAINT "MindJournalEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
