"use client";

import { useMemo, useRef, useState, useTransition, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowDown, ArrowUp, Check, GripVertical, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";

import { Frog } from "@/app/(focus)/_components/frog";
import { setFrogs } from "@/app/actions/frogs";
import { Tadpole, Weed } from "@/components/scenes/pond-scene";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { CandidateGroup, FrogCandidate, FrogDay, FrogKind } from "@/lib/frogs-data";
import { MAX_FROGS, countFrogs, frogNoun, placeOnPond, type FrogRef, type PracticeSection } from "@/lib/frogs";
import { cn } from "@/lib/utils";

/** One thing on a lily pad, chosen but not yet saved. */
type Picked = {
  key: string;
  kind: FrogKind | "new";
  id: string;
  title: string;
  detail: string | null;
  section: PracticeSection | null;
};

/** The pointer handlers that make a row or a pad draggable. */
type DragHandlers = {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel: () => void;
};

/** What's in the air while it's being dragged. */
type Drag = { item: Picked; from: number | null; x: number; y: number; over: number | null };

/** "Over the pond, but not over a pad": the end of the line. */
const END = Number.MAX_SAFE_INTEGER;

const SECTION_TINT: Record<PracticeSection, string> = {
  Mind: "bg-[color-mix(in_oklab,var(--garden-light)_35%,transparent)]",
  Heart: "bg-[color-mix(in_oklab,var(--town-lamp)_35%,transparent)]",
  Body: "bg-[color-mix(in_oklab,var(--grove-dot)_30%,transparent)]",
  Skills: "bg-[color-mix(in_oklab,var(--station-dot)_30%,transparent)]",
};

const KIND_LABEL: Record<Picked["kind"], string> = {
  todo: "To-do",
  habit: "Habit",
  practice: "Practice",
  new: "New to-do",
};

/** A lily pad, for the empty places in the pond. */
function PadIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 24" className={className} aria-hidden>
      <path d="M20 12 L 17 22.6 A 18 10.6 0 1 1 23 22.6 Z" fill="var(--pond-pad)" opacity={0.85} />
      <path d="M20 12 L 6 9 M20 12 L 12 4 M20 12 L 22 1.6 M20 12 L 31 4 M20 12 L 35 11" stroke="var(--pond-pad-rim)" strokeWidth={0.8} opacity={0.6} />
    </svg>
  );
}

const toPicked = (frog: FrogDay["frogs"][number]): Picked => ({
  key: frog.key,
  kind: frog.kind,
  id: frog.id,
  title: frog.title,
  detail: frog.detail,
  section: frog.section,
});

const toRef = (item: Picked): FrogRef =>
  item.kind === "new"
    ? { kind: "new", title: item.title }
    : item.kind === "practice"
      ? { kind: "practice", id: item.id as Extract<FrogRef, { kind: "practice" }>["id"] }
      : { kind: "task", id: item.id };

/**
 * The frog chooser: the pond on one side, everything that could be a frog on
 * the other: the day's habits, the practices you keep, to-dos due or overdue,
 * any other to-do, or a new one. Drag a thing onto the pond, or tap it and it
 * lands on the next pad. There's always one pad free: a day holds as many
 * frogs as you put on it, and the order of the pads is the order to eat them.
 *
 * Nothing is saved until "Set": the chooser hands the whole list over at
 * once, so closing it changes nothing.
 */
export function FrogChooser({
  open,
  onOpenChange,
  day,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  day: FrogDay;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        sheetOnPhone
        className="gap-0 overflow-hidden p-0 sm:max-w-4xl"
        // The pads and the list are their own focus targets; landing on the
        // search box would pop a phone keyboard over the pond.
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        {open && <ChooserBody day={day} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ChooserBody({ day, onDone }: { day: FrogDay; onDone: () => void }) {
  const [picked, setPicked] = useState<Picked[]>(() => day.frogs.map(toPicked));
  const [query, setQuery] = useState("");
  const [typed, setTyped] = useState("");
  const [drag, setDrag] = useState<Drag | null>(null);
  const [pending, startTransition] = useTransition();
  const start = useRef<{ x: number; y: number; item: Picked; from: number | null; id: number } | null>(null);

  const dayWord = day.name.toLowerCase();
  const pickedKeys = useMemo(() => new Set(picked.map((item) => item.key)), [picked]);
  const full = picked.length >= MAX_FROGS;

  /**
   * Put a thing on pad `at`, or on the end when `at` is null. Dropped on a
   * taken pad, it goes in there and the pads below move down one; a pad
   * dragged onto another moves to its place. Nothing is ever pushed off.
   */
  const place = (item: Picked, at: number | null) => setPicked((current) => placeOnPond(current, item, at));

  /** Whether there's room on the pond for `item`, saying so when there isn't. */
  const roomFor = (item: Picked) => {
    if (!full || pickedKeys.has(item.key)) return true;
    toast.message(`That's ${countFrogs(MAX_FROGS)}: the pond is full. Take one off first.`);
    return false;
  };

  const remove = (key: string) => setPicked((current) => current.filter((item) => item.key !== key));
  const move = (index: number, by: -1 | 1) =>
    setPicked((current) => {
      const next = [...current];
      const to = index + by;
      if (to < 0 || to >= next.length) return current;
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });

  const addTyped = () => {
    const title = typed.trim();
    if (!title) return;
    const item: Picked = { key: `new:${title}:${Date.now()}`, kind: "new", id: title, title, detail: `New to-do, due ${dayWord}`, section: null };
    if (!roomFor(item)) return;
    place(item, null);
    setTyped("");
  };

  // ---- dragging: pointer events, so a finger works as well as a mouse ----

  /**
   * The pad under the pointer. Anywhere else on the pond means "on the end"
   * for a thing from the list, so a long pond needn't be scrolled to its
   * free pad; a pad already on the pond only moves onto another pad.
   */
  const padAt = (x: number, y: number, from: number | null): number | null => {
    const el = document.elementFromPoint(x, y);
    const pad = el?.closest<HTMLElement>("[data-pad]");
    if (pad) return Number(pad.dataset.pad);
    return from === null && el?.closest("[data-pond]") ? END : null;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>, item: Picked, from: number | null) => {
    if (event.button !== 0) return;
    // On a touchscreen only the grip drags, so the list still scrolls.
    if (event.pointerType === "touch" && !(event.target as HTMLElement).closest("[data-grip]")) return;
    start.current = { x: event.clientX, y: event.clientY, item, from, id: event.pointerId };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const origin = start.current;
    if (!origin || origin.id !== event.pointerId) return;
    if (!drag) {
      if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < 6) return;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setDrag({ item: origin.item, from: origin.from, x: event.clientX, y: event.clientY, over: padAt(event.clientX, event.clientY, origin.from) });
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLElement>, onTap: () => void) => {
    const origin = start.current;
    start.current = null;
    if (!origin) return;
    if (!drag) {
      onTap();
      return;
    }
    const over = padAt(event.clientX, event.clientY, drag.from);
    if (over !== null && roomFor(drag.item)) place(drag.item, over);
    setDrag(null);
  };

  const onPointerCancel = () => {
    start.current = null;
    setDrag(null);
  };

  const dragProps = (item: Picked, from: number | null, onTap: () => void): DragHandlers => ({
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => onPointerDown(event, item, from),
    onPointerMove,
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => onPointerUp(event, onTap),
    onPointerCancel,
  });

  // ---- the list ----

  const needle = query.trim().toLowerCase();
  const groups = useMemo(() => {
    const matching = day.candidates.filter((candidate) => !needle || candidate.title.toLowerCase().includes(needle));
    const order: { group: CandidateGroup; title: string }[] = [
      { group: "habits", title: `Habits ${dayWord}` },
      { group: "due", title: `Due ${dayWord}` },
      { group: "overdue", title: "Overdue" },
      { group: "practices", title: "Practices" },
      { group: "later", title: "Other to-dos" },
    ];
    return order
      .map(({ group, title }) => ({ group, title, items: matching.filter((candidate) => candidate.group === group) }))
      .filter((section) => section.items.length > 0);
  }, [day.candidates, needle, dayWord]);

  const save = () => {
    startTransition(async () => {
      const result = await setFrogs({ date: day.dateISO, frogs: picked.map(toRef) });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(
        picked.length === 0
          ? `No frog for ${dayWord}.`
          : picked.length === 1
            ? `That's ${dayWord}'s frog.`
            : `${upper(countFrogs(picked.length))} for ${dayWord}. Eat the first one first.`,
      );
      onDone();
    });
  };

  return (
    <div className="flex max-h-[min(92dvh,760px)] flex-col max-sm:h-dvh max-sm:max-h-none">
      <div className="border-border/70 border-b px-5 pt-5 pb-4 pr-14 sm:px-7">
        <DialogTitle className="font-display text-heading leading-tight">
          {day.name}&apos;s {frogNoun(Math.max(1, picked.length))}
        </DialogTitle>
        <DialogDescription className="text-muted-foreground mt-1 text-label">
          What matters most, and probably what you&apos;d rather put off. Drag as many onto the pond as the day needs, or tap
          them. The top pad is eaten first, then the next, then everything else.
        </DialogDescription>
      </div>

      <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-2 md:overflow-hidden">
        {/* The pond: a lily pad for each frog, and always one more. */}
        <section data-pond aria-label={`${day.name}'s frogs`} className="frog-pond-panel relative isolate min-h-56 overflow-hidden px-5 py-5 sm:px-7 md:overflow-y-auto">
          {/* The pads float at the surface; under them, the pond is alive. */}
          <svg aria-hidden viewBox="0 0 400 180" preserveAspectRatio="xMidYMax slice" className="mind-scene pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-44 w-full opacity-90">
            <Weed x={28} y={184} h={120} phase={0.4} />
            <Weed x={52} y={184} h={84} phase={2} />
            <Weed x={352} y={184} h={140} phase={1.2} />
            <Weed x={378} y={184} h={96} phase={2.8} />
            <Tadpole x={150} y={120} s={0.9} delay={1} />
            <Tadpole x={196} y={140} s={0.75} delay={4} />
            <Tadpole x={252} y={110} s={0.8} delay={7} legs />
            {[
              [120, 80, 3],
              [128, 60, 2],
              [300, 90, 2.5],
              [292, 66, 1.8],
            ].map(([cx, cy, r]) => (
              <circle key={`${cx},${cy}`} cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth={1} data-fx="rise" style={{ animationDelay: `${cx % 7}s`, animationDuration: "8s" }} />
            ))}
          </svg>
          <ol className="relative space-y-3">
            {Array.from({ length: full ? picked.length : picked.length + 1 }, (_, index) => {
              const item = picked[index];
              // The free pad also lights up for a drop anywhere else on the pond.
              const over = drag !== null && (drag.over === index || (!item && drag.over === END));
              return (
                <li key={item?.key ?? `empty-${index}`} data-pad={index}>
                  {item ? (
                    <div
                      {...dragProps(item, index, () => {})}
                      className={cn(
                        "group bg-card/95 relative flex min-h-16 touch-pan-y items-center gap-3 rounded-[22px] border border-[var(--card-edge)] py-2.5 pr-2 pl-3 shadow-[0_8px_24px_-14px_rgba(10,40,30,0.55)] transition-[transform,box-shadow] select-none",
                        over && "ring-primary scale-[1.02] ring-2",
                        drag?.from === index && "opacity-50",
                      )}
                    >
                      <span data-grip className="text-muted-foreground/70 hidden cursor-grab touch-none sm:block" aria-hidden>
                        <GripVertical className="size-4" />
                      </span>
                      <span className="relative shrink-0">
                        <Frog className="h-9 w-auto" />
                        <span className="bg-primary text-primary-foreground absolute -top-1.5 -left-1.5 flex size-5 items-center justify-center rounded-full text-[0.6875rem] font-semibold tabular-nums">
                          {index + 1}
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 block text-label leading-snug font-medium break-words">{item.title}</span>
                        <span className="text-muted-foreground block truncate text-micro">
                          {index === 0 && picked.length > 1 ? "Eat first · " : ""}
                          {item.detail ?? KIND_LABEL[item.kind]}
                        </span>
                      </span>
                      <span className="-mr-1 flex shrink-0 items-center">
                        {picked.length > 1 && (
                          <>
                            <Button type="button" variant="ghost" size="icon-sm" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move ${item.title} up`}>
                              <ArrowUp className="size-4" />
                            </Button>
                            <Button type="button" variant="ghost" size="icon-sm" disabled={index >= picked.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${item.title} down`}>
                              <ArrowDown className="size-4" />
                            </Button>
                          </>
                        )}
                        <Button type="button" variant="ghost" size="icon-sm" onClick={() => remove(item.key)} aria-label={`Take ${item.title} off the pad`}>
                          <X className="size-4" />
                        </Button>
                      </span>
                    </div>
                  ) : (
                    <div
                      className={cn(
                        "flex items-center gap-3 rounded-[22px] border-2 border-dashed border-white/55 bg-white/10 px-4 text-white transition-[transform,background-color]",
                        // The first pad asks for the frog; after that it's only room for more.
                        picked.length === 0 ? "min-h-16" : "min-h-12 border-white/40 bg-white/5",
                        over && "scale-[1.02] border-white bg-white/25",
                      )}
                    >
                      <PadIcon className="h-7 w-auto shrink-0" />
                      <span className="text-label font-medium drop-shadow-[0_1px_1px_rgba(0,30,30,0.4)]">
                        {drag ? "Drop it here" : index === 0 ? "Drag the frog here, or tap one" : "Room for another, if the day needs it"}
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="relative mt-4 text-micro text-white/90 drop-shadow-[0_1px_1px_rgba(0,30,30,0.4)]">
            {picked.length === 0
              ? "Nothing on the pond yet."
              : picked.length === 1
                ? "One frog on the pond."
                : `${upper(countFrogs(picked.length))} on the pond, eaten top to bottom.`}{" "}
            A day counts once every frog on it is eaten.
          </p>
        </section>

        {/* Everything that could be a frog. */}
        <section aria-label="Could be a frog" className="flex min-h-0 flex-col md:overflow-hidden">
          <div className="space-y-2 px-5 pt-5 sm:px-7">
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                addTyped();
              }}
            >
              <label htmlFor="frog-new" className="sr-only">
                A new to-do as a frog
              </label>
              <Input
                id="frog-new"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                maxLength={200}
                autoComplete="off"
                placeholder={`A new to-do for ${dayWord}…`}
                className="h-11 rounded-xl"
              />
              <Button type="submit" variant="outline" className="rounded-xl" disabled={!typed.trim()}>
                <Plus className="size-4" aria-hidden />
                Add
              </Button>
            </form>
            <div className="relative">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
              <label htmlFor="frog-search" className="sr-only">
                Find a habit, practice or to-do
              </label>
              <Input
                id="frog-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                autoComplete="off"
                placeholder="Find a habit, practice or to-do"
                className="h-10 rounded-xl pl-9"
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pt-4 pb-5 sm:px-7">
            {groups.length === 0 && (
              <p className="text-muted-foreground py-8 text-center text-label">
                {needle ? "Nothing matches. Type it above to make it a new to-do." : "Nothing to choose from yet. Type a new to-do above."}
              </p>
            )}
            {groups.map((section) => (
              <div key={section.group} className="space-y-1.5">
                <h3 className="text-muted-foreground text-micro font-semibold tracking-wide uppercase">{section.title}</h3>
                <ul className="space-y-1.5">
                  {section.items.map((candidate) => {
                    const activate = () => {
                      if (pickedKeys.has(candidate.key)) remove(candidate.key);
                      else if (roomFor(candidateToPicked(candidate))) place(candidateToPicked(candidate), null);
                    };
                    return (
                      <CandidateRow
                        key={candidate.key}
                        candidate={candidate}
                        picked={pickedKeys.has(candidate.key)}
                        full={full}
                        dragging={drag?.item.key === candidate.key}
                        onActivate={activate}
                        dragProps={dragProps(candidateToPicked(candidate), null, activate)}
                      />
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="border-border/70 bg-card flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3 sm:px-7">
        <p className="text-muted-foreground mr-auto text-micro tabular-nums">
          {picked.length} chosen
        </p>
        <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="button" onClick={save} disabled={pending} className="min-w-28">
          {pending ? "Setting…" : picked.length === 0 && day.frogs.length > 0 ? "Clear the frogs" : picked.length > 1 ? "Set the frogs" : "Set the frog"}
        </Button>
      </div>

      {/* What's being dragged, under the finger. */}
      {drag && (
        <div
          aria-hidden
          className="bg-card pointer-events-none fixed z-[60] flex max-w-64 -translate-x-1/2 -translate-y-1/2 rotate-[-3deg] items-center gap-2 rounded-full border border-[var(--card-edge)] py-1.5 pr-4 pl-2 shadow-xl"
          style={{ left: drag.x, top: drag.y }}
        >
          <Frog className="h-6 w-auto shrink-0" />
          <span className="truncate text-label font-medium">{drag.item.title}</span>
        </div>
      )}
    </div>
  );
}

const candidateToPicked = (candidate: FrogCandidate): Picked => ({
  key: candidate.key,
  kind: candidate.kind,
  id: candidate.id,
  title: candidate.title,
  detail: candidate.detail,
  section: candidate.section,
});

function CandidateRow({
  candidate,
  picked,
  full,
  dragging,
  onActivate,
  dragProps,
}: {
  candidate: FrogCandidate;
  picked: boolean;
  full: boolean;
  dragging: boolean;
  onActivate: () => void;
  dragProps: DragHandlers;
}) {
  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        aria-pressed={picked}
        aria-label={`${candidate.title}${picked ? ", on a lily pad" : ""}`}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onActivate();
          }
        }}
        {...dragProps}
        className={cn(
          "group border-border/80 hover:border-primary/45 hover:bg-accent/35 focus-visible:ring-ring flex min-h-12 cursor-pointer touch-pan-y items-center gap-2.5 rounded-xl border px-2.5 py-2 transition-colors select-none focus-visible:ring-2 focus-visible:outline-none sm:cursor-grab",
          picked && "border-primary/50 bg-accent/40",
          dragging && "opacity-40",
          candidate.done && !picked && "opacity-70",
        )}
      >
        <span data-grip className="text-muted-foreground/70 -my-2 -ml-1 flex min-h-11 w-6 shrink-0 touch-none items-center justify-center" aria-hidden>
          <GripVertical className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-label font-medium">{candidate.title}</span>
          <span className="text-muted-foreground flex items-center gap-1.5 truncate text-micro">
            {candidate.section ? (
              <span className={cn("text-foreground/80 rounded-full px-1.5 py-px text-[0.6875rem] font-medium", SECTION_TINT[candidate.section])}>
                {candidate.section}
              </span>
            ) : (
              candidate.detail
            )}
            {candidate.done && <span>· already done</span>}
          </span>
        </span>
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors",
            picked ? "bg-primary border-primary text-primary-foreground" : "border-border text-muted-foreground group-hover:text-foreground",
            !picked && full && "opacity-40",
          )}
          aria-hidden
        >
          {picked ? <Check className="size-4" /> : <Plus className="size-4" />}
        </span>
      </div>
    </li>
  );
}

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
