"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarOff, ChevronDown, Settings2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** What a tab's dot says, done or not yet. */
export type TabDot = { colour: string; done: string; not: string; srDone: string; srNot: string };

/**
 * The open tab, kept in the URL so a reload lands where you were. Native
 * history keeps it a URL change, not a server round trip. The first active
 * tab (or the rest-day state when none are active today) is the bare URL.
 */
export function useUrlTab<T extends string>(
  initial: T,
  activeTabs: readonly T[],
): readonly [T, (next: T) => void];
export function useUrlTab<T extends string>(
  initial: T | null,
  activeTabs: readonly T[],
): readonly [T | null, (next: T | null) => void];
export function useUrlTab<T extends string>(initial: T | null, activeTabs: readonly T[]) {
  const [tab, setTab] = useState<T | null>(initial);
  const switchTab = (next: T | null) => {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === null || next === activeTabs[0]) url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  };
  return [tab, switchTab] as const;
}

/**
 * A section's active practices as one pill of tabs, each with a dot for
 * whether today is done. Shared by Mind and Heart so the two read as one
 * family. On a phone the pill scrolls rather than wraps, and keeps the open
 * tab in view.
 */
export function SectionTabs<T extends string>({
  label,
  idPrefix,
  tabs,
  value,
  onChange,
  labels,
  dots,
  doneToday,
}: {
  /** "Mind sections". */
  label: string;
  /** Panels are `${idPrefix}-${tab}`. */
  idPrefix: string;
  tabs: readonly T[];
  value: T | null;
  onChange: (tab: T) => void;
  labels: Record<T, string>;
  dots: Partial<Record<T, TabDot>>;
  doneToday: Record<T, boolean>;
}) {
  const selectedTab = useRef<HTMLButtonElement>(null);

  // A link to a later tab otherwise lands with it hidden off the right edge.
  useEffect(() => {
    selectedTab.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [value]);

  if (tabs.length === 0) return null;

  return (
    <div className="relative -mx-5 max-w-[calc(100%+2.5rem)] overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:max-w-full sm:px-0">
      <div role="tablist" aria-label={label} className="border-border bg-muted/40 inline-flex rounded-full border p-1">
        {tabs.map((tab) => {
          const selected = value === tab;
          const done = doneToday[tab];
          const dot = dots[tab];
          return (
            <button
              key={tab}
              ref={selected ? selectedTab : undefined}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${idPrefix}-${tab}`}
              onClick={() => onChange(tab)}
              className={cn(
                "focus-visible:ring-ring inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-1.5 text-label font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none",
                selected ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {labels[tab]}
              {dot && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className={cn("size-1.5 rounded-full", done ? dot.colour : "border-muted-foreground/50 border")}>
                      <span className="sr-only">{done ? dot.srDone : dot.srNot}</span>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">{done ? dot.done : dot.not}</TooltipContent>
                </Tooltip>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Quiet menu for enabled practices that are on a rest day today. Keeps the
 * main tab strip focused strictly on today's quota while still letting you
 * open any off-day practice (to read old notes, manage books, or log a bonus).
 */
export function OffDayTabsMenu<T extends string>({
  offDayTabs,
  value,
  onSelect,
  labels,
  scheduleLabels,
  doneToday,
  dotColours,
}: {
  offDayTabs: readonly T[];
  value: T | null;
  onSelect: (tab: T) => void;
  labels: Record<T, string>;
  scheduleLabels: Record<T, string>;
  doneToday: Record<T, boolean>;
  dotColours?: Partial<Record<T, string>>;
}) {
  const [open, setOpen] = useState(false);

  if (offDayTabs.length === 0) return null;

  const viewingOffDay = value !== null && offDayTabs.includes(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "focus-visible:ring-ring inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-label font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none",
            viewingOffDay
              ? "border-primary/40 bg-accent/60 text-accent-foreground"
              : "border-border/70 bg-transparent text-muted-foreground hover:border-border hover:bg-muted/40 hover:text-foreground",
          )}
        >
          <CalendarOff className="size-3.5 shrink-0 opacity-75" aria-hidden />
          <span>
            {viewingOffDay
              ? `Off today: ${labels[value]}`
              : `Off today (${offDayTabs.length})`}
          </span>
          <ChevronDown className="size-3.5 shrink-0 opacity-65" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 rounded-2xl p-2">
        <p className="text-muted-foreground px-2.5 pt-1 pb-1.5 text-micro">
          Not scheduled today. Opening one still counts as a bonus.
        </p>
        <ul className="space-y-0.5">
          {offDayTabs.map((tab) => {
            const selected = value === tab;
            const done = doneToday[tab];
            const colour = dotColours?.[tab];
            return (
              <li key={tab}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(tab);
                    setOpen(false);
                  }}
                  className={cn(
                    "focus-visible:ring-ring flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none",
                    selected
                      ? "bg-accent text-accent-foreground"
                      : "text-foreground hover:bg-muted/60",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-label font-medium">
                      {labels[tab]}
                    </span>
                    <span className="text-muted-foreground block truncate text-micro">
                      {scheduleLabels[tab]}
                    </span>
                  </span>
                  {done && (
                    <span
                      className={cn("size-2 shrink-0 rounded-full", colour ?? "bg-flow")}
                      title="Done today (bonus)"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Subtle notice shown above a tab panel when the user opened a practice that
 * is not scheduled for today.
 */
export function OffDayBanner({
  practiceLabel,
  scheduleLabel,
  settingsHash,
  hasActiveTabs,
  onBackToToday,
}: {
  practiceLabel: string;
  scheduleLabel: string;
  settingsHash: string;
  hasActiveTabs: boolean;
  onBackToToday: () => void;
}) {
  return (
    <div className="border-border/70 bg-muted/35 mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed px-4 py-3 text-label">
      <div className="flex min-w-0 items-center gap-2.5 text-muted-foreground">
        <CalendarOff className="size-4 shrink-0 opacity-75" aria-hidden />
        <p>
          <span className="text-foreground font-medium">{practiceLabel} is off today</span>
          {" · "}
          <span>Scheduled {scheduleLabel.toLowerCase()}. Doing it today counts as a bonus.</span>
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={onBackToToday}>
          {hasActiveTabs ? "Back to today's practices" : "Back to rest day"}
        </Button>
        <Button asChild variant="ghost" size="sm" className="rounded-full">
          <Link href={`/settings#${settingsHash}`}>Edit schedule</Link>
        </Button>
      </div>
    </div>
  );
}

/**
 * Shown when a section has practices switched on in Settings, but every single
 * one of them is on a break today.
 */
export function RestDayCard<T extends string>({
  sectionName,
  settingsHash,
  offDayTabs,
  labels,
  scheduleLabels,
  doneToday,
  onOpenTab,
}: {
  sectionName: string;
  settingsHash: string;
  offDayTabs: readonly T[];
  labels: Record<T, string>;
  scheduleLabels: Record<T, string>;
  doneToday: Record<T, boolean>;
  onOpenTab: (tab: T) => void;
}) {
  return (
    <div className="border-border mx-auto max-w-lg rounded-2xl border border-dashed px-6 py-12 text-center">
      <div className="bg-muted/60 text-muted-foreground mx-auto mb-3 grid size-10 place-items-center rounded-full">
        <CalendarOff className="size-5" aria-hidden />
      </div>
      <p className="font-display text-2xl">Rest day for {sectionName}</p>
      <p className="text-muted-foreground mt-2 text-body">
        None of your {sectionName} practices are scheduled today. Your progress holds steady.
      </p>

      {offDayTabs.length > 0 && (
        <div className="mt-6 space-y-2">
          <p className="text-muted-foreground text-micro font-medium">
            Want to check in or browse anyway?
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {offDayTabs.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => onOpenTab(tab)}
                className="border-border bg-card hover:bg-muted/60 focus-visible:ring-ring inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-label font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <span>{labels[tab]}</span>
                <span className="text-muted-foreground text-micro font-normal">
                  {doneToday[tab] ? "Done (bonus)" : scheduleLabels[tab]}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <Button asChild variant="outline" className="mt-6 rounded-full">
        <Link href={`/settings#${settingsHash}`}>
          <Settings2 className="size-4" aria-hidden />
          Change schedules
        </Link>
      </Button>
    </div>
  );
}
