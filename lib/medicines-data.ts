import type { User } from "@/lib/generated/prisma/client";
import {
  formatDateWithWeekday,
  formatFullDate,
  minuteOfDayLocal,
  toISODate,
  todayLocal,
} from "@/lib/dates";
import { prisma } from "@/lib/db";
import {
  countTodayDoses,
  currentMedicineSlot,
  daysLeftLabel,
  doseForSlot,
  isMedicineActiveOn,
  MEDICINE_SLOTS,
  type MedicineFoodTimingId,
  type MedicineSlotId,
} from "@/lib/medicines";

export type MedicineItem = {
  id: string;
  name: string;
  morningDose: string | null;
  afternoonDose: string | null;
  nightDose: string | null;
  foodTiming: MedicineFoodTimingId;
  endDateISO: string;
  /** "Thu 24 Dec" */
  endDateLabel: string;
  /** "Last day" / "4 days left" for active medicines; null when finished. */
  daysLeftLabel: string | null;
  notes: string | null;
  active: boolean;
  /** Slots taken today that are still scheduled on this medicine. */
  takenSlots: MedicineSlotId[];
};

export type MedicineSlotGroup = {
  slot: MedicineSlotId;
  items: {
    medicineId: string;
    name: string;
    dose: string;
    foodTiming: MedicineFoodTimingId;
    notes: string | null;
    daysLeftLabel: string;
    isLastDay: boolean;
    taken: boolean;
  }[];
};

export type MedicinesView = {
  todayISO: string;
  /** "Thursday, 17 December" */
  todayLabel: string;
  currentSlot: MedicineSlotId;
  active: MedicineItem[];
  finished: MedicineItem[];
  groups: MedicineSlotGroup[];
  totalDoses: number;
  takenDoses: number;
  remainingDoses: number;
};

export async function getMedicines(
  user: Pick<User, "id" | "timezone">,
  now: Date = new Date(),
): Promise<MedicinesView> {
  const today = todayLocal(user.timezone, now);
  const todayISO = toISODate(today);
  const currentSlot = currentMedicineSlot(minuteOfDayLocal(user.timezone, now));

  const [medicines, todayLogs] = await Promise.all([
    prisma.medicine.findMany({
      where: { userId: user.id },
      orderBy: [{ endDate: "asc" }, { createdAt: "asc" }],
    }),
    prisma.medicineLog.findMany({
      where: { userId: user.id, date: today },
      select: { medicineId: true, slot: true },
    }),
  ]);

  const logsByMedicine = new Map<string, Set<MedicineSlotId>>();
  for (const log of todayLogs) {
    let set = logsByMedicine.get(log.medicineId);
    if (!set) {
      set = new Set();
      logsByMedicine.set(log.medicineId, set);
    }
    set.add(log.slot);
  }

  const active: MedicineItem[] = [];
  const finished: MedicineItem[] = [];

  for (const med of medicines) {
    const isActive = isMedicineActiveOn(med.endDate, today);
    const logged = logsByMedicine.get(med.id);
    const takenSlots = isActive
      ? MEDICINE_SLOTS.filter((slot) => Boolean(doseForSlot(med, slot)) && Boolean(logged?.has(slot)))
      : [];

    const item: MedicineItem = {
      id: med.id,
      name: med.name,
      morningDose: med.morningDose,
      afternoonDose: med.afternoonDose,
      nightDose: med.nightDose,
      foodTiming: med.foodTiming,
      endDateISO: toISODate(med.endDate),
      endDateLabel: formatDateWithWeekday(med.endDate),
      daysLeftLabel: isActive ? daysLeftLabel(med.endDate, today) : null,
      notes: med.notes,
      active: isActive,
      takenSlots,
    };

    if (isActive) active.push(item);
    else finished.push(item);
  }

  // Show most recently finished first inside the collapsed Finished drawer.
  finished.reverse();

  const groups: MedicineSlotGroup[] = MEDICINE_SLOTS.map((slot) => ({
    slot,
    items: active.flatMap((med) => {
      const dose = doseForSlot(med, slot);
      if (!dose) return [];
      const remaining = med.daysLeftLabel ?? "Last day";
      return [
        {
          medicineId: med.id,
          name: med.name,
          dose,
          foodTiming: med.foodTiming,
          notes: med.notes,
          daysLeftLabel: remaining,
          isLastDay: remaining === "Last day",
          taken: med.takenSlots.includes(slot),
        },
      ];
    }),
  }));

  const counts = countTodayDoses(active);

  return {
    todayISO,
    todayLabel: formatFullDate(today),
    currentSlot,
    active,
    finished,
    groups,
    totalDoses: counts.total,
    takenDoses: counts.taken,
    remainingDoses: counts.remaining,
  };
}
