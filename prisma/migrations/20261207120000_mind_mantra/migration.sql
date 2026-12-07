-- Mind: daily mantra practice (typing chosen sentences once a day).
-- Additive only: two User columns and two new tables.

-- AlterTable
ALTER TABLE "User" ADD COLUMN "mindMantraEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "mantraSet" JSONB;

-- CreateTable
CREATE TABLE "MantraLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "items" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MantraLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomMantra" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomMantra_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MantraLog_userId_date_key" ON "MantraLog"("userId", "date");

-- CreateIndex
CREATE INDEX "MantraLog_userId_date_idx" ON "MantraLog"("userId", "date");

-- CreateIndex
CREATE INDEX "CustomMantra_userId_archivedAt_idx" ON "CustomMantra"("userId", "archivedAt");

-- AddForeignKey
ALTER TABLE "MantraLog" ADD CONSTRAINT "MantraLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomMantra" ADD CONSTRAINT "CustomMantra_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
