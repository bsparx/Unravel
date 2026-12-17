"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { parseLocalDate, todayLocal } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { doseForSlot, isMedicineActiveOn, type MedicineSlotId } from "@/lib/medicines";
import {
  fieldErrorsFrom,
  formValues,
  medicineIdSchema,
  medicineSchema,
  toggleMedicineDoseSchema,
  updateMedicineSchema,
  type ActionState,
} from "@/lib/validation";

function invalid(error: Parameters<typeof fieldErrorsFrom>[0]): ActionState {
  return {
    status: "error",
    message: "Some of that didn't look right.",
    fieldErrors: fieldErrorsFrom(error),
  };
}

/** Add a prescribed medicine. */
export async function createMedicine(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = medicineSchema.safeParse(formValues(formData));
  if (!parsed.success) return invalid(parsed.error);

  const endDate = parseLocalDate(parsed.data.endDate);
  if (!endDate) {
    return {
      status: "error",
      message: "Some of that didn't look right.",
      fieldErrors: { endDate: "Pick a valid date." },
    };
  }

  await prisma.medicine.create({
    data: {
      userId: user.id,
      name: parsed.data.name,
      morningDose: parsed.data.morningDose,
      afternoonDose: parsed.data.afternoonDose,
      nightDose: parsed.data.nightDose,
      foodTiming: parsed.data.foodTiming,
      endDate,
      notes: parsed.data.notes,
    },
  });

  revalidatePath("/body");
  return { status: "success", message: `${parsed.data.name} added.` };
}

/** Update an existing prescribed medicine. */
export async function updateMedicine(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = updateMedicineSchema.safeParse(formValues(formData));
  if (!parsed.success) return invalid(parsed.error);

  const endDate = parseLocalDate(parsed.data.endDate);
  if (!endDate) {
    return {
      status: "error",
      message: "Some of that didn't look right.",
      fieldErrors: { endDate: "Pick a valid date." },
    };
  }

  const { count } = await prisma.medicine.updateMany({
    where: { id: parsed.data.id, userId: user.id },
    data: {
      name: parsed.data.name,
      morningDose: parsed.data.morningDose,
      afternoonDose: parsed.data.afternoonDose,
      nightDose: parsed.data.nightDose,
      foodTiming: parsed.data.foodTiming,
      endDate,
      notes: parsed.data.notes,
    },
  });

  if (count === 0) {
    return { status: "error", message: "That medicine no longer exists." };
  }

  revalidatePath("/body");
  return { status: "success", message: "Medicine updated." };
}

/** Remove a medicine and all of its logged doses. */
export async function deleteMedicine(id: string): Promise<ActionState> {
  const user = await requireUser();
  const parsed = medicineIdSchema.safeParse({ id });
  if (!parsed.success) {
    return { status: "error", message: "That medicine no longer exists." };
  }

  await prisma.medicine.deleteMany({
    where: { id: parsed.data.id, userId: user.id },
  });

  revalidatePath("/body");
  return { status: "success", message: "Medicine removed." };
}

/**
 * Mark one scheduled dose as taken or not taken for today (resolved in
 * `user.timezone`). Idempotent so rapid double-clicks can't collide.
 */
export async function toggleMedicineDose(
  medicineId: string,
  slot: MedicineSlotId,
  taken: boolean,
): Promise<ActionState & { taken?: boolean }> {
  const user = await requireUser();
  const parsed = toggleMedicineDoseSchema.safeParse({ medicineId, slot, taken });
  if (!parsed.success) {
    return { status: "error", message: "That dose didn't look right." };
  }

  const today = todayLocal(user.timezone);
  const medicine = await prisma.medicine.findFirst({
    where: { id: parsed.data.medicineId, userId: user.id },
    select: {
      id: true,
      endDate: true,
      morningDose: true,
      afternoonDose: true,
      nightDose: true,
    },
  });

  if (!medicine) {
    return { status: "error", message: "That medicine no longer exists." };
  }
  if (!isMedicineActiveOn(medicine.endDate, today)) {
    return { status: "error", message: "This medicine's course has already ended." };
  }
  if (!doseForSlot(medicine, parsed.data.slot)) {
    return { status: "error", message: "This medicine isn't scheduled for that time of day." };
  }

  if (parsed.data.taken) {
    await prisma.medicineLog.upsert({
      where: {
        medicineId_date_slot: {
          medicineId: medicine.id,
          date: today,
          slot: parsed.data.slot,
        },
      },
      update: {},
      create: {
        userId: user.id,
        medicineId: medicine.id,
        date: today,
        slot: parsed.data.slot,
      },
    });
  } else {
    await prisma.medicineLog.deleteMany({
      where: {
        userId: user.id,
        medicineId: medicine.id,
        date: today,
        slot: parsed.data.slot,
      },
    });
  }

  revalidatePath("/body");
  return { status: "success", taken: parsed.data.taken };
}
