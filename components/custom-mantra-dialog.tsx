"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { CustomMantraRow } from "@/lib/mantra-data";
import { MANTRA_TEXT_MIN } from "@/lib/mantra-limits";
import { MANTRA_MAX } from "@/lib/validation";

/**
 * Write a mantra sentence of your own, or edit one. Kept intentionally simple:
 * one honest sentence you want to look at and type out each day.
 */
export function CustomMantraDialog({
  initial,
  onSave,
  onClose,
}: {
  initial: CustomMantraRow | null;
  /** Resolves to an error message, or null once saved. */
  onSave: (text: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const [text, setText] = useState(initial?.text ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const normalized = text.trim().replace(/\s+/g, " ");
  const ready = normalized.length >= MANTRA_TEXT_MIN && normalized.length <= MANTRA_MAX.text;

  const save = async () => {
    setSaving(true);
    setError(null);
    const message = await onSave(text);
    if (message) {
      setError(message);
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent
        sheetOnPhone
        className="max-sm:bg-background max-sm:content-start sm:max-w-lg sm:rounded-[26px] sm:p-6"
      >
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">
            {initial ? "Edit your mantra" : "Write your own"}
          </DialogTitle>
          <DialogDescription>
            Write one sentence you want to remember and type out slowly. Keep it honest and easy to type.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (ready) void save();
          }}
        >
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor="custom-mantra-text">Sentence</Label>
              <span className="text-muted-foreground font-mono text-micro tabular-nums">
                {normalized.length} / {MANTRA_MAX.text}
              </span>
            </div>
            <Textarea
              id="custom-mantra-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={MANTRA_MAX.text}
              rows={3}
              placeholder="I am allowed to start over as many times as it takes."
              className="font-display text-lg leading-relaxed"
              autoFocus
            />
          </div>
          {error && (
            <p role="alert" className="text-destructive text-label">
              {error}
            </p>
          )}
          <DialogFooter className="gap-2 sm:-mx-6 sm:-mb-6 sm:rounded-b-[26px] sm:px-6">
            <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ready || saving} loading={saving}>
              {initial ? "Save" : "Add mantra"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
