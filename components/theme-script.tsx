"use client";

import { useRef } from "react";
import { useServerInsertedHTML } from "next/navigation";

import {
  DARK_PALETTES,
  EVENING_ENDS_AT,
  EVENING_PALETTE,
  EVENING_STORAGE_KEY,
  THEMES,
  THEME_ATTR,
  THEME_STORAGE_KEY,
} from "@/lib/theme";

const THEME_INIT_SCRIPT = `
try {
  var themes = ${JSON.stringify(THEMES)};
  var darkPalettes = ${JSON.stringify(DARK_PALETTES)};
  var stored = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
  var palette = themes.indexOf(stored) >= 0 && stored !== "system" ? stored
    : (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  var evening = null;
  try { evening = JSON.parse(localStorage.getItem(${JSON.stringify(EVENING_STORAGE_KEY)}) || "null"); } catch (e) {}
  var hour = new Date().getHours();
  if (evening && evening.on === true && (hour >= evening.from || hour < ${EVENING_ENDS_AT})) palette = ${JSON.stringify(EVENING_PALETTE)};
  var dark = darkPalettes.indexOf(palette) >= 0;
  var root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.removeAttribute(${JSON.stringify(THEME_ATTR)});
  root.style.colorScheme = dark ? "dark" : "light";
} catch (error) {}
`.trim();

/**
 * The before-paint theme script.
 *
 * Injected into the initial SSR HTML stream via `useServerInsertedHTML` so it
 * runs synchronously before first paint (avoiding a light flash for dark-theme
 * users), while returning `null` on the client so React 19 never encounters a
 * `<script>` tag during client rendering, HMR, or hydration recovery.
 */
export function ThemeScript() {
  const inserted = useRef(false);

  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return (
      <script
        id="unravel-theme"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
      />
    );
  });

  return null;
}
