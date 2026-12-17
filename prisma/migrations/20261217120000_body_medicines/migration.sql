-- CreateEnum
CREATE TYPE "MedicineSlot" AS ENUM ('MORNING', 'AFTERNOON', 'NIGHT');

-- CreateEnum
CREATE TYPE "MedicineFoodTiming" AS ENUM ('BEFORE_FOOD', 'AFTER_FOOD', 'ANYTIME');

-- AlterTable
ALTER TABLE "User" ADD COLUMN "bodyMedicinesEnabled" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "Medicine" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "morningDose" TEXT,
    "afternoonDose" TEXT,
    "nightDose" TEXT,
    "foodTiming" "MedicineFoodTiming" NOT NULL DEFAULT 'AFTER_FOOD',
    "endDate" DATE NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Medicine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MedicineLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "medicineId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "slot" "MedicineSlot" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MedicineLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Medicine_userId_endDate_idx" ON "Medicine"("userId", "endDate");

-- CreateIndex
CREATE INDEX "MedicineLog_userId_date_idx" ON "MedicineLog"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "MedicineLog_medicineId_date_slot_key" ON "MedicineLog"("medicineId", "date", "slot");

-- AddForeignKey
ALTER TABLE "Medicine" ADD CONSTRAINT "Medicine_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicineLog" ADD CONSTRAINT "MedicineLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MedicineLog" ADD CONSTRAINT "MedicineLog_medicineId_fkey" FOREIGN KEY ("medicineId") REFERENCES "Medicine"("id") ON DELETE CASCADE ON UPDATE CASCADE;
