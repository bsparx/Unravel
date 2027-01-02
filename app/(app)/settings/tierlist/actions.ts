"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { TierlistState } from "@/lib/tierlist";
import { tierlistSchema } from "@/lib/validation";

export type SaveTierlistResult =
  | { ok: true; state: TierlistState }
  | { ok: false; message: string };

export async function saveTierlist(
  payload: TierlistState,
): Promise<SaveTierlistResult> {
  const user = await requireUser();
  const parsed = tierlistSchema.safeParse(payload);

  if (!parsed.success) {
    return {
      ok: false,
      message: "That tierlist didn't look right. Try again.",
    };
  }

  try {
    await prisma.user.update({
      where: { id: user.id },
      data: { habitTierlist: parsed.data },
    });
  } catch {
    return {
      ok: false,
      message: "Could not save your tierlist right now. Try again.",
    };
  }

  revalidatePath("/settings/tierlist");
  return { ok: true, state: parsed.data };
}
