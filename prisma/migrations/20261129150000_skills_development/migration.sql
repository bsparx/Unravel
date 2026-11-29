-- Skills joins the app with its first skill, Development: one note per thing
-- learned, and one row per roadmap topic crossed off. Additive only.
-- CreateTable
CREATE TABLE "DevLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "language" TEXT NOT NULL,
    "moduleId" TEXT,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DevLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DevTopicCheck" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DevTopicCheck_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DevLog_userId_date_idx" ON "DevLog"("userId", "date");

-- CreateIndex
CREATE INDEX "DevLog_userId_language_idx" ON "DevLog"("userId", "language");

-- CreateIndex
CREATE UNIQUE INDEX "DevTopicCheck_userId_topicId_key" ON "DevTopicCheck"("userId", "topicId");

-- AddForeignKey
ALTER TABLE "DevLog" ADD CONSTRAINT "DevLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevTopicCheck" ADD CONSTRAINT "DevTopicCheck_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
