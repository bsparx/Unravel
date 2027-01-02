"use client";

import { useRef, useState, useTransition } from "react";
import {
  BookMarked,
  Clock,
  Feather,
  Pencil,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { InfoTip } from "@/components/info-tip";
import { SceneCard } from "@/components/scenes/scene-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  JOURNAL_BODY_MAX,
  JOURNAL_DEFAULT_MINUTES,
  JOURNAL_MINUTE_CHOICES,
  JOURNAL_TITLE_MAX,
  journalExcerpt,
  journalMatchesQuery,
  journalWordCount,
  nextJournalPrompt,
} from "@/lib/journal";
import type { MindJournalRow, MindJournalView } from "@/lib/mind-data";
import { cn } from "@/lib/utils";

import {
  deleteMindJournalEntry,
  saveMindJournalEntry,
  toggleMindJournalStar,
} from "../journal-actions";

/**
 * The Journal tab on /mind: the writer's study scene, a warm paper writing
 * desk for capturing unedited thoughts (with an optional prompt spark and
 * optional logged time), and your searchable notebook below — with starred
 * entries kept as a personal "Savings Bank" of standout reflections.
 */
export function JournalPanel({ view }: { view: MindJournalView }) {
  const deskRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [prompt, setPrompt] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "starred">("all");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [optimisticStars, setOptimisticStars] = useState<Record<string, boolean>>({});
  const [saving, startSave] = useTransition();

  const words = journalWordCount(body);
  const isStarred = (row: MindJournalRow) =>
    row.id in optimisticStars ? optimisticStars[row.id] : row.starred;

  const starredCount = view.entries.filter((row) => isStarred(row)).length;

  const visibleEntries = view.entries.filter((row) => {
    if (filter === "starred" && !isStarred(row)) return false;
    return journalMatchesQuery(row, query);
  });

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setBody("");
    setPrompt(null);
    setMinutes(null);
  };

  const beginEdit = (row: MindJournalRow) => {
    setEditingId(row.id);
    setTitle(row.title ?? "");
    setBody(row.body);
    setPrompt(row.prompt);
    setMinutes(row.minutes);
    deskRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => bodyRef.current?.focus(), 180);
  };

  const handleSave = () => {
    if (!body.trim()) {
      toast.error("Write a thought before saving.");
      bodyRef.current?.focus();
      return;
    }

    const formData = new FormData();
    if (editingId) formData.set("id", editingId);
    formData.set("title", title);
    formData.set("body", body);
    if (prompt) formData.set("prompt", prompt);
    if (minutes !== null) formData.set("minutes", String(minutes));

    startSave(async () => {
      try {
        const res = await saveMindJournalEntry(formData);
        if (res.status === "error") {
          toast.error(res.message);
          return;
        }
        const wasEdit = Boolean(editingId);
        resetForm();
        toast.success(
          wasEdit
            ? "Journal entry updated."
            : "Saved to your notebook. The study keeps today.",
        );
      } catch {
        toast.error("Couldn't save that right now. What you wrote is still here.");
      }
    });
  };

  const handleToggleStar = async (row: MindJournalRow) => {
    const next = !isStarred(row);
    setOptimisticStars((prev) => ({ ...prev, [row.id]: next }));
    try {
      const res = await toggleMindJournalStar(row.id);
      if (!res.ok) {
        setOptimisticStars((prev) => {
          const copy = { ...prev };
          delete copy[row.id];
          return copy;
        });
        toast.error("Couldn't update that right now.");
      }
    } catch {
      setOptimisticStars((prev) => {
        const copy = { ...prev };
        delete copy[row.id];
        return copy;
      });
      toast.error("Couldn't update that right now.");
    }
  };

  const handleDelete = async (id: string) => {
    await deleteMindJournalEntry(id);
    if (editingId === id) resetForm();
    toast.success("Entry deleted.");
  };

  return (
    <div className="space-y-8">
      <SceneCard
        tab="journal"
        tending={view.tending}
        note={(day) => view.notes[day.dateISO] ?? null}
      />

      {/* Writing Desk */}
      <section
        ref={deskRef}
        aria-labelledby="journal-desk-heading"
        className="border-paper-edge bg-paper text-paper-ink relative overflow-hidden rounded-3xl border shadow-[0_24px_60px_-32px_rgba(36,28,18,0.45)]"
      >
        <div className="border-paper-edge/80 flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <Feather className="text-paper-ink-muted size-4 shrink-0" aria-hidden />
            <h2
              id="journal-desk-heading"
              className="font-display text-lg font-medium sm:text-xl"
            >
              {editingId ? "Editing entry" : view.todayLabel}
            </h2>
            <InfoTip term="journal" className="text-paper-ink-muted" />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-paper-ink-muted font-mono tnum text-micro">
              {words} {words === 1 ? "word" : "words"}
            </span>
            <button
              type="button"
              onClick={() => setPrompt((cur) => nextJournalPrompt(cur))}
              className="border-paper-edge text-paper-ink hover:bg-paper-edge/40 focus-visible:ring-ring inline-flex min-h-9 items-center gap-1.5 rounded-full border bg-white/35 px-3 text-micro font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <Sparkles className="size-3.5" aria-hidden />
              {prompt ? "Another spark" : "Spark a thought"}
            </button>
          </div>
        </div>

        {/* Optional spark prompt */}
        {prompt && (
          <div className="border-paper-edge/70 bg-paper-edge/25 flex items-start justify-between gap-3 border-b px-5 py-3 sm:px-8">
            <p className="font-display text-paper-ink text-body italic">
              &ldquo;{prompt}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => setPrompt(null)}
              aria-label="Clear prompt"
              className="text-paper-ink-muted hover:text-paper-ink focus-visible:ring-ring -mr-1 grid size-8 shrink-0 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        )}

        {/* Paper writing area */}
        <div className="space-y-3 px-5 py-5 sm:px-8 sm:py-6">
          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={JOURNAL_TITLE_MAX}
            placeholder="Title (optional)"
            aria-label="Entry title (optional)"
            className="font-display text-paper-ink placeholder:text-paper-ink-muted/65 w-full bg-transparent text-2xl leading-snug font-medium focus:outline-none"
          />

          <textarea
            ref={bodyRef}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                event.preventDefault();
                handleSave();
              }
            }}
            maxLength={JOURNAL_BODY_MAX}
            rows={7}
            placeholder="Catch a thought before it slips away — write freely, in your own voice…"
            aria-label="Journal entry"
            className="paper-ruled text-paper-ink placeholder:text-paper-ink-muted/65 min-h-[12rem] w-full resize-y bg-transparent text-body focus:outline-none [field-sizing:content]"
            style={{ "--paper-rule-pitch": "1.9rem" } as React.CSSProperties}
          />
        </div>

        {/* Desk footer */}
        <div className="border-paper-edge/80 flex flex-wrap items-center justify-between gap-3 border-t bg-black/[0.025] px-5 py-3.5 sm:px-8">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-paper-ink-muted mr-1 inline-flex items-center gap-1 text-micro">
              <Clock className="size-3.5" aria-hidden />
              Time
            </span>
            <button
              type="button"
              aria-pressed={minutes === null}
              onClick={() => setMinutes(null)}
              className={cn(
                "focus-visible:ring-ring min-h-8 rounded-full border px-2.5 text-micro font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
                minutes === null
                  ? "border-paper-ink bg-paper-ink text-paper"
                  : "border-paper-edge text-paper-ink-muted hover:text-paper-ink bg-white/30",
              )}
            >
              Auto ({JOURNAL_DEFAULT_MINUTES}m)
            </button>
            {JOURNAL_MINUTE_CHOICES.map((choice) => {
              const active = minutes === choice;
              return (
                <button
                  key={choice}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMinutes(active ? null : choice)}
                  className={cn(
                    "focus-visible:ring-ring font-mono tnum min-h-8 rounded-full border px-2.5 text-micro font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
                    active
                      ? "border-paper-ink bg-paper-ink text-paper"
                      : "border-paper-edge text-paper-ink-muted hover:text-paper-ink bg-white/30",
                  )}
                >
                  {choice}m
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {editingId && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetForm}
                disabled={saving}
                className="text-paper-ink hover:bg-paper-edge/40 hover:text-paper-ink"
              >
                Cancel
              </Button>
            )}
            <Button
              type="button"
              onClick={handleSave}
              loading={saving}
              disabled={!body.trim()}
              className="rounded-full px-6"
            >
              {editingId
                ? saving
                  ? "Saving…"
                  : "Save changes"
                : saving
                  ? "Saving…"
                  : "Save entry"}
            </Button>
          </div>
        </div>
      </section>

      {/* Notebook Archive */}
      <section aria-labelledby="journal-notebook-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <h2
              id="journal-notebook-heading"
              className="font-display text-heading font-normal"
            >
              Notebook
            </h2>
            <span className="bg-secondary text-muted-foreground font-mono tnum rounded-full px-2.5 py-0.5 text-micro">
              {view.entries.length}
            </span>
          </div>

          {view.entries.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Filter journal entries"
                className="border-border bg-card/70 inline-flex rounded-full border p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={filter === "all"}
                  onClick={() => setFilter("all")}
                  className={cn(
                    "focus-visible:ring-ring min-h-9 rounded-full px-3.5 text-micro font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
                    filter === "all"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  All
                </button>
                <button
                  type="button"
                  aria-pressed={filter === "starred"}
                  onClick={() => setFilter("starred")}
                  className={cn(
                    "focus-visible:ring-ring inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-micro font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
                    filter === "starred"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Star className="size-3.5" aria-hidden />
                  Starred
                  {starredCount > 0 && (
                    <span className="font-mono tnum opacity-80">
                      {starredCount}
                    </span>
                  )}
                </button>
              </div>

              <div className="relative min-w-[12rem] flex-1 sm:w-56 sm:flex-none">
                <Search
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search entries…"
                  aria-label="Search journal entries"
                  className="rounded-full pl-9"
                />
              </div>
            </div>
          )}
        </div>

        {view.entries.length === 0 ? (
          <div className="border-border bg-card/50 rounded-2xl border border-dashed px-6 py-12 text-center">
            <div className="bg-muted/60 text-muted-foreground mx-auto mb-3 grid size-10 place-items-center rounded-full">
              <BookMarked className="size-5" aria-hidden />
            </div>
            <p className="font-display text-xl">Your notebook is open</p>
            <p className="text-muted-foreground mx-auto mt-1.5 max-w-md text-label">
              Write a few unedited lines above whenever a thought feels worth
              keeping. Star the entries you want to return to later.
            </p>
          </div>
        ) : visibleEntries.length === 0 ? (
          <div className="border-border bg-card/50 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed px-5 py-6">
            <p className="text-muted-foreground text-label">
              {filter === "starred" && !query.trim()
                ? "No starred entries yet. Tap the star on any entry worth revisiting."
                : "No entries match that search."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setFilter("all");
                setQuery("");
              }}
            >
              Show all entries
            </Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {visibleEntries.map((row) => {
              const starred = isStarred(row);
              const isLong = row.body.length > 260 || row.body.includes("\n\n");
              const expanded = !isLong || Boolean(expandedIds[row.id]);

              return (
                <li
                  key={row.id}
                  className={cn(
                    "bg-card rounded-2xl border border-[var(--card-edge)] p-4 shadow-[var(--card-shadow)] transition-colors sm:p-5",
                    editingId === row.id && "ring-primary/50 ring-2",
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 text-micro">
                        <span className="text-foreground font-medium">
                          {row.dateLabel}
                        </span>
                        <span aria-hidden>·</span>
                        <span className="font-mono tnum">{row.time}</span>
                        <span aria-hidden>·</span>
                        <span className="font-mono tnum">
                          {row.words} {row.words === 1 ? "word" : "words"}
                        </span>
                        {row.minutes && (
                          <>
                            <span aria-hidden>·</span>
                            <span className="font-mono tnum">{row.minutes}m</span>
                          </>
                        )}
                      </div>
                      {row.title && (
                        <h3 className="font-display text-xl leading-snug font-medium">
                          {row.title}
                        </h3>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleStar(row)}
                        aria-pressed={starred}
                        aria-label={starred ? "Remove star" : "Star entry"}
                        title={starred ? "Starred" : "Star to keep handy"}
                        className={cn(
                          "focus-visible:ring-ring grid size-9 place-items-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none",
                          starred
                            ? "bg-amber-500/15 text-amber-600 dark:bg-amber-400/18 dark:text-amber-300"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground",
                        )}
                      >
                        <Star
                          className={cn("size-4", starred && "fill-current")}
                          aria-hidden
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => beginEdit(row)}
                        aria-label="Edit entry"
                        title="Edit"
                        className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring grid size-9 place-items-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none"
                      >
                        <Pencil className="size-4" aria-hidden />
                      </button>

                      <ConfirmDialog
                        title="Delete this journal entry?"
                        description="This removes the entry permanently from your notebook."
                        onConfirm={() => handleDelete(row.id)}
                        trigger={(open) => (
                          <button
                            type="button"
                            onClick={open}
                            aria-label="Delete entry"
                            title="Delete"
                            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:ring-ring grid size-9 place-items-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none"
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        )}
                      />
                    </div>
                  </div>

                  {row.prompt && (
                    <p className="text-muted-foreground border-border/70 mt-2.5 border-l-2 pl-3 text-micro italic">
                      {row.prompt}
                    </p>
                  )}

                  <div className="mt-3">
                    <p className="text-body leading-relaxed break-words whitespace-pre-line">
                      {expanded ? row.body : journalExcerpt(row.body, 260)}
                    </p>
                    {isLong && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedIds((prev) => ({
                            ...prev,
                            [row.id]: !prev[row.id],
                          }))
                        }
                        className="text-accent-foreground focus-visible:ring-ring mt-2 rounded text-micro font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
                      >
                        {expanded ? "Show less" : "Read full entry"}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
