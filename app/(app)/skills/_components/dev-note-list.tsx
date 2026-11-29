"use client";

import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { DEV_LANGUAGES } from "@/lib/dev-roadmaps";
import type { DevNote } from "@/lib/skills-data";

import { deleteDevLog } from "../actions";
import { LanguageBadge } from "./language-badge";

/**
 * Notes as a diary: grouped by day, newest first, each with its language and
 * module. Edit and delete sit in each note's corner, always there on touch
 * and surfacing on hover or focus with a pointer.
 */
export function DevNoteList({
  notes,
  todayISO,
  yesterdayISO,
  showLanguage = true,
  showModule = true,
  onEdit,
}: {
  notes: readonly DevNote[];
  todayISO: string;
  yesterdayISO: string;
  showLanguage?: boolean;
  showModule?: boolean;
  onEdit: (note: DevNote) => void;
}) {
  const days: { dateISO: string; label: string; notes: DevNote[] }[] = [];
  for (const note of notes) {
    const last = days.at(-1);
    if (last && last.dateISO === note.dateISO) last.notes.push(note);
    else
      days.push({
        dateISO: note.dateISO,
        label: note.dateISO === todayISO ? "Today" : note.dateISO === yesterdayISO ? "Yesterday" : note.dateLabel,
        notes: [note],
      });
  }

  return (
    <ol className="space-y-6">
      {days.map((day) => (
        <li key={day.dateISO} className="space-y-2">
          <h3 className="text-muted-foreground text-micro font-medium tracking-wide uppercase">{day.label}</h3>
          <ul className="space-y-2">
            {day.notes.map((note) => (
              <NoteRow key={note.id} note={note} showLanguage={showLanguage} showModule={showModule} onEdit={onEdit} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

function NoteRow({
  note,
  showLanguage,
  showModule,
  onEdit,
}: {
  note: DevNote;
  showLanguage: boolean;
  showModule: boolean;
  onEdit: (note: DevNote) => void;
}) {
  const where = [showLanguage && DEV_LANGUAGES[note.language].name, showModule && note.moduleTitle].filter(Boolean);
  const label = `your ${DEV_LANGUAGES[note.language].name} note from ${note.dateLabel}`;

  return (
    <li className="group bg-card border-border relative rounded-xl border px-4 py-3 pr-20">
      {where.length > 0 && (
        <p className="text-muted-foreground mb-1 flex items-center gap-2 text-micro">
          {showLanguage && <LanguageBadge language={note.language} size="sm" />}
          <span className="truncate">{where.join(" · ")}</span>
        </p>
      )}
      <p className="text-body break-words whitespace-pre-wrap">{note.body}</p>

      <div className="absolute top-2 right-2 flex items-center gap-0.5 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 md:has-[[data-state=open]]:opacity-100">
        <Button type="button" variant="ghost" size="icon-sm" aria-label={`Edit ${label}`} onClick={() => onEdit(note)}>
          <Pencil className="size-4" aria-hidden />
        </Button>
        <ConfirmDialog
          title="Delete this note?"
          description="It's gone for good. If it was the day's only note, that day no longer counts for the station."
          onConfirm={async () => {
            const state = await deleteDevLog(note.id).catch(() => null);
            if (!state || state.status === "error") toast.error("Couldn't delete that note. Try again.");
            else toast.success("Deleted.");
          }}
          trigger={(open) => (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Delete ${label}`}
              onClick={open}
              className="hover:text-destructive"
            >
              <Trash2 className="size-4" aria-hidden />
            </Button>
          )}
        />
      </div>
    </li>
  );
}
