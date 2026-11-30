import { InfoTip } from "@/components/info-tip";
import { requireUser } from "@/lib/auth";
import { SKILL_TABS, type SkillTab } from "@/lib/skill-tabs";
import { getFrogView } from "@/lib/frogs-data";
import { getDevelopment } from "@/lib/skills-data";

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
  // Next 16: searchParams is a Promise.
  const [params, development, frog] = await Promise.all([searchParams, getDevelopment(user), getFrogView(user)]);
  const raw = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const tab: SkillTab = SKILL_TABS.find((value) => value === raw) ?? SKILL_TABS[0];

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8 md:px-8 md:py-12">
      <header className="mb-8">
        <h1 className="text-display">
          Skills <InfoTip term="skills" className="ml-1" />
        </h1>
        <p className="text-muted-foreground mt-2 max-w-prose text-body">
          The skills you&apos;re building, a little every day. Write down what you learned, eat your frog first, and watch it add up.
        </p>
      </header>

      <SkillsBoard initialTab={tab} view={{ development, frog }} />
    </div>
  );
}
