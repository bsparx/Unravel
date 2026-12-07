"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, PenLine, Plus, Search, Trash2, X } from "lucide-react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { CustomMantraRow } from "@/lib/mantra-data";
import {
  CUSTOM_MANTRA_PREFIX,
  MANTRAS,
  MANTRA_GROUPS,
  MANTRA_MAX_ITEMS,
  findMantra,
  mantraMatchesQuery,
  type MantraGroup,
} from "@/lib/mantras";
import { cn } from "@/lib/utils";

type FilterTab = "all" | MantraGroup | "own";

/**
 * Choose up to 5 mantras from the shared collection across all users or write
 * your own, and set the order you want to type them in. Nothing saves until
 * Save, so trying different combinations costs nothing.
 */
export function MantraCustomize({
  set: initial,
  customs,
  onSave,
  onWriteOwn,
  onEditOwn,
  onArchiveOwn,
  onClose,
}: {
  set: string[];
  customs: CustomMantraRow[];
  onSave: (set: string[]) => Promise<boolean>;
  onWriteOwn: () => void;
  onEditOwn: (row: CustomMantraRow) => void;
  onArchiveOwn: (row: CustomMantraRow) => Promise<void>;
  onClose: () => void;
}) {
  const [set, setSet] = useState<string[]>(initial);
  const [query, setQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState<FilterTab>("all");
  const [saving, setSaving] = useState(false);

  const customById = useMemo(() => new Map(customs.map((row) => [row.id, row])), [customs]);
  const groupTitle = useMemo(() => new Map(MANTRA_GROUPS.map((g) => [g.id, g.shortTitle])), []);
  const inSet = new Set(set);
  const full = set.length >= MANTRA_MAX_ITEMS;
  const changed = JSON.stringify(set) !== JSON.stringify(initial);

  const meta = (key: string) => {
    if (key.startsWith(CUSTOM_MANTRA_PREFIX)) {
      const row = customById.get(key.slice(CUSTOM_MANTRA_PREFIX.length));
      return { text: row?.text ?? "Your own mantra", tag: "Your own" };
    }
    const found = findMantra(key);
    return {
      text: found?.text ?? key,
      tag: found?.ref ?? (found ? (groupTitle.get(found.group) ?? "Shared") : "Shared"),
    };
  };

  const add = (key: string) => {
    if (inSet.has(key) || full) return;
    setSet((list) => [...list, key]);
  };

  const remove = (key: string) => setSet((list) => list.filter((item) => item !== key));

  const move = (index: number, step: -1 | 1) =>
    setSet((list) => {
      const target = index + step;
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const visibleGroups =
    activeGroup === "own"
      ? []
      : MANTRA_GROUPS.filter((g) => activeGroup === "all" || g.id === activeGroup)
          .map((group) => ({
            group,
            list: MANTRAS.filter(
              (item) => item.group === group.id && mantraMatchesQuery(item, query),
            ),
          }))
          .filter(({ list }) => list.length > 0);

  const needle = query.trim().toLowerCase();
  const visibleCustoms =
    activeGroup === "all" || activeGroup === "own"
      ? customs.filter((row) => !needle || row.text.toLowerCase().includes(needle))
      : [];

  const showOwnSection =
    activeGroup === "own" || (activeGroup === "all" && (!needle || visibleCustoms.length > 0));
  const emptySearch = needle.length > 0 && visibleGroups.length === 0 && visibleCustoms.length === 0;

  const save = async () => {
    setSaving(true);
    const ok = await onSave(set);
    if (!ok) setSaving(false);
  };

  return (
    <Dialog open onOpenChange={(value) => !value && !saving && onClose()}>
      <DialogContent
        sheetOnPhone
        showCloseButton={false}
        className="flex flex-col gap-0 overflow-hidden p-0 max-sm:bg-background sm:h-[min(54rem,90dvh)] sm:max-h-[90dvh] sm:max-w-2xl sm:rounded-[26px] md:max-w-3xl lg:max-w-5xl"
      >
        {/* Header */}
        <header className="border-border/60 bg-popover/95 flex shrink-0 items-start justify-between gap-4 border-b px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-4 backdrop-blur sm:px-8 sm:pt-6 sm:pb-5">
          <div className="min-w-0">
            <DialogTitle className="font-display pr-0 text-2xl leading-tight font-normal sm:text-[30px]">
              Your daily mantras
            </DialogTitle>
            <DialogDescription className="mt-1 text-label">
              Choose up to {MANTRA_MAX_ITEMS}{" "}sentences from the shared library or write your own. You&apos;ll type them
              out once a day when you open the app.
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="text-muted-foreground hover:bg-muted/60 hover:text-foreground focus-visible:ring-ring -mt-1 -mr-1 grid size-10 shrink-0 place-items-center rounded-full transition focus-visible:ring-2 focus-visible:outline-none"
          >
            <X className="size-4.5" aria-hidden />
          </button>
        </header>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1.28fr)_minmax(21rem,0.88fr)] lg:overflow-hidden">
          {/* Right pane on desktop, top on mobile: Your set */}
          <aside
            aria-labelledby="mantra-set-heading"
            className="border-border/60 bg-muted/20 flex flex-col border-b lg:order-2 lg:min-h-0 lg:border-b-0 lg:border-l"
          >
            <div className="flex shrink-0 items-baseline justify-between gap-3 px-5 pt-5 pb-3 sm:px-7 lg:px-6 lg:pt-6">
              <div>
                <h3 id="mantra-set-heading" className="text-title font-medium">
                  In your set
                </h3>
                <p className="text-muted-foreground mt-0.5 text-micro">
                  {full
                    ? `Full (${MANTRA_MAX_ITEMS} max) — remove one to swap`
                    : `Up to ${MANTRA_MAX_ITEMS} mantras, typed in this order`}
                </p>
              </div>
              <span className="text-muted-foreground font-mono text-micro tabular-nums">
                {set.length}/{MANTRA_MAX_ITEMS}
              </span>
            </div>

            <div className="px-5 pb-5 sm:px-7 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-6 lg:pb-6 [scrollbar-width:thin]">
              {set.length === 0 ? (
                <p className="text-muted-foreground border-border/80 bg-card/50 rounded-2xl border border-dashed px-4 py-8 text-center text-label">
                  Nothing chosen yet. Pick at least one sentence from the library or write your own.
                </p>
              ) : (
                <ol className="space-y-2.5">
                  {set.map((key, index) => {
                    const info = meta(key);
                    return (
                      <li
                        key={key}
                        className="border-border/70 bg-card rounded-2xl border px-3.5 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="bg-muted text-muted-foreground mt-0.5 grid size-6 shrink-0 place-items-center rounded-full font-mono text-[0.7rem] font-medium tabular-nums">
                            {index + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="font-display text-[15px] leading-snug">{info.text}</p>
                            <p className="text-muted-foreground mt-1 text-micro">{info.tag}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => remove(key)}
                            aria-label={`Remove mantra ${index + 1}`}
                            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:ring-ring -mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-full transition focus-visible:ring-2 focus-visible:outline-none"
                          >
                            <X className="size-4" aria-hidden />
                          </button>
                        </div>

                        {set.length > 1 && (
                          <div className="mt-2 flex items-center justify-end gap-0.5">
                            <button
                              type="button"
                              onClick={() => move(index, -1)}
                              disabled={index === 0}
                              aria-label={`Move mantra ${index + 1} up`}
                              className="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring grid size-7 place-items-center rounded-full transition focus-visible:ring-2 focus-visible:outline-none disabled:opacity-25"
                            >
                              <ArrowUp className="size-3.5" aria-hidden />
                            </button>
                            <button
                              type="button"
                              onClick={() => move(index, 1)}
                              disabled={index === set.length - 1}
                              aria-label={`Move mantra ${index + 1} down`}
                              className="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring grid size-7 place-items-center rounded-full transition focus-visible:ring-2 focus-visible:outline-none disabled:opacity-25"
                            >
                              <ArrowDown className="size-3.5" aria-hidden />
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </aside>

          {/* Left pane on desktop, lower on mobile: Shared library + Your own */}
          <section aria-labelledby="mantra-library-heading" className="flex min-w-0 flex-col lg:order-1 lg:min-h-0">
            <div className="border-border/60 shrink-0 space-y-3.5 border-b px-5 pt-5 pb-4 sm:px-7 lg:px-8 lg:pt-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 id="mantra-library-heading" className="text-title font-medium">
                  Library
                </h3>
                <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={onWriteOwn}>
                  <PenLine className="size-3.5" aria-hidden />
                  Write your own
                </Button>
              </div>

              <div className="relative">
                <Search
                  aria-hidden
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
                />
                <Input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search mantras, themes, surahs or hadith…"
                  aria-label="Search mantras"
                  className="min-h-11 rounded-xl pl-10 pr-9"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 grid size-7 -translate-y-1/2 place-items-center rounded-full"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Mantra themes">
                {(
                  [
                    { id: "all", label: "All", count: MANTRAS.length + customs.length },
                    ...MANTRA_GROUPS.map((g) => ({
                      id: g.id,
                      label: g.shortTitle,
                      count: MANTRAS.filter((item) => item.group === g.id).length,
                    })),
                    { id: "own", label: "Your own", count: customs.length },
                  ] as const
                ).map((tab) => {
                  const selected = activeGroup === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveGroup(tab.id)}
                      className={cn(
                        "focus-visible:ring-ring inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition focus-visible:ring-2 focus-visible:outline-none",
                        selected
                          ? "border-foreground bg-foreground text-background"
                          : "border-border/80 bg-card text-muted-foreground hover:border-border hover:text-foreground",
                      )}
                    >
                      {tab.label}
                      <span
                        className={cn(
                          "font-mono text-[0.7rem] tabular-nums",
                          selected ? "opacity-80" : "opacity-65",
                        )}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-7 px-5 py-5 sm:px-7 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-8 lg:py-6 [scrollbar-width:thin]">
              {emptySearch ? (
                <p className="text-muted-foreground border-border/80 rounded-2xl border border-dashed px-4 py-10 text-center text-label">
                  No mantras match &ldquo;{query.trim()}&rdquo;.
                </p>
              ) : (
                <>
                  {visibleGroups.map(({ group, list }) => (
                    <div key={group.id} className="space-y-2.5">
                      <h4 className="text-muted-foreground text-micro font-medium tracking-wider uppercase">
                        {group.title} · {list.length}
                      </h4>
                      <ul className="space-y-2">
                        {list.map((item) => {
                          const added = inSet.has(item.id);
                          return (
                            <li
                              key={item.id}
                              className={cn(
                                "flex items-center gap-3 rounded-2xl border px-4 py-3 transition-colors",
                                added
                                  ? "border-primary/30 bg-primary/[0.03]"
                                  : "border-border/70 bg-card hover:border-border",
                              )}
                            >
                              <div className="min-w-0 flex-1">
                                <p className="font-display text-[16px] leading-relaxed">
                                  {item.text}
                                </p>
                                {item.ref && (
                                  <p className="text-muted-foreground mt-1 text-micro">{item.ref}</p>
                                )}
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant={added ? "ghost" : "outline"}
                                disabled={added || full}
                                onClick={() => add(item.id)}
                                className="shrink-0 rounded-full px-3.5"
                              >
                                {added ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                                {added ? "In set" : "Add"}
                              </Button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}

                  {showOwnSection && (
                    <div className="space-y-2.5">
                      <h4 className="text-muted-foreground text-micro font-medium tracking-wider uppercase">
                        Your own{visibleCustoms.length > 0 ? ` · ${visibleCustoms.length}` : ""}
                      </h4>
                      {visibleCustoms.length === 0 ? (
                        <div className="border-border/80 bg-card/50 flex flex-col items-center gap-3 rounded-2xl border border-dashed px-5 py-7 text-center">
                          <p className="text-muted-foreground max-w-md text-label">
                            Write a sentence in your own words — something honest you want to carry into the day.
                          </p>
                          <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={onWriteOwn}>
                            <PenLine className="size-3.5" aria-hidden />
                            Write your own
                          </Button>
                        </div>
                      ) : (
                        <ul className="space-y-2">
                          {visibleCustoms.map((row) => {
                            const key = `${CUSTOM_MANTRA_PREFIX}${row.id}`;
                            const added = inSet.has(key);
                            return (
                              <li
                                key={row.id}
                                className={cn(
                                  "flex items-center gap-2 rounded-2xl border px-4 py-3 transition-colors",
                                  added ? "border-primary/30 bg-primary/[0.03]" : "border-border/70 bg-card",
                                )}
                              >
                                <p className="font-display min-w-0 flex-1 text-[16px] leading-relaxed">
                                  {row.text}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => onEditOwn(row)}
                                  aria-label="Edit custom mantra"
                                  className="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring grid size-9 shrink-0 place-items-center rounded-full transition focus-visible:ring-2 focus-visible:outline-none"
                                >
                                  <PenLine className="size-4" aria-hidden />
                                </button>
                                <ConfirmDialog
                                  title="Delete this mantra?"
                                  description="It leaves your set and your custom list. Days you already completed stay kept."
                                  confirmLabel="Delete it"
                                  onConfirm={async () => {
                                    await onArchiveOwn(row);
                                    remove(key);
                                  }}
                                  trigger={(openConfirm) => (
                                    <button
                                      type="button"
                                      onClick={openConfirm}
                                      aria-label="Delete custom mantra"
                                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:ring-ring grid size-9 shrink-0 place-items-center rounded-full transition focus-visible:ring-2 focus-visible:outline-none"
                                    >
                                      <Trash2 className="size-4" aria-hidden />
                                    </button>
                                  )}
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={added ? "ghost" : "outline"}
                                  disabled={added || full}
                                  onClick={() => add(key)}
                                  className="shrink-0 rounded-full px-3.5"
                                >
                                  {added ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                                  {added ? "In set" : "Add"}
                                </Button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="border-border/60 bg-popover/95 flex shrink-0 items-center justify-between gap-3 border-t px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur sm:px-8 sm:py-4">
          <p className="text-muted-foreground text-label max-sm:hidden">
            {changed
              ? `Unsaved changes · ${set.length} of ${MANTRA_MAX_ITEMS} chosen`
              : `${set.length} ${set.length === 1 ? "mantra" : "mantras"} in your daily set`}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              className="min-h-10 rounded-full px-5"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="min-h-10 rounded-full px-6"
              onClick={() => void save()}
              disabled={saving || set.length === 0 || !changed}
              loading={saving}
            >
              {saving ? "Saving…" : "Save mantras"}
            </Button>
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
