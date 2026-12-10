import { requireUser } from "@/lib/auth";
import { formatDateWithWeekday, toISODate } from "@/lib/dates";
import { formatMoneyCompact } from "@/lib/money";
import { getReminders, type RemindersOverview } from "@/lib/reminders-data";

import { ReminderList } from "./_components/reminder-list";

export const metadata = { title: "Reminders" };

/** One plain sentence: what's next, and what the subscriptions cost a month. */
function headline(overview: RemindersOverview): string {
  if (overview.rows.length === 0) {
    return "Dates to remember, and the subscriptions that bill you on a cycle.";
  }
  const upcoming = overview.rows.filter(
    (row) => !row.past && !row.subscription?.cancelled,
  );
  if (upcoming.length === 0) return "Nothing coming up.";

  const next = upcoming[0];
  const nextLine = `Next up: ${next.title}, ${formatDateWithWeekday(next.next)}.`;
  const count = overview.activeSubscriptionCount;
  if (count === 0) return nextLine;

  const subscriptions = `${count} subscription${count === 1 ? "" : "s"}`;
  return `About ${formatMoneyCompact(overview.monthlyCents)} a month across ${subscriptions}. ${nextLine}`;
}

export default async function RemindersPage() {
  const user = await requireUser();
  const overview = await getReminders(user);

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8 md:px-8 md:py-12">
      <ReminderList
        rows={overview.rows}
        todayISO={toISODate(overview.today)}
        headline={headline(overview)}
      />
    </div>
  );
}
