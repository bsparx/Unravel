"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ChevronDown, NotebookPen } from "lucide-react";
import { toast } from "sonner";

import { InfoTip } from "@/components/info-tip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import {
  DEV_LANGUAGES,
  languageProgress,
  nextModule,
  progressOf,
  type DevModule,
} from "@/lib/dev-roadmaps";
import type { DevNote, DevRoadmapView } from "@/lib/skills-data";
import { cn } from "@/lib/utils";

import { setDevTopics } from "../../../actions";
import { DevNoteDialog, type NoteTarget } from "../../../_components/dev-note-dialog";
import { DevNoteList } from "../../../_components/dev-note-list";
import { LANG_STYLE, LanguageBadge } from "../../../_components/language-badge";

type Change = { ids: readonly string[]; on: boolean };

/**
 * One language's roadmap: four tiers of modules, each a checklist of topics
 * with the notes written under it. Ticks save as you make them and show at
 * once; a module's own box crosses off (or restores) all of it.
 */
export function RoadmapBoard({ view }: { view: DevRoadmapView }) {
  const lang = DEV_LANGUAGES[view.language];
  const [target, setTarget] = useState<NoteTarget | null>(null);
  const [, startTransition] = useTransition();

  const saved = useMemo(() => new Set(view.checked), [view.checked]);
  const [checked, apply] = useOptimistic(saved, (state: Set<string>, change: Change) => {
    const next = new Set(state);
    for (const id of change.ids) {
      if (change.on) next.add(id);
      else next.delete(id);
    }
    return next;
  });

  const toggle = (mod: DevModule, ids: readonly string[], on: boolean) => {
    const completes = on && mod.topics.every((topic) => checked.has(topic.id) || ids.includes(topic.id));
    const wasComplete = mod.topics.every((topic) => checked.has(topic.id));
    startTransition(async () => {
      apply({ ids, on });
      const formData = new FormData();
      formData.set("language", view.language);
      formData.set("checked", String(on));
      for (const id of ids) formData.append("topics[]", id);
      const state = await setDevTopics(formData).catch(() => null);
      if (!state || state.status === "error") {
        toast.error("Couldn't save that. Try again.");
      } else if (completes && !wasComplete) {
        toast.success(`${mod.title}, crossed off.`);
      }
    });
  };

  const notesByModule = new Map<string, DevNote[]>();
  const loose: DevNote[] = [];
  for (const note of view.notes) {
    if (note.moduleId) notesByModule.set(note.moduleId, [...(notesByModule.get(note.moduleId) ?? []), note]);
    else loose.push(note);
  }

  const overall = languageProgress(view.language, checked);
  const percent = Math.round(overall.ratio * 100);
  // Where to pick up opens by itself; everything else starts folded.
  const upNext = nextModule(view.language, saved)?.id ?? null;

  return (
    <div className="space-y-12">
      <header className="space-y-6">
        <Link
          href="/skills?tab=development"
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring -ml-1 inline-flex items-center gap-1.5 rounded-full px-1 text-label font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Skills
        </Link>

        <div className="flex flex-wrap items-start gap-4">
          <LanguageBadge language={view.language} size="lg" />
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="text-display leading-tight">
              {lang.name} <InfoTip term="development" className="ml-1" />
            </h1>
            <p className="text-muted-foreground max-w-prose text-body">{lang.tagline}</p>
          </div>
          <Button
            type="button"
            className="rounded-full"
            onClick={() => setTarget({ kind: "new", language: view.language })}
          >
            <NotebookPen className="size-4" aria-hidden />
            Write a note
          </Button>
        </div>

        <div className="space-y-2">
          <div className="text-muted-foreground flex flex-wrap items-baseline justify-between gap-x-4 text-label tabular-nums">
            <span>
              <span className="text-foreground font-medium">{overall.done}</span> of {overall.total} topics crossed off
            </span>
            <span>
              {percent}% · {view.notes.length} {view.notes.length === 1 ? "note" : "notes"}
              {view.today ? " · noted today" : ""}
            </span>
          </div>
          <Progress value={percent} aria-label={`${lang.name}: ${percent}% of the roadmap`} className={cn("h-2", LANG_STYLE[view.language].bar)} />
        </div>
      </header>

      {lang.tiers.map((tier, index) => {
        const tierProgress = progressOf(
          tier.modules.flatMap((mod) => mod.topics),
          checked,
        );
        return (
          <section key={tier.title} aria-labelledby={`tier-${index}`} className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
              <div className="space-y-0.5">
                <p className="text-muted-foreground font-mono text-micro">Tier {index + 1} of {lang.tiers.length}</p>
                <h2 id={`tier-${index}`} className="font-display text-heading leading-tight">
                  {tier.title}
                </h2>
                <p className="text-muted-foreground text-label">{tier.blurb}</p>
              </div>
              <p className="text-muted-foreground font-mono text-micro tabular-nums">
                {tierProgress.done}/{tierProgress.total}
              </p>
            </div>
            <ul className="space-y-2">
              {tier.modules.map((mod) => (
                <li key={mod.id}>
                  <ModuleCard
                    mod={mod}
                    checked={checked}
                    notes={notesByModule.get(mod.id) ?? []}
                    defaultOpen={mod.id === upNext}
                    todayISO={view.todayISO}
                    yesterdayISO={view.yesterdayISO}
                    onToggle={(ids, on) => toggle(mod, ids, on)}
                    onWrite={() => setTarget({ kind: "new", language: view.language, moduleId: mod.id })}
                    onEdit={(note) => setTarget({ kind: "edit", note })}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {loose.length > 0 && (
        <section aria-labelledby="loose-notes" className="space-y-4">
          <h2 id="loose-notes" className="font-display text-heading leading-tight">
            Other notes
          </h2>
          <p className="text-muted-foreground -mt-2 text-label">Notes on {lang.name} that aren&apos;t filed under a module.</p>
          <DevNoteList
            notes={loose}
            todayISO={view.todayISO}
            yesterdayISO={view.yesterdayISO}
            showLanguage={false}
            onEdit={(note) => setTarget({ kind: "edit", note })}
          />
        </section>
      )}

      {target && (
        <DevNoteDialog
          key={target.kind === "edit" ? target.note.id : `new-${target.moduleId ?? ""}`}
          target={target}
          todayISO={view.todayISO}
          yesterdayISO={view.yesterdayISO}
          checked={[...checked]}
          onClose={() => setTarget(null)}
        />
      )}
    </div>
  );
}

function ModuleCard({
  mod,
  checked,
  notes,
  defaultOpen,
  todayISO,
  yesterdayISO,
  onToggle,
  onWrite,
  onEdit,
}: {
  mod: DevModule;
  checked: ReadonlySet<string>;
  notes: DevNote[];
  defaultOpen: boolean;
  todayISO: string;
  yesterdayISO: string;
  onToggle: (ids: readonly string[], on: boolean) => void;
  onWrite: () => void;
  onEdit: (note: DevNote) => void;
}) {
  const progress = progressOf(mod.topics, checked);
  const complete = progress.done === progress.total;

  return (
    <Collapsible
      defaultOpen={defaultOpen}
      className={cn(
        "bg-card border-border data-[state=open]:border-foreground/15 rounded-2xl border transition-colors",
        complete && "bg-muted/30",
      )}
    >
      <div className="flex items-center gap-3 px-4 py-2">
        <Checkbox
          checked={complete}
          onCheckedChange={(value) => onToggle(mod.topics.map((topic) => topic.id), value === true)}
          aria-label={complete ? `Put back every topic in ${mod.title}` : `Cross off all of ${mod.title}`}
        />
        <CollapsibleTrigger className="group focus-visible:ring-ring flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg py-1 text-left focus-visible:ring-2 focus-visible:outline-none">
          <span className="min-w-0 flex-1">
            <span className={cn("text-body block font-medium", complete && "text-muted-foreground")}>
              {mod.title}
              {complete && <Check className="text-muted-foreground ml-1.5 inline size-4 align-[-2px]" aria-label="done" />}
            </span>
            <span className="text-muted-foreground block truncate text-micro">{mod.goal}</span>
          </span>
          {notes.length > 0 && (
            <span className="text-muted-foreground inline-flex items-center gap-1 text-micro tabular-nums" aria-label={`${notes.length} notes`}>
              <NotebookPen className="size-3" aria-hidden />
              {notes.length}
            </span>
          )}
          <span className="text-muted-foreground font-mono text-micro tabular-nums">
            {progress.done}/{progress.total}
          </span>
          <ChevronDown className="text-muted-foreground size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
        </CollapsibleTrigger>
      </div>

      <CollapsibleContent>
        <div className="border-border space-y-5 border-t px-4 pt-3 pb-4">
          <ul className="grid gap-x-6 gap-y-0.5 sm:grid-cols-2" aria-label={`Topics in ${mod.title}`}>
            {mod.topics.map((topic) => {
              const on = checked.has(topic.id);
              return (
                <li key={topic.id}>
                  <label className="hover:bg-muted/60 -mx-2 flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-label">
                    <Checkbox checked={on} onCheckedChange={(value) => onToggle([topic.id], value === true)} />
                    <span className={cn("transition-colors", on && "text-muted-foreground line-through decoration-1")}>
                      {topic.title}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>

          {notes.length > 0 && (
            <DevNoteList
              notes={notes}
              todayISO={todayISO}
              yesterdayISO={yesterdayISO}
              showLanguage={false}
              showModule={false}
              onEdit={onEdit}
            />
          )}

          <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={onWrite}>
            <NotebookPen className="size-3.5" aria-hidden />
            {notes.length > 0 ? "Add a note" : "Write a note"} in {mod.title}
          </Button>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
