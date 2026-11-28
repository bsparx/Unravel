-- AlterTable
ALTER TABLE "ExerciseRoutine" ADD COLUMN "focusParts" "BodyPart"[] DEFAULT ARRAY[]::"BodyPart"[];
