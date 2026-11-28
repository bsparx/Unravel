import { requireUser } from "@/lib/auth";

import { StatsDashboard } from "./_components/stats-dashboard";
import { getStatsOverview } from "./_lib/queries";

export const metadata = { title: "Statistics" };

export default async function StatsPage({
  searchParams,
}: PageProps<"/stats">) {
  const user = await requireUser();

  // Next 16: searchParams is a Promise. Defaults to the latest rolling window
  // (1 week by default, configurable in Settings); older windows are reached
  // through the explicit "Previous" link.
  const params = await searchParams;
  const endParam = Array.isArray(params.end) ? params.end[0] : params.end;

  const overview = await getStatsOverview(user, endParam);

  return (
    <StatsDashboard
      key={`${overview.windowDays}:${overview.endISO}`}
      data={overview}
    />
  );
}
