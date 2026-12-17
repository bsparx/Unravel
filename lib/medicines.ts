/**
 * Pure medicine rules and display helpers — no Prisma, no React.
 *
 * A medicine has optional free-text doses for morning, afternoon, and night
 * (e.g. "1 tablet", "2 teaspoons", "5 ml"), a food-timing rule, and an
 * inclusive `endDate` stored as a UTC-midnight LocalDate (see lib/dates.ts).
 */

import { diffInDays } from "@/lib/dates";

export const MEDICINE_NAME_MAX = 100;
export const MEDICINE_DOSE_MAX = 60;
export const MEDICINE_NOTES_MAX = 200;

export const MEDICINE_SLOTS = ["MORNING", "AFTERNOON", "NIGHT"] as const;
export type MedicineSlotId = (typeof MEDICINE_SLOTS)[number];

export const MEDICINE_FOOD_TIMINGS = ["BEFORE_FOOD", "AFTER_FOOD", "ANYTIME"] as const;
export type MedicineFoodTimingId = (typeof MEDICINE_FOOD_TIMINGS)[number];

export const SLOT_LABELS: Record<MedicineSlotId, string> = {
  MORNING: "Morning",
  AFTERNOON: "Afternoon",
  NIGHT: "Night",
};

export const FOOD_TIMING_LABELS: Record<MedicineFoodTimingId, string> = {
  BEFORE_FOOD: "Before food",
  AFTER_FOOD: "After food",
  ANYTIME: "Either",
};

export type MedicineDoses = {
  morningDose: string | null;
  afternoonDose: string | null;
  nightDose: string | null;
};

/** The dose text for one slot, or null if not taken then. */
export function doseForSlot(doses: MedicineDoses, slot: MedicineSlotId): string | null {
  switch (slot) {
    case "MORNING":
      return doses.morningDose;
    case "AFTERNOON":
      return doses.afternoonDose;
    case "NIGHT":
      return doses.nightDose;
  }
}

/** Whether a medicine is still active on `today` (inclusive of `endDate`). */
export function isMedicineActiveOn(endDate: Date, today: Date): boolean {
  return diffInDays(endDate, today) >= 0;
}

/**
 * Which part of the day `minuteOfDay` (0–1439) falls in:
 * Morning before 12:00, Afternoon 12:00–17:59, Night 18:00+.
 */
export function currentMedicineSlot(minuteOfDay: number): MedicineSlotId {
  if (minuteOfDay < 12 * 60) return "MORNING";
  if (minuteOfDay < 18 * 60) return "AFTERNOON";
  return "NIGHT";
}

/** Human-readable remaining duration for an active medicine. */
export function daysLeftLabel(endDate: Date, today: Date): string {
  const days = diffInDays(endDate, today);
  if (days <= 0) return "Last day";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

/** "Morning: 1 tablet · Night: 2 tsp" */
export function summarizeDoses(doses: MedicineDoses): string {
  const parts: string[] = [];
  for (const slot of MEDICINE_SLOTS) {
    const dose = doseForSlot(doses, slot);
    if (dose) parts.push(`${SLOT_LABELS[slot]}: ${dose}`);
  }
  return parts.join(" · ");
}

/** Count scheduled and taken doses for today across active medicines. */
export function countTodayDoses(
  activeMedicines: readonly (MedicineDoses & { takenSlots: readonly MedicineSlotId[] })[],
): { total: number; taken: number; remaining: number } {
  let total = 0;
  let taken = 0;
  for (const med of activeMedicines) {
    const takenSet = new Set(med.takenSlots);
    for (const slot of MEDICINE_SLOTS) {
      if (!doseForSlot(med, slot)) continue;
      total += 1;
      if (takenSet.has(slot)) taken += 1;
    }
  }
  return { total, taken, remaining: total - taken };
}
