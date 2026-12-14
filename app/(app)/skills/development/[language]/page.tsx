import { notFound, redirect } from "next/navigation";

import { requireUser } from "@/lib/auth";
import { DEV_LANGUAGES, isDevLanguage } from "@/lib/dev-roadmaps";
import { getDevRoadmap } from "@/lib/skills-data";

import { RoadmapBoard } from "./_components/roadmap-board";

export async function generateMetadata({ params }: PageProps<"/skills/development/[language]">) {
  const { language } = await params;
  return { title: isDevLanguage(language) ? `${DEV_LANGUAGES[language].name} roadmap` : "Roadmap" };
}

/**
 * One language's roadmap, from the first variable to entry-level job skills:
 * every topic to cross off, and every note written in it, filed under its
 * module. Its own page rather than a dialog, because it's long and worth
 * coming back to.
 */
export default async function RoadmapPage({ params }: PageProps<"/skills/development/[language]">) {
  const { language } = await params;
  if (!isDevLanguage(language)) notFound();
  const user = await requireUser();
  if (!user.skillDevelopmentEnabled) redirect("/skills");
  const view = await getDevRoadmap(user, language);

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 md:px-8 md:py-12">
      <RoadmapBoard view={view} />
    </div>
  );
}
