"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Segmented } from "@/components/reading/book-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  DEV_LANGUAGES,
  DEV_LANGUAGE_KEYS,
  DEV_NOTE_MAX,
  DEV_NOTE_PROMPTS,
  findModule,
  type DevLanguageKey,
} from "@/lib/dev-roadmaps";
import type { DevNote } from "@/lib/skills-data";
import { cn } from "@/lib/utils";

import { saveDevLog } from "../actions";
import { LANG_STYLE, LanguageBadge } from "./language-badge";

/** Radix Select can't hold an empty value, so "no module" has a name. */
const NO_MODULE = "none";

type When = "today" | "yesterday";

/** What opens the dialog: a note to edit, or where a new one starts. */
export type NoteTarget =
  | { kind: "new"; language: DevLanguageKey; moduleId?: string | null }
  | { kind: "edit"; note: DevNote };

/**
 * Write down what you learned: which language, which module of its roadmap
 * if it belongs to one, and a few lines in your own words. With a module
 * picked, its topics are there to cross off in the same go, which is
 * optional; so is the module. A new note goes on today, or on yesterday if
 * you forgot.
 */
export function DevNoteDialog({
  target,
  todayISO,
  yesterdayISO,
  checked,
  onClose,
}: {
  target: NoteTarget;
  todayISO: string;
  yesterdayISO: string;
  /** Every crossed-off topic id. */
  checked: readonly string[];
  onClose: () => void;
}) {
  const editing = target.kind === "edit" ? target.note : null;
  const [language, setLanguage] = useState<DevLanguageKey>(editing?.language ?? (target.kind === "new" ? target.language : "python"));
  const [moduleId, setModuleId] = useState<string>(
    (editing ? editing.moduleId : target.kind === "new" ? target.moduleId : null) ?? NO_MODULE,
  );
  const [when, setWhen] = useState<When>("today");
  const [body, setBody] = useState(editing?.body ?? "");
  // The picked module's ticks as the dialog shows them; only sent if touched.
  const [ticks, setTicks] = useState<Set<string>>(() => new Set(checked));
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const roadmap = DEV_LANGUAGES[language];
  const mod = moduleId === NO_MODULE ? null : findModule(language, moduleId);
  const prompt = DEV_NOTE_PROMPTS[Number(todayISO.replaceAll("-", "")) % DEV_NOTE_PROMPTS.length];
  const dayWord = editing ? null : when === "today" ? "today" : "yesterday";

  const pickLanguage = (next: DevLanguageKey) => {
    setLanguage(next);
    // Most modules ("errors", "testing") exist in every roadmap: keep it if it does.
    if (moduleId !== NO_MODULE && !findModule(next, moduleId)) setModuleId(NO_MODULE);
    setTicks(new Set(checked));
    setTouched(false);
    setError(null);
  };

  const submit = (event?: React.FormEvent) => {
    event?.preventDefault();
    if (pending) return;
    if (!body.trim()) {
      setError({ field: "body", message: "Write a line about what you learned." });
      return;
    }
    const formData = new FormData();
    if (editing) formData.set("id", editing.id);
    formData.set("language", language);
    formData.set("moduleId", mod ? mod.id : "");
    formData.set("date", editing ? editing.dateISO : when === "today" ? todayISO : yesterdayISO);
    formData.set("body", body);
    if (mod && touched) {
      formData.set("syncTopics", "true");
      for (const topic of mod.topics) if (ticks.has(topic.id)) formData.append("topics[]", topic.id);
    }
    startTransition(async () => {
      try {
        const state = await saveDevLog(formData);
        if (state.status === "error") {
          setError({ field: Object.keys(state.fieldErrors ?? {})[0] ?? "form", message: state.message });
          return;
        }
        toast.success(editing ? "Note updated." : when === "today" ? "Noted. The station keeps today." : "Noted, on yesterday.");
        onClose();
      } catch {
        setError({ field: "form", message: "Couldn't save that. What you wrote is still here." });
      }
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent
        sheetOnPhone
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-xl lg:max-w-2xl"
      >
        <form
          className="flex min-h-full flex-col"
          onSubmit={submit}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) submit();
          }}
        >
          <DialogHeader className="px-6 pt-6 pr-12 pb-5 text-left max-sm:pt-[max(1.5rem,env(safe-area-inset-top))]">
            <DialogTitle className="font-display text-xl leading-snug xl:text-2xl">
              {editing ? "Edit this note" : `What did you learn ${dayWord}?`}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? `${editing.dateLabel} · ${DEV_LANGUAGES[editing.language].name}`
                : "Pick the language, and a module if it belongs to one. A line or two is plenty."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 space-y-6 px-6 pb-6">
            {/* The language. */}
            <fieldset className="space-y-2">
              <legend className="text-label mb-2 font-medium">Language</legend>
              <div role="radiogroup" aria-label="Language" className="flex flex-wrap gap-2">
                {DEV_LANGUAGE_KEYS.map((key) => {
                  const selected = key === language;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => pickLanguage(key)}
                      className={cn(
                        "focus-visible:ring-ring inline-flex min-h-11 items-center gap-2 rounded-full border py-1.5 pr-4 pl-1.5 text-label font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98]",
                        selected
                          ? cn("bg-background text-foreground border-transparent ring-2", LANG_STYLE[key].ring)
                          : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <LanguageBadge language={key} size="sm" className="rounded-full" />
                      {DEV_LANGUAGES[key].name}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* The module, and its topics to cross off. */}
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="dev-module" className="text-label font-medium">
                  Module <span className="text-muted-foreground font-normal">(optional)</span>
                </Label>
              </div>
              <Select
                value={mod ? mod.id : NO_MODULE}
                onValueChange={(value) => {
                  setModuleId(value);
                  setTicks(new Set(checked));
                  setTouched(false);
                  setError(null);
                }}
              >
                <SelectTrigger id="dev-module" className="w-full" aria-invalid={error?.field === "moduleId"}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-80">
                  <SelectItem value={NO_MODULE}>General, not one module</SelectItem>
                  {roadmap.tiers.map((tier) => (
                    <SelectGroup key={tier.title}>
                      <SelectSeparator />
                      <SelectLabel>{tier.title}</SelectLabel>
                      {tier.modules.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.title}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>

              {mod && (
                <fieldset className="bg-muted/40 border-border rounded-xl border px-4 py-3">
                  <legend className="sr-only">Topics in {mod.title}</legend>
                  <p className="text-muted-foreground mb-2 text-micro">Cross off what you covered, if you like.</p>
                  <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                    {mod.topics.map((topic) => (
                      <li key={topic.id}>
                        <label className="hover:bg-muted/70 -mx-1.5 flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-1.5 py-1 text-label">
                          <Checkbox
                            checked={ticks.has(topic.id)}
                            onCheckedChange={(value) => {
                              setTicks((current) => {
                                const next = new Set(current);
                                if (value === true) next.add(topic.id);
                                else next.delete(topic.id);
                                return next;
                              });
                              setTouched(true);
                            }}
                          />
                          <span className={cn(ticks.has(topic.id) && "text-muted-foreground line-through decoration-1")}>
                            {topic.title}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </fieldset>
              )}
            </div>

            {/* The note. */}
            <div className="space-y-2">
              <Label htmlFor="dev-note" className="text-label font-medium">
                What you learned
              </Label>
              <div
                className={cn(
                  "border-input bg-input-surface focus-within:border-ring focus-within:ring-ring/50 overflow-hidden rounded-lg border transition-colors focus-within:ring-3",
                  error?.field === "body" && "border-destructive",
                )}
              >
                <div className="border-border bg-muted/40 flex items-center gap-2 border-b px-3 py-1.5">
                  <LanguageBadge language={language} size="sm" />
                  <span className="text-muted-foreground truncate font-mono text-micro">
                    {language}/{mod ? mod.id : "notes"}.md
                  </span>
                </div>
                <Textarea
                  id="dev-note"
                  rows={5}
                  autoFocus={!editing}
                  maxLength={DEV_NOTE_MAX}
                  value={body}
                  placeholder={prompt}
                  aria-invalid={error?.field === "body"}
                  onChange={(event) => {
                    setBody(event.target.value);
                    setError(null);
                  }}
                  className="field-sizing-content min-h-32 resize-none rounded-none border-0 bg-transparent px-3 py-2.5 shadow-none focus-visible:ring-0 dark:bg-transparent"
                />
              </div>
              {body.length > DEV_NOTE_MAX * 0.8 && (
                <p className="text-muted-foreground text-right text-micro tabular-nums">
                  {body.length.toLocaleString("en-GB")} / {DEV_NOTE_MAX.toLocaleString("en-GB")}
                </p>
              )}
            </div>

            {/* When: only a new note picks its day. */}
            {!editing && (
              <fieldset className="space-y-2">
                <legend className="text-label mb-2 font-medium">When</legend>
                <Segmented
                  value={when}
                  onChange={(next) => {
                    setWhen(next);
                    setError(null);
                  }}
                  options={[
                    { value: "today", label: "Today" },
                    { value: "yesterday", label: "Yesterday", hint: "if you forgot" },
                  ]}
                />
              </fieldset>
            )}

            {error && (
              <p role="alert" className="text-destructive text-label">
                {error.message}
              </p>
            )}
          </div>

          <DialogFooter className="bg-background/95 border-border sticky bottom-0 z-10 mx-0 mb-0 gap-2 rounded-b-xl border-t px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur max-sm:flex-row max-sm:justify-end max-sm:rounded-none">
            <Button type="button" variant="ghost" disabled={pending} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending} className="rounded-full px-5">
              {pending ? "Saving…" : editing ? "Save" : "Keep note"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
