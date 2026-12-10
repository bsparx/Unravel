-- DropForeignKey
ALTER TABLE "Capture" DROP CONSTRAINT "Capture_userId_fkey";

-- DropForeignKey
ALTER TABLE "Capture" DROP CONSTRAINT "Capture_tagId_fkey";

-- DropForeignKey
ALTER TABLE "Capture" DROP CONSTRAINT "Capture_promotedTaskId_fkey";

-- DropForeignKey
ALTER TABLE "Tag" DROP CONSTRAINT "Tag_userId_fkey";

-- DropTable
DROP TABLE "Capture";

-- DropTable
DROP TABLE "Tag";

-- DropEnum
DROP TYPE "CaptureStatus";
