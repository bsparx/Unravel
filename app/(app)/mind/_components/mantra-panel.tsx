"use client";

import { Check, Keyboard, RotateCcw, Settings2 } from "lucide-react";

import { InfoTip } from "@/components/info-tip";
import { SceneCard } from "@/components/scenes/scene-card";
import { Button } from "@/components/ui/button";
import type { MantraView } from "@/lib/mantra-data";
import { MANTRA_MAX_ITEMS } from "@/lib/mantras";
import { cn } from "@/lib/utils";

/**
 * The Mantra tab on /mind: the dawn lighthouse scene, followed by a quiet,
 * uncluttered card of your chosen sentences (up to 5), with one button to
 * type them out and one button to customize them.
 */
export function MantraPanel({
  view,
  onBegin,
  onCustomize,
  onUndo,
}: {
  view: MantraView;
  onBegin: () => void;
  onCustomize: () => void;
  onUndo: () => void;
}) {
  const { items, tending } = view;
  const done = tending.today;

  return (
    <div className="space-y-6">
      <SceneCard tab="mantra" tending={tending} />

      <section
        aria-labelledby="mantra-today"
        className="mantra-sky overflow-hidden rounded-3xl ring-1 ring-[var(--mantra-glass-edge)]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-6 sm:px-8 sm:pt-8">
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-[0.16em] text-[var(--mantra-ink-muted)] uppercase">
              Daily mantra <InfoTip term="mantra" className="ml-0.5 align-middle" />
            </p>
            <h2 id="mantra-today" className="font-display mt-1.5 text-3xl leading-tight font-normal">
              {done ? "Held for today" : "Ready when you are"}
            </h2>
            <p className="mt-1 text-sm text-[var(--mantra-ink-muted)]">
              {items.length} of {MANTRA_MAX_ITEMS} {items.length === 1 ? "mantra" : "mantras"} · opens once when you open
              the app until typed out
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            onClick={onCustomize}
            className="rounded-full border border-[var(--mantra-glass-edge)] bg-[var(--mantra-glass)] text-[var(--mantra-ink)] backdrop-blur-md hover:bg-[var(--mantra-glass)] hover:brightness-105"
          >
            <Settings2 className="size-4" aria-hidden />
            Customize
          </Button>
        </div>

        <ol className="mt-6 space-y-2.5 px-4 sm:px-7">
          {items.map((item, index) => (
            <li key={item.key}>
              <button
                type="button"
                onClick={onBegin}
                className="group flex w-full items-start gap-3.5 rounded-2xl border border-[var(--mantra-glass-edge)] bg-[var(--mantra-glass)] px-4 py-4 text-left backdrop-blur-md transition hover:brightness-[1.03] focus-visible:ring-2 focus-visible:ring-[var(--mantra-accent)] focus-visible:outline-none sm:px-5"
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border font-mono text-xs tabular-nums transition-colors",
                    done
                      ? "border-transparent bg-[var(--mantra-accent)] text-[var(--mantra-accent-ink)]"
                      : "border-[var(--mantra-line)] text-[var(--mantra-ink-muted)]",
                  )}
                >
                  {done ? <Check className="size-3.5" /> : index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-display block text-lg leading-relaxed text-[var(--mantra-ink)] sm:text-[1.2rem]">
                    {item.text}
                  </span>
                  {(item.ref || item.custom) && (
                    <span className="mt-1 inline-block text-xs text-[var(--mantra-ink-muted)]">
                      {item.ref ?? "Your own"}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ol>

        <div className="flex flex-col items-center gap-3 px-5 pt-7 pb-7 sm:px-8 sm:pb-8">
          {done ? (
            <>
              <p className="text-center text-sm text-[var(--mantra-ink-muted)]">
                The lighthouse keeps today. You can still type them again whenever you need them.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  onClick={onBegin}
                  className="h-12 rounded-full bg-[var(--mantra-accent)] px-6 text-[var(--mantra-accent-ink)] hover:bg-[var(--mantra-accent)]/90"
                >
                  <Keyboard className="size-4" aria-hidden />
                  Type again
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onUndo}
                  className="h-12 rounded-full text-[var(--mantra-ink-muted)] hover:bg-[var(--mantra-glass)] hover:text-[var(--mantra-ink)]"
                >
                  <RotateCcw className="size-4" aria-hidden />
                  Not yet, take today back
                </Button>
              </div>
            </>
          ) : (
            <Button
              type="button"
              onClick={onBegin}
              className="h-12 min-w-48 rounded-full bg-[var(--mantra-accent)] px-8 text-base text-[var(--mantra-accent-ink)] shadow-[0_10px_28px_-10px_var(--mantra-accent)] hover:bg-[var(--mantra-accent)]/90"
            >
              <Keyboard className="size-4" aria-hidden />
              Begin
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
