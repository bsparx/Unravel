import { requireUser } from "@/lib/auth";
import { normalizeTierlist, tierlistEnabledMap } from "@/lib/tierlist";

import { TierlistBoard } from "./_components/tierlist-board";

export const metadata = { title: "Tierlist" };

export default async function SettingsTierlistPage() {
  const user = await requireUser();
  const initialTierlist = normalizeTierlist(user.habitTierlist);
  const enabledByHabit = tierlistEnabledMap(user);

  return (
    <TierlistBoard
      initialTierlist={initialTierlist}
      enabledByHabit={enabledByHabit}
    />
  );
}
