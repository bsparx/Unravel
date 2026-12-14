import Link from "next/link";
import { Settings2 } from "lucide-react";

import { InfoTip } from "@/components/info-tip";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getFrogView } from "@/lib/frogs-data";
import {
  describeSchedule,
  practiceSchedule,
  resolveDayTabs,
} from "@/lib/practice-schedule";
import { enabledSkillTabs, type SkillEnabled, type SkillTab } from "@/lib/skill-tabs";
import { getDevelopment, skillsEnabled } from "@/lib/skills-data";

import { SkillsBoard } from "./_components/skills-board";

export const metadata = { title: "Skills" };

/**
 * The skills being cultivated, a little every day, one tab each. The first
 * is Development: pick a language, write down what you learned or built in
 * it, and cross topics off its roadmap. Each day with a note adds a part to
 * an orbital station (lib/scenes.ts), the same sixty-stage rule as every
 * other practice (lib/tending.ts). The second is Eating the Frog: the day's
 * most important things, done first, and a pond that comes alive for every
 * day they're all eaten (lib/frogs.ts).
 */
export default async function SkillsPage({ searchParams }: PageProps<"/skills">) {
  const user = await requireUser();
  const enabled = skillsEnabled(user);
  // Next 16: searchParams is a Promise.
  const [params, development, frog] = await Promise.all([
    searchParams,
    getDevelopment(user),
    getFrogView(user),
  ]);
  const raw = Array.isArray(params.tab) ? params.tab[0] : params.tab;

  const enabledTabs = enabledSkillTabs(enabled);
  const scheduledToday: Record<SkillTab, boolean> = {
    development: development.tending.todayScheduled,
    frog: frog.tending.todayScheduled,
  };
  const { activeTabs, offDayTabs, initialTab } = resolveDayTabs(
    enabledTabs,
    (tab) => scheduledToday[tab],
    raw,
  );
  const scheduleLabels: Record<SkillTab, string> = {
    development: describeSchedule(practiceSchedule(user, "development")),
    frog: describeSchedule(practiceSchedule(user, "frog")),
  };
  const activeEnabled: SkillEnabled = {
    development: activeTabs.includes("development"),
    frog: activeTabs.includes("frog"),
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8 md:px-8 md:py-12">
      <header className="mb-8">
        <h1 className="text-display">
          Skills <InfoTip term="skills" className="ml-1" />
        </h1>
        {enabledTabs.length > 0 && activeTabs.length > 0 && (
          <p className="text-muted-foreground mt-2 max-w-prose text-body">
            {intro(activeEnabled)}
          </p>
        )}
      </header>

      {enabledTabs.length > 0 ? (
        <SkillsBoard
          initialTab={initialTab}
          activeTabs={activeTabs}
          offDayTabs={offDayTabs}
          view={{ enabled, scheduleLabels, development, frog }}
        />
      ) : (
        <div className="border-border mx-auto max-w-md rounded-2xl border border-dashed px-6 py-14 text-center">
          <p className="font-display text-2xl">Skills is switched off</p>
          <p className="text-muted-foreground mt-2 text-body">
            Development and Eating the Frog can each be turned on in Settings, together or on their own.
          </p>
          <Button asChild className="mt-6 rounded-full">
            <Link href="/settings#skills">
              <Settings2 className="size-4" aria-hidden />
              Choose skills
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}

function intro(enabled: SkillEnabled): string {
  if (enabled.development && enabled.frog) {
    return "The skills you're building, a little every day. Write down what you learned, eat your frog first, and watch it add up.";
  }
  return enabled.development
    ? "Write down what you learned or built today, and watch the station grow."
    : "The things that matter most today, done before anything else.";
}
