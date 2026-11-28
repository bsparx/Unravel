import { NextResponse } from "next/server";

import { getStatsOverview } from "@/app/(app)/stats/_lib/queries";
import { authenticateDesktopRequest } from "@/lib/desktop-auth";
import { DESKTOP_STATS_WINDOW_DAYS } from "@/lib/stats-summary";

/**
 * 2-week (14-day) rolling Statistics overview for the Ubuntu desktop companion,
 * powered by `getStatsOverview` with a fixed 14-day window independent of the
 * web app's configurable `/stats` range setting.
 */
export async function GET(request: Request) {
  const ctx = await authenticateDesktopRequest(request);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const endParam = url.searchParams.get("end");
  const overview = await getStatsOverview(
    ctx.user,
    endParam,
    DESKTOP_STATS_WINDOW_DAYS,
  );

  return NextResponse.json(overview);
}
