"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

import { completeMantra } from "@/app/(app)/mind/mantra-actions";
import { MantraSession } from "@/components/mantra-session";
import type { MantraPrompt } from "@/lib/mantra-data";

const STORAGE_PREFIX = "mantra:prompted:";
const listeners = new Set<() => void>();
/**
 * Tracks a prompt currently open on screen so marking `sessionStorage` on
 * first display doesn't immediately hide it on the next render (or under
 * React StrictMode), while a reload or dismissal stays quiet for the session.
 */
let activeDay: string | null = null;
const memoryDismissed = new Set<string>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function storageKey(todayISO: string) {
  return `${STORAGE_PREFIX}${todayISO}`;
}

function shouldShowPrompt(todayISO: string | null): boolean {
  if (!todayISO) return false;
  if (activeDay === todayISO) return true;
  if (memoryDismissed.has(todayISO)) return false;
  try {
    return window.sessionStorage.getItem(storageKey(todayISO)) !== "1";
  } catch {
    return true;
  }
}

function dismissPrompt(todayISO: string) {
  activeDay = null;
  memoryDismissed.add(todayISO);
  try {
    window.sessionStorage.setItem(storageKey(todayISO), "1");
  } catch {
    // Blocked storage: `memoryDismissed` still keeps it quiet.
  }
  emit();
}

/**
 * Triggers the daily Mantra typing ritual once when a signed-in user opens the
 * web app (on any page) and hasn't done today's mantra yet.
 *
 * Uses `sessionStorage` keyed by the user's local calendar day so dismissing it
 * keeps it quiet for the rest of that visit across every route and layout,
 * while finishing it writes today's `MantraLog` so it won't prompt again today
 * in any tab or device.
 */
export function MantraGate({ prompt }: { prompt: MantraPrompt | null }) {
  const router = useRouter();
  const todayISO = prompt && prompt.items.length > 0 ? prompt.todayISO : null;

  const open = useSyncExternalStore(
    subscribe,
    () => shouldShowPrompt(todayISO),
    () => false,
  );

  useEffect(() => {
    if (!open || !todayISO) return;
    activeDay = todayISO;
    try {
      window.sessionStorage.setItem(storageKey(todayISO), "1");
    } catch {
      // Blocked storage: still shown once on this visit.
    }
  }, [open, todayISO]);

  if (!open || !prompt || !todayISO) return null;

  const handleComplete = async () => {
    try {
      const state = await completeMantra();
      if (state.status === "error") return false;
      router.refresh();
      return true;
    } catch {
      return false;
    }
  };

  return (
    <MantraSession
      items={prompt.items}
      onComplete={handleComplete}
      onClose={() => dismissPrompt(todayISO)}
      onCustomize={() => {
        dismissPrompt(todayISO);
        router.push("/mind?tab=mantra");
      }}
    />
  );
}
