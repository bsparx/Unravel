"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { BrainDumpPaper } from "@/components/brain-dump-paper";
import { BrainDumpSession, type DumpResult } from "@/components/brain-dump-session";
import { CustomMantraDialog } from "@/components/custom-mantra-dialog";
import { DisputationRevisit } from "@/components/disputation-revisit";
import { DumpLetter } from "@/components/dump-envelope";
import { DisputationRitual } from "@/components/disputation-ritual";
import { MantraCustomize } from "@/components/mantra-customize";
import { MantraSession } from "@/components/mantra-session";
import type { MeditationChoice } from "@/components/meditation/meditation-picker";
import { MeditationSession, type SessionResult } from "@/components/meditation/meditation-session";
import { primeAudio } from "@/components/meditation/sound";
import { BookDialog } from "@/components/reading/book-dialog";
import { LogReadingDialog } from "@/components/reading/log-reading-dialog";
import { Button } from "@/components/ui/button";
import {
  OffDayBanner,
  OffDayTabsMenu,
  RestDayCard,
  SectionTabs,
  useUrlTab,
  type TabDot,
} from "@/components/section-tabs";
import { WishRehearsal } from "@/components/wish-rehearsal";
import { WoopRitual } from "@/components/woop-ritual";
import type { DisputationCard, DisputationFields } from "@/lib/disputation";
import type { DumpKind, DumpMinutes } from "@/lib/brain-dump";
import type { CustomMantraRow } from "@/lib/mantra-data";
import type { DumpRow, MindView } from "@/lib/mind-data";
import type { ShelfBook } from "@/lib/reading-data";
import type { Tending } from "@/lib/tending";
import type { MindTab } from "@/lib/mind-tabs";
import type { WishCard, WoopFields } from "@/lib/woop";
import { findMeditation } from "@/lib/meditations";

import {
  rehearseWish,
  revisitDisputation,
  saveBrainDump,
  saveDisputation,
  saveMeditation,
  saveWish,
} from "../actions";
import {
  archiveCustomMantra,
  completeMantra,
  saveCustomMantra,
  saveMantraSet,
  undoMantra,
} from "../mantra-actions";
import { BrainDumpPanel } from "./braindump-panel";
import { DisputationsPanel } from "./disputations-panel";
import { JournalPanel } from "./journal-panel";
import { MantraPanel } from "./mantra-panel";
import { MeditatePanel } from "./meditate-panel";
import { ReadingPanel } from "./reading-panel";
import { WishesPanel } from "./wishes-panel";


type Editing =
  | { kind: "wish"; card: WishCard | null }
  | { kind: "disputation"; card: DisputationCard | null }
  | { kind: "meditation"; choice: MeditationChoice; tending: Tending }
  | { kind: "rehearse"; card: WishCard }
  | { kind: "revisit"; card: DisputationCard }
  | { kind: "dump"; dump: DumpKind; minutes: DumpMinutes; tending: Tending }
  | { kind: "dump-paper"; dump: DumpKind }
  | { kind: "dump-read"; row: DumpRow }
  | { kind: "book" }
  | { kind: "log"; book: ShelfBook }
  | { kind: "mantra" }
  | { kind: "custom-mantra"; row: CustomMantraRow | null }
  | null;

const LABELS: Record<MindTab, string> = {
  braindump: "Brain dump",
  journal: "Journal",
  meditate: "Meditate",
  reading: "Reading",
  wishes: "Wishes",
  disputations: "Disputations",
  mantra: "Mantra",
};

// What each tab's dot says, done or not yet.
const DOT: Record<MindTab, TabDot> = {
  braindump: { colour: "bg-[var(--balloon-env-1)]", done: "You've emptied your head today", not: "No brain dump yet today", srDone: "(done today)", srNot: "(not yet today)" },
  journal: { colour: "bg-[var(--journal-dot)]", done: "You've written in your journal today", not: "No journal entry yet today", srDone: "(written today)", srNot: "(not yet today)" },
  meditate: { colour: "bg-[var(--garden-light)]", done: "You've sat today", not: "No sitting yet today", srDone: "(sat today)", srNot: "(not yet today)" },
  reading: { colour: "bg-[var(--reading-dot)]", done: "You've read today", not: "No reading yet today", srDone: "(read today)", srNot: "(not yet today)" },
  wishes: { colour: "bg-[var(--woop-wish)]", done: "You've rehearsed a wish today", not: "No wish rehearsed yet today", srDone: "(rehearsed today)", srNot: "(not yet today)" },
  disputations: { colour: "bg-[var(--abcde-energization)]", done: "You've argued one back today", not: "None written or revisited today", srDone: "(done today)", srNot: "(not yet today)" },
  mantra: { colour: "bg-[var(--mantra-dot)]", done: "You've typed your mantras today", not: "No mantras typed yet today", srDone: "(done today)", srNot: "(not yet today)" },
};

const DOT_COLOURS: Record<MindTab, string> = {
  braindump: DOT.braindump.colour,
  journal: DOT.journal.colour,
  meditate: DOT.meditate.colour,
  reading: DOT.reading.colour,
  wishes: DOT.wishes.colour,
  disputations: DOT.disputations.colour,
  mantra: DOT.mantra.colour,
};

/**
 * /mind: up to six practices behind one switch, for the head: emptying it,
 * stilling it, feeding it, aiming it, arguing with it, and grounding it.
 * Gratitude and du'a live on /heart.
 */
export function MindBoard({
  initialTab,
  activeTabs,
  offDayTabs,
  view,
}: {
  initialTab: MindTab | null;
  activeTabs: MindTab[];
  offDayTabs: MindTab[];
  view: MindView;
}) {
  const { active, settled, disputations } = view;
  const [tab, switchTab] = useUrlTab<MindTab>(initialTab, activeTabs);
  const [editing, setEditing] = useState<Editing>(null);
  const [customizingMantra, setCustomizingMantra] = useState(false);

  const onSaveWish = async (fields: WoopFields, id?: string) => {
    const formData = new FormData();
    if (id) formData.set("id", id);
    formData.set("wish", fields.wish);
    formData.set("outcome", fields.outcome);
    formData.set("obstacle", fields.obstacle);
    formData.set("plan", fields.plan);
    try {
      const state = await saveWish(formData);
      if (state.status === "error") {
        toast.error(state.message);
        return false;
      }
      setEditing(null);
      toast.success(id ? "Wish rewritten." : "Wish sealed.");
      return true;
    } catch {
      toast.error("Couldn't save that. What you wrote is still here.");
      return false;
    }
  };

  const onSaveDisputation = async (fields: DisputationFields, id?: string) => {
    const formData = new FormData();
    if (id) formData.set("id", id);
    const keys: (keyof DisputationFields)[] = [
      "adversity", "belief", "beliefBefore", "consequences", "evidence",
      "alternatives", "implications", "usefulness", "energization", "beliefAfter",
    ];
    for (const key of keys) {
      const value = fields[key];
      formData.set(key, value === null ? "" : String(value));
    }
    try {
      const state = await saveDisputation(formData);
      if (state.status === "error") {
        toast.error(state.message);
        return false;
      }
      setEditing(null);
      toast.success(id ? "Disputation updated." : "Filed. Well argued.");
      return true;
    } catch {
      toast.error("Couldn't save that. What you wrote is still here.");
      return false;
    }
  };

  const onSaveMeditation = async (choice: MeditationChoice, result: SessionResult) => {
    const formData = new FormData();
    formData.set("kind", choice.kind);
    formData.set("options", JSON.stringify(choice.options));
    formData.set("seconds", String(result.seconds));
    if (result.count !== null) formData.set("count", String(result.count));
    formData.set("completed", String(result.completed));
    formData.set("startedAt", result.startedAt.toISOString());
    try {
      const state = await saveMeditation(formData);
      return state.status !== "error";
    } catch {
      return false;
    }
  };

  // Whether today counts yet, per tab: the same day the scene counts.
  const doneToday: Record<MindTab, boolean> = {
    braindump: view.braindump.tending.today,
    journal: view.journal.tending.today,
    meditate: view.meditation.tending.today,
    reading: view.reading.tending.today,
    wishes: view.wishTending.today,
    disputations: view.disputationTending.today,
    mantra: view.mantra.tending.today,
  };

  const onCompleteMantra = async () => {
    try {
      const state = await completeMantra();
      if (state.status === "error") {
        toast.error(state.message);
        return false;
      }
      return true;
    } catch {
      return false;
    }
  };

  const onSaveMantraSet = async (set: string[]) => {
    const formData = new FormData();
    formData.set("set", JSON.stringify(set));
    try {
      const state = await saveMantraSet(formData);
      if (state.status === "error") {
        toast.error(state.message);
        return false;
      }
      setCustomizingMantra(false);
      toast.success("Your mantras are saved.");
      return true;
    } catch {
      toast.error("Couldn't save your mantras. Check your connection.");
      return false;
    }
  };

  const onSaveCustomMantra = async (row: CustomMantraRow | null, text: string) => {
    const formData = new FormData();
    if (row) formData.set("id", row.id);
    formData.set("text", text);
    try {
      const state = await saveCustomMantra(formData);
      if (state.status === "error") return state.message;
      setEditing(null);
      setCustomizingMantra(false);
      toast.success(row ? "Saved." : "Added to your mantras.");
      return null;
    } catch {
      return "Couldn't save that. Check your connection.";
    }
  };

  const onRehearse = async (card: WishCard) => {
    try {
      const state = await rehearseWish(card.id);
      if (state.status === "error") {
        toast.error(state.message);
        return false;
      }
      setEditing(null);
      toast.success("Rehearsed. The mountain keeps today.");
      return true;
    } catch {
      toast.error("Couldn't keep that one. Check your connection.");
      return false;
    }
  };

  const onRevisit = async (card: DisputationCard, belief: number | null) => {
    const formData = new FormData();
    formData.set("id", card.id);
    formData.set("belief", belief === null ? "" : String(belief));
    try {
      const state = await revisitDisputation(formData);
      if (state.status === "error") {
        toast.error(state.message);
        return false;
      }
      setEditing(null);
      toast.success("Revisited. Still argued.");
      return true;
    } catch {
      toast.error("Couldn't keep that one. Check your connection.");
      return false;
    }
  };

  const onSaveDump = async (result: DumpResult) => {
    const formData = new FormData();
    formData.set("kind", result.kind);
    formData.set("body", result.body);
    formData.set("seconds", String(result.seconds));
    formData.set("paper", result.paper ? "true" : "");
    formData.set("tasks", JSON.stringify(result.tasks));
    try {
      const state = await saveBrainDump(formData);
      if (state.status === "error") {
        toast.error(state.message);
        return false;
      }
      return true;
    } catch {
      toast.error(
        result.paper ? "Couldn't keep that. Check your connection." : "Couldn't fold that away. What you wrote is still here.",
      );
      return false;
    }
  };

  const showNew =
    (tab === "wishes" && active.length > 0) || (tab === "disputations" && disputations.length > 0);
  const isViewingOffDay = tab !== null && offDayTabs.includes(tab);

  return (
    <div>
      {(activeTabs.length > 0 || isViewingOffDay) && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <SectionTabs
              label="Mind sections"
              idPrefix="mind"
              tabs={activeTabs}
              value={tab}
              onChange={switchTab}
              labels={LABELS}
              dots={DOT}
              doneToday={doneToday}
            />
            <OffDayTabsMenu
              offDayTabs={offDayTabs}
              value={tab}
              onSelect={switchTab}
              labels={LABELS}
              scheduleLabels={view.scheduleLabels}
              doneToday={doneToday}
              dotColours={DOT_COLOURS}
            />
          </div>

          {/* An empty section carries its own call to action in the sky card;
              one button per intent on screen. */}
          {showNew && (
            <Button
              type="button"
              className="rounded-full"
              onClick={() =>
                setEditing(tab === "wishes" ? { kind: "wish", card: null } : { kind: "disputation", card: null })
              }
            >
              <Plus className="size-4" aria-hidden />
              {tab === "wishes" ? "New wish" : "New disputation"}
            </Button>
          )}
        </div>
      )}

      {tab === null ? (
        <RestDayCard
          sectionName="Mind"
          settingsHash="mind"
          offDayTabs={offDayTabs}
          labels={LABELS}
          scheduleLabels={view.scheduleLabels}
          doneToday={doneToday}
          onOpenTab={switchTab}
        />
      ) : (
        <section id={`mind-${tab}`} role="tabpanel" aria-label={LABELS[tab]}>
          {isViewingOffDay && (
            <OffDayBanner
              practiceLabel={LABELS[tab]}
              scheduleLabel={view.scheduleLabels[tab]}
              settingsHash="mind"
              hasActiveTabs={activeTabs.length > 0}
              onBackToToday={() => switchTab(activeTabs[0] ?? null)}
            />
          )}
          {tab === "wishes" && (
            <WishesPanel
              active={active}
              settled={settled}
              tending={view.wishTending}
              rehearsedToday={view.rehearsedToday}
              onNew={() => setEditing({ kind: "wish", card: null })}
              onOpen={(card) => setEditing({ kind: "wish", card })}
              onRehearse={(card) => setEditing({ kind: "rehearse", card })}
            />
          )}
          {tab === "disputations" && (
            <DisputationsPanel
              entries={disputations}
              tending={view.disputationTending}
              onNew={() => setEditing({ kind: "disputation", card: null })}
              onOpen={(card) => setEditing({ kind: "disputation", card })}
              onRevisit={(card) => setEditing({ kind: "revisit", card })}
            />
          )}
          {tab === "braindump" && (
            <BrainDumpPanel
              view={view.braindump}
              onBegin={(dump, minutes) =>
                setEditing({ kind: "dump", dump, minutes, tending: view.braindump.tending })
              }
              onPaper={(dump) => setEditing({ kind: "dump-paper", dump })}
              onOpen={(row) => setEditing({ kind: "dump-read", row })}
            />
          )}
          {tab === "journal" && <JournalPanel view={view.journal} />}
          {tab === "meditate" && (
            <MeditatePanel
              view={view.meditation}
              onBegin={(choice) => {
                // The tap that begins is the gesture browsers want before sound.
                primeAudio();
                setEditing({ kind: "meditation", choice, tending: view.meditation.tending });
              }}
            />
          )}
          {tab === "reading" && (
            <ReadingPanel
              view={view.reading}
              onAdd={() => setEditing({ kind: "book" })}
              onLog={(book) => setEditing({ kind: "log", book })}
            />
          )}
          {tab === "mantra" && (
            <MantraPanel
              view={view.mantra}
              onBegin={() => {
                primeAudio();
                setEditing({ kind: "mantra" });
              }}
              onCustomize={() => setCustomizingMantra(true)}
              onUndo={async () => {
                await undoMantra();
                toast.success("Today is open again.");
              }}
            />
          )}
        </section>
      )}

      {editing?.kind === "wish" && (
        <WoopRitual
          key={editing.card?.id ?? "new"}
          initial={editing.card}
          onSeal={(fields) => onSaveWish(fields, editing.card?.id)}
          onCancel={() => setEditing(null)}
        />
      )}
      {editing?.kind === "disputation" && (
        <DisputationRitual
          key={editing.card?.id ?? "new"}
          initial={editing.card}
          onSave={(fields) => onSaveDisputation(fields, editing.card?.id)}
          onCancel={() => setEditing(null)}
        />
      )}
      {editing?.kind === "meditation" && (() => {
        const meditation = findMeditation(editing.choice.kind);
        if (!meditation) return null;
        return (
          <MeditationSession
            key={`${editing.choice.kind}-${JSON.stringify(editing.choice.options)}`}
            meditation={meditation}
            options={editing.choice.options}
            tending={editing.tending}
            onSave={(result) => onSaveMeditation(editing.choice, result)}
            onClose={() => setEditing(null)}
          />
        );
      })()}
      {editing?.kind === "rehearse" && (
        <WishRehearsal
          key={editing.card.id}
          woop={editing.card}
          onDone={() => onRehearse(editing.card)}
          onCancel={() => setEditing(null)}
        />
      )}
      {editing?.kind === "revisit" && (
        <DisputationRevisit
          key={editing.card.id}
          entry={editing.card}
          onDone={(belief) => onRevisit(editing.card, belief)}
          onCancel={() => setEditing(null)}
        />
      )}
      {editing?.kind === "dump" && (
        <BrainDumpSession
          kind={editing.dump}
          minutes={editing.minutes}
          tending={editing.tending}
          onSave={onSaveDump}
          onClose={() => setEditing(null)}
        />
      )}
      {editing?.kind === "dump-paper" && (
        <BrainDumpPaper
          kind={editing.dump}
          onSave={async (result) => {
            const ok = await onSaveDump(result);
            if (ok) {
              setEditing(null);
              toast.success(
                result.tasks.length
                  ? `Kept, and ${result.tasks.length} sent to your tasks.`
                  : "Kept. The balloon counts today.",
              );
            }
            return ok;
          }}
          onCancel={() => setEditing(null)}
        />
      )}
      {editing?.kind === "dump-read" && <DumpLetter row={editing.row} onClose={() => setEditing(null)} />}
      {editing?.kind === "book" && <BookDialog initial={null} onClose={() => setEditing(null)} />}
      {editing?.kind === "log" && (
        <LogReadingDialog
          key={editing.book.id}
          book={editing.book}
          todayISO={view.reading.todayISO}
          onClose={() => setEditing(null)}
        />
      )}
      {editing?.kind === "mantra" && view.mantra.items.length > 0 && (
        <MantraSession
          items={view.mantra.items}
          onComplete={onCompleteMantra}
          onClose={() => setEditing(null)}
        />
      )}
      {customizingMantra && (
        <MantraCustomize
          set={view.mantra.set}
          customs={view.mantra.customs}
          onSave={onSaveMantraSet}
          onWriteOwn={() => setEditing({ kind: "custom-mantra", row: null })}
          onEditOwn={(row) => setEditing({ kind: "custom-mantra", row })}
          onArchiveOwn={async (row) => {
            await archiveCustomMantra(row.id);
            toast.success("Deleted.");
          }}
          onClose={() => setCustomizingMantra(false)}
        />
      )}
      {editing?.kind === "custom-mantra" && (
        <CustomMantraDialog
          key={editing.row?.id ?? "new"}
          initial={editing.row}
          onSave={(text) => onSaveCustomMantra(editing.row, text)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
