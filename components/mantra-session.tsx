"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, SlidersHorizontal, X } from "lucide-react";

import { bead, bell, readPrefs } from "@/components/meditation/sound";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { evaluateMantraTyping, type MantraItem } from "@/lib/mantras";
import { cn } from "@/lib/utils";

type Token =
  | { kind: "word"; chars: { ch: string; index: number }[] }
  | { kind: "space"; ch: string; index: number };

/**
 * Group characters into unbreakable words separated by breakable spaces while
 * preserving every character's exact string index for caret & match rendering.
 */
function tokenizeSentence(sentence: string): Token[] {
  const tokens: Token[] = [];
  let word: { ch: string; index: number }[] = [];

  for (let i = 0; i < sentence.length; i += 1) {
    const ch = sentence[i];
    if (ch === " ") {
      if (word.length > 0) {
        tokens.push({ kind: "word", chars: word });
        word = [];
      }
      tokens.push({ kind: "space", ch, index: i });
    } else {
      word.push({ ch, index: i });
    }
  }
  if (word.length > 0) tokens.push({ kind: "word", chars: word });
  return tokens;
}

/**
 * The daily mantra typing ritual: full-screen, calm, and stripped down to the
 * words themselves. You look at each chosen sentence and type it out letter by
 * letter until it settles, then move gently to the next.
 */
export function MantraSession({
  items,
  onComplete,
  onClose,
  onCustomize,
}: {
  items: readonly MantraItem[];
  /** Persist today's completed mantra set. Returns false if saving failed. */
  onComplete: () => Promise<boolean>;
  onClose: () => void;
  /** Optional shortcut (used by the global gate) to edit the set on /mind. */
  onCustomize?: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [phase, setPhase] = useState<"typing" | "settling" | "saving" | "done">("typing");
  const [saveFailed, setSaveFailed] = useState(false);
  const [pasteNotice, setPasteNotice] = useState(false);
  const [focused, setFocused] = useState(true);

  const inputRef = useRef<HTMLInputElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pasteTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const current = items[index];
  const target = current?.text.trim() ?? "";
  const tokens = useMemo(() => tokenizeSentence(target), [target]);
  const evaluation = useMemo(() => evaluateMantraTyping(target, typed), [target, typed]);

  const focusInput = useCallback(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (phase === "typing") {
      // Wait a tick for Radix Dialog's focus trap to settle before focusing input.
      const id = window.setTimeout(focusInput, 30);
      return () => window.clearTimeout(id);
    }
    if (phase === "done") {
      const id = window.setTimeout(() => continueRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [phase, index, focusInput]);

  useEffect(() => {
    return () => {
      clearTimeout(advanceTimer.current);
      clearTimeout(pasteTimer.current);
    };
  }, []);

  const persistCompletion = useCallback(async () => {
    setPhase("saving");
    setSaveFailed(false);
    const ok = await onComplete();
    if (ok) {
      if (readPrefs().sound) void bell(0.75);
      setPhase("done");
    } else {
      setSaveFailed(true);
      setPhase("done");
    }
  }, [onComplete]);

  const handleChange = (nextRaw: string) => {
    if (phase !== "typing" || !target) return;
    // Strip newlines and cap at target length so extra keystrokes don't run off.
    const next = nextRaw.replace(/[\r\n]+/g, " ").slice(0, target.length);
    setTyped(next);

    const nextEval = evaluateMantraTyping(target, next);
    if (nextEval.completed) {
      const isLast = index >= items.length - 1;
      setPhase("settling");
      if (!isLast && readPrefs().sound) void bead(true);

      clearTimeout(advanceTimer.current);
      advanceTimer.current = setTimeout(() => {
        if (isLast) {
          void persistCompletion();
        } else {
          setIndex((n) => n + 1);
          setTyped("");
          setPhase("typing");
        }
      }, 620);
    }
  };

  const handlePaste = (event: React.ClipboardEvent) => {
    event.preventDefault();
    setPasteNotice(true);
    clearTimeout(pasteTimer.current);
    pasteTimer.current = setTimeout(() => setPasteNotice(false), 2600);
  };

  const activeFraction =
    phase === "settling"
      ? 1
      : target.length > 0
        ? Math.min(1, typed.length / target.length)
        : 0;

  if (!current) return null;

  return (
    <Dialog open onOpenChange={(open) => !open && phase !== "saving" && onClose()}>
      <DialogContent
        showCloseButton={false}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          focusInput();
        }}
        className="mantra-session-bg fixed inset-0 top-0 left-0 flex h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 shadow-none ring-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">Daily Mantra</DialogTitle>
        <DialogDescription className="sr-only">
          Look at each mantra sentence and type it out slowly to ground yourself for the day.
        </DialogDescription>

        {/* Quiet top bar */}
        <header className="relative z-10 flex shrink-0 items-center justify-between gap-4 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-4 sm:px-10 sm:pt-7">
          <span className="text-[11px] font-medium tracking-[0.22em] text-[var(--mantra-ink-muted)] uppercase">
            Mantra
          </span>

          {/* Hairline progress pills — one per mantra */}
          <div
            className="flex items-center gap-2"
            aria-label={`Mantra ${Math.min(index + 1, items.length)} of ${items.length}`}
          >
            {items.map((item, i) => {
              const fill =
                phase === "done" || phase === "saving" || i < index
                  ? 1
                  : i === index
                    ? activeFraction
                    : 0;
              return (
                <span
                  key={item.key}
                  className="relative h-[3px] w-7 overflow-hidden rounded-full bg-[var(--mantra-line)] sm:w-10"
                >
                  <span
                    className="absolute inset-y-0 left-0 rounded-full bg-[var(--mantra-accent)] transition-[width] duration-200 ease-out"
                    style={{ width: `${Math.round(fill * 100)}%` }}
                  />
                </span>
              );
            })}
          </div>

          <div className="flex items-center gap-1">
            {onCustomize && phase !== "done" && (
              <button
                type="button"
                onClick={onCustomize}
                disabled={phase === "saving"}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs text-[var(--mantra-ink-muted)] transition hover:bg-[var(--mantra-glass)] hover:text-[var(--mantra-ink)] focus-visible:ring-2 focus-visible:ring-[var(--mantra-accent)] focus-visible:outline-none"
              >
                <SlidersHorizontal className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">Customize</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              disabled={phase === "saving"}
              aria-label="Close for now"
              className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs text-[var(--mantra-ink-muted)] transition hover:bg-[var(--mantra-glass)] hover:text-[var(--mantra-ink)] focus-visible:ring-2 focus-visible:ring-[var(--mantra-accent)] focus-visible:outline-none"
            >
              <span className="hidden sm:inline">{phase === "done" ? "Close" : "Later"}</span>
              <X className="size-4" aria-hidden />
            </button>
          </div>
        </header>

        {/* Center stage */}
        <div
          onClick={() => {
            if (phase === "typing") focusInput();
          }}
          className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-12"
        >
          {phase === "done" ? (
            <div className="animate-rise mx-auto flex max-w-xl flex-col items-center text-center">
              <span className="mb-6 grid size-14 place-items-center rounded-full border border-[var(--mantra-glass-edge)] bg-[var(--mantra-glass)] text-[var(--mantra-accent)] shadow-[0_14px_34px_-16px_var(--mantra-accent)]">
                <Check className="size-6" strokeWidth={2} aria-hidden />
              </span>
              <h2 className="font-display text-3xl leading-tight font-normal tracking-[-0.02em] sm:text-4xl">
                Held for today.
              </h2>
              <p className="mt-3 max-w-md text-body text-[var(--mantra-ink-muted)]">
                {items.length === 1
                  ? "Carry those words with you into the day."
                  : "Carry these words with you into the day."}
              </p>

              <ul className="mt-8 w-full space-y-3 border-y border-[var(--mantra-line)] py-5 text-left">
                {items.map((item) => (
                  <li key={item.key} className="text-center">
                    <p className="font-display text-base leading-relaxed text-[var(--mantra-ink)]/85 italic sm:text-lg">
                      {item.text}
                    </p>
                    {item.ref && (
                      <p className="mt-0.5 text-xs tracking-wide text-[var(--mantra-ink-muted)]">
                        {item.ref}
                      </p>
                    )}
                  </li>
                ))}
              </ul>

              {saveFailed ? (
                <div className="mt-7 flex flex-col items-center gap-3">
                  <p role="alert" className="text-label text-[var(--mantra-error)]">
                    Couldn&apos;t save today&apos;s check-in. Check your connection and try again.
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      onClick={() => void persistCompletion()}
                      className="h-11 rounded-full bg-[var(--mantra-accent)] px-7 text-[var(--mantra-accent-ink)] hover:bg-[var(--mantra-accent)]/90"
                    >
                      Try saving again
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={onClose}
                      className="h-11 rounded-full px-5 text-[var(--mantra-ink-muted)]"
                    >
                      Continue anyway
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  ref={continueRef}
                  type="button"
                  onClick={onClose}
                  className="mt-8 h-12 min-w-44 rounded-full bg-[var(--mantra-accent)] px-8 text-base text-[var(--mantra-accent-ink)] shadow-[0_12px_30px_-12px_var(--mantra-accent)] hover:bg-[var(--mantra-accent)]/90"
                >
                  Continue
                </Button>
              )}
            </div>
          ) : (
            <div
              key={current.key}
              className="animate-rise relative mx-auto flex w-full max-w-3xl flex-col items-center text-center"
            >
              {(items.length > 1 || current.ref) && (
                <p className="mb-7 flex flex-wrap items-center justify-center gap-2 text-xs tracking-[0.14em] text-[var(--mantra-ink-muted)] sm:mb-9">
                  {items.length > 1 && (
                    <span className="font-mono uppercase tabular-nums">
                      {index + 1} / {items.length}
                    </span>
                  )}
                  {items.length > 1 && current.ref && <span aria-hidden>·</span>}
                  {current.ref && <span>{current.ref}</span>}
                </p>
              )}

              {/* The sentence: tap/click anywhere to type directly onto it */}
              <div className="relative w-full cursor-text py-2">
                <p
                  aria-hidden
                  className={cn(
                    "font-display mx-auto max-w-[26ch] text-[1.65rem] leading-[1.48] font-normal tracking-[-0.015em] transition-opacity duration-500 select-none sm:text-[2.25rem] md:text-[2.7rem]",
                    phase === "settling" && "opacity-90",
                  )}
                >
                  {tokens.map((token, tIdx) => {
                    if (token.kind === "space") {
                      const i = token.index;
                      const isTyped = i < typed.length;
                      const isMatch = isTyped && evaluation.matches[i];
                      const isCurrent = i === typed.length && phase === "typing";
                      return (
                        <span key={`s-${tIdx}`} className="relative inline whitespace-pre-wrap">
                          {isCurrent && focused && (
                            <span
                              aria-hidden
                              className="mantra-caret pointer-events-none absolute top-[0.12em] -left-[1px] h-[1.06em] w-[2px] rounded-full bg-[var(--mantra-caret)]"
                            />
                          )}
                          <span
                            className={cn(
                              "transition-colors duration-150",
                              isTyped && !isMatch && "rounded-xs bg-[var(--mantra-error)]/20",
                            )}
                          >
                            {" "}
                          </span>
                        </span>
                      );
                    }

                    return (
                      <span key={`w-${tIdx}`} className="inline-block whitespace-nowrap">
                        {token.chars.map(({ ch, index: i }) => {
                          const isTyped = i < typed.length;
                          const isMatch = isTyped && evaluation.matches[i];
                          const isCurrent = i === typed.length && phase === "typing";
                          return (
                            <span
                              key={i}
                              className={cn(
                                "relative transition-colors duration-150",
                                isTyped
                                  ? isMatch
                                    ? "text-[var(--mantra-ink)]"
                                    : "text-[var(--mantra-error)] underline decoration-[var(--mantra-error)]/65 decoration-2 underline-offset-[6px]"
                                  : "text-[var(--mantra-ghost)]",
                              )}
                            >
                              {isCurrent && focused && (
                                <span
                                  aria-hidden
                                  className="mantra-caret pointer-events-none absolute top-[0.12em] -left-[1px] h-[1.06em] w-[2px] rounded-full bg-[var(--mantra-caret)]"
                                />
                              )}
                              {ch}
                            </span>
                          );
                        })}
                      </span>
                    );
                  })}
                </p>

                {/* Invisible native input covering the sentence so desktop & mobile keyboards work seamlessly */}
                <input
                  id="mantra-typing-input"
                  name="mantra"
                  ref={inputRef}
                  type="text"
                  value={typed}
                  onChange={(event) => handleChange(event.target.value)}
                  onPaste={handlePaste}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  disabled={phase !== "typing"}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  aria-label={`Type mantra ${index + 1} of ${items.length}: ${target}`}
                  className="absolute inset-0 h-full w-full cursor-text opacity-0 text-base"
                />
              </div>

              {/* Whisper-quiet status line (fixed height so layout never shifts) */}
              <div className="mt-8 flex min-h-7 items-center justify-center sm:mt-10" aria-live="polite">
                {phase === "settling" || phase === "saving" ? (
                  <span className="inline-flex items-center gap-1.5 text-sm text-[var(--mantra-accent)]">
                    <Check className="size-4" aria-hidden />
                    {phase === "saving" ? "Keeping today…" : "Settled."}
                  </span>
                ) : pasteNotice ? (
                  <p className="text-sm text-[var(--mantra-ink-muted)]">
                    Type it slowly — let the words land.
                  </p>
                ) : evaluation.firstMismatchIndex !== null ? (
                  <p className="text-sm text-[var(--mantra-error)]">
                    Press Backspace to fix
                  </p>
                ) : typed.length === 0 ? (
                  <p className="text-sm text-[var(--mantra-ink-muted)]/85">
                    {focused ? "Type the sentence above" : "Tap the sentence to begin typing"}
                  </p>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
