"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, NotebookPen } from "lucide-react";

import { InfoTip } from "@/components/info-tip";
import { SceneCard } from "@/components/scenes/scene-card";
import { Progress } from "@/components/ui/progress";
import { DEV_LANGUAGES, DEV_LANGUAGE_KEYS } from "@/lib/dev-roadmaps";
import type { DevLanguageSummary, DevelopmentView } from "@/lib/skills-data";
import { cn } from "@/lib/utils";

import { DevNoteDialog, type NoteTarget } from "./dev-note-dialog";
import { DevNoteList } from "./dev-note-list";
import { LANG_STYLE, LanguageBadge } from "./language-badge";

/**
 * Development: a little coding, or something new learned, every day. Pick a
 * language and write down what you learned; the station gets a part for
 * every day with a note. Under it, a roadmap per language to cross off, and
 * every note so far.
 */
export function DevelopmentPanel({ view }: { view: DevelopmentView }) {
  const [target, setTarget] = useState<NoteTarget | null>(null);
  const todayNotes = view.recent.filter((note) => note.dateISO === view.todayISO);
  const done = todayNotes.length > 0;

  return (
    <div className="space-y-14">
      <SceneCard tab="development" tending={view.tending} note={(day) => view.dayNotes[day.dateISO] ?? null} />

      <section aria-labelledby="dev-today" className="bg-card border-border rounded-2xl border p-5 sm:p-6">
        <div className="mb-4 space-y-1">
          <h2 id="dev-today" className="font-display flex items-center gap-1 text-heading leading-tight">
            {done ? "Noted today" : "What did you learn today?"}
            <InfoTip term="development" />
          </h2>
          <p className="text-muted-foreground text-label">
            {done
              ? `${todayNotes.length === 1 ? "One note" : `${todayNotes.length} notes`} today, and the station keeps the day. Add another if something else clicked.`
              : "Pick the language you worked in and write it down. One line keeps the station."}
          </p>
        </div>
        <div role="group" aria-label="Write a note in" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {DEV_LANGUAGE_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTarget({ kind: "new", language: key })}
              className={cn(
                "group border-border hover:bg-muted/60 focus-visible:ring-ring flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98]",
                key === view.lastLanguage && "bg-muted/40",
              )}
            >
              <LanguageBadge language={key} />
              <span className="min-w-0">
                <span className="text-label block truncate font-medium">{DEV_LANGUAGES[key].name}</span>
                <span className="text-muted-foreground flex items-center gap-1 text-micro">
                  <NotebookPen className="size-3" aria-hidden />
                  Note
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="dev-roadmaps" className="space-y-4">
        <div className="space-y-1">
          <h2 id="dev-roadmaps" className="font-display text-heading leading-tight">
            Roadmaps
          </h2>
          <p className="text-muted-foreground text-label">
            From the first variable to what an entry-level job asks for. Cross topics off as you go, with or without a note.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {view.languages.map((summary) => (
            <li key={summary.key}>
              <RoadmapCard summary={summary} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="dev-journal" className="space-y-4">
        <h2 id="dev-journal" className="font-display text-heading leading-tight">
          Journal
        </h2>
        {view.recent.length > 0 ? (
          <DevNoteList
            notes={view.recent}
            todayISO={view.todayISO}
            yesterdayISO={view.yesterdayISO}
            onEdit={(note) => setTarget({ kind: "edit", note })}
          />
        ) : (
          <p className="border-border text-muted-foreground rounded-2xl border border-dashed px-6 py-10 text-center text-label">
            What you write down gathers here, day by day: your own notes on every language you learn.
          </p>
        )}
      </section>

      {target && (
        <DevNoteDialog
          key={target.kind === "edit" ? target.note.id : `new-${target.language}`}
          target={target}
          todayISO={view.todayISO}
          yesterdayISO={view.yesterdayISO}
          checked={view.checked}
          onClose={() => setTarget(null)}
        />
      )}
    </div>
  );
}

function RoadmapCard({ summary }: { summary: DevLanguageSummary }) {
  const lang = DEV_LANGUAGES[summary.key];
  const percent = summary.total ? Math.round((summary.done / summary.total) * 100) : 0;

  return (
    <Link
      href={`/skills/development/${summary.key}`}
      className="group bg-card border-border hover:border-foreground/20 focus-visible:ring-ring flex h-full flex-col gap-4 rounded-2xl border p-5 transition-[border-color,box-shadow] hover:shadow-sm focus-visible:ring-2 focus-visible:outline-none"
    >
      <div className="flex items-start gap-3">
        <LanguageBadge language={summary.key} />
        <div className="min-w-0 flex-1">
          <p className="text-title font-medium">{lang.name}</p>
          <p className="text-muted-foreground line-clamp-2 text-micro">{lang.tagline}</p>
        </div>
        <ArrowRight
          className="text-muted-foreground mt-1 size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </div>

      <div className="space-y-1.5">
        <div className="text-muted-foreground flex items-baseline justify-between text-micro tabular-nums">
          <span>
            {summary.done} of {summary.total} topics
          </span>
          <span>{percent}%</span>
        </div>
        <Progress value={percent} aria-label={`${lang.name}: ${percent}% of the roadmap`} className={cn("h-1.5", LANG_STYLE[summary.key].bar)} />
      </div>

      <div className="mt-auto space-y-0.5 text-micro">
        <p className="text-muted-foreground truncate">
          {summary.next ? (
            <>
              Up next: <span className="text-foreground font-medium">{summary.next.title}</span>
            </>
          ) : (
            "Every topic crossed off."
          )}
        </p>
        <p className="text-muted-foreground">
          {summary.notes === 0
            ? "No notes yet"
            : `${summary.notes} ${summary.notes === 1 ? "note" : "notes"} · last ${summary.lastNote === "Today" || summary.lastNote === "Yesterday" ? summary.lastNote.toLowerCase() : `on ${summary.lastNote}`}`}
        </p>
      </div>
    </Link>
  );
}
