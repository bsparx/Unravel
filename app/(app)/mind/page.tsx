import Link from "next/link";
import { redirect } from "next/navigation";
import { Settings2 } from "lucide-react";

import { InfoTip } from "@/components/info-tip";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getMind, type MindEnabled } from "@/lib/mind-data";
import { MIND_TABS, type MindTab } from "@/lib/mind-tabs";
import { resolveDayTabs } from "@/lib/practice-schedule";

import { MindBoard } from "./_components/mind-board";

export const metadata = { title: "Mind" };

/**
 * Up to five practices for the inside of the head, each one switchable in
 * Settings. A brain dump empties your head onto the page for a few minutes
 * and folds it away. Meditation is a full-screen timer that grows a garden; Reading
 * is a shelf of books, each gathering its own notes (/mind/books/[id]).
 *
 * Wishes are WOOPs (Oettingen): something you want, the best of having it,
 * the obstacle in you, and the if-then plan for it. Disputations are ABCDEs
 * (Seligman): a setback, the belief it set off, and the argument back. None
 * is tied to a task or a habit on purpose: this page is for what you want
 * and how you think. Gratitude and du'a moved to /heart.
 */
export default async function MindPage({ searchParams }: PageProps<"/mind">) {
  const user = await requireUser();
  // Next 16: searchParams is a Promise.
  const [params, view] = await Promise.all([searchParams, getMind(user)]);
  const raw = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  // Gratitude and du'a live on Heart now; an old link follows them there.
  if (raw === "gratitude" || raw === "dua") redirect(`/heart?tab=${raw}`);

  const enabledTabs = MIND_TABS.filter((tab) => view.enabled[tab]);
  const scheduledToday: Record<MindTab, boolean> = {
    braindump: view.braindump.tending.todayScheduled,
    journal: view.journal.tending.todayScheduled,
    meditate: view.meditation.tending.todayScheduled,
    reading: view.reading.tending.todayScheduled,
    wishes: view.wishTending.todayScheduled,
    disputations: view.disputationTending.todayScheduled,
    mantra: view.mantra.tending.todayScheduled,
  };
  const { activeTabs, offDayTabs, initialTab } = resolveDayTabs(
    enabledTabs,
    (tab) => scheduledToday[tab],
    raw,
  );

  // Describe only the practices scheduled today when any are active.
  const activeEnabled: MindEnabled = {
    braindump: activeTabs.includes("braindump"),
    journal: activeTabs.includes("journal"),
    meditate: activeTabs.includes("meditate"),
    reading: activeTabs.includes("reading"),
    wishes: activeTabs.includes("wishes"),
    disputations: activeTabs.includes("disputations"),
    mantra: activeTabs.includes("mantra"),
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8 md:px-8 md:py-12">
      <header className="mb-8">
        <h1 className="text-display">
          Mind <InfoTip term="mind" className="ml-1" />
        </h1>
        {enabledTabs.length > 0 && activeTabs.length > 0 && (
          <p className="text-muted-foreground mt-2 max-w-prose text-body">{intro(activeEnabled)}</p>
        )}
      </header>

      {enabledTabs.length > 0 ? (
        <MindBoard
          initialTab={initialTab}
          activeTabs={activeTabs}
          offDayTabs={offDayTabs}
          view={view}
        />
      ) : (
        <div className="border-border mx-auto max-w-md rounded-2xl border border-dashed px-6 py-14 text-center">
          <p className="font-display text-2xl">Mind is switched off</p>
          <p className="text-muted-foreground mt-2 text-body">
            Brain dump, journal, meditation, reading, wishes, disputations and mantra can each be turned on in Settings, in any mix.
          </p>
          <Button asChild className="mt-6 rounded-full">
            <Link href="/settings#mind">
              <Settings2 className="size-4" aria-hidden />
              Choose practices
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}

/** One or two lines built from what's switched on. */
function intro(enabled: MindEnabled): string {
  const dump = enabled.braindump ? "A few minutes to empty your head, and a balloon that rises with it." : "";
  const journal = enabled.journal ? "A quiet notebook for your own unedited thoughts." : "";
  const sit = enabled.meditate ? "Time to sit and breathe, and a garden that grows with it." : "";
  const read = enabled.reading ? "The books you're reading, and what you take from each." : "";
  const other = [
    enabled.wishes && "wishes you plan for",
    enabled.disputations && "the thoughts you argue back",
    enabled.mantra && "the mantras you type to ground your day",
  ].filter(Boolean) as string[];

  const second =
    other.length === 0
      ? ""
      : `${
          other.length === 1
            ? other[0]
            : `${other.slice(0, -1).join(", ")} and ${other.at(-1)}`
        }.`.replace(/^./, (c) => c.toUpperCase());
  return [dump, journal, sit, read, second].filter(Boolean).join(" ");
}
