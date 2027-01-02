import type { TierlistHabitId } from "@/lib/tierlist";
import { cn } from "@/lib/utils";

/**
 * Handcrafted SVG emblems for every built-in habit across Mind, Heart, Body,
 * Skills, and Close the day. Each logo uses `currentColor` paired with subtle
 * translucent fills so it harmonizes across both Cotton Candy (light) and
 * Midnight (dark) glass surfaces.
 */
export function HabitLogo({
  id,
  className,
}: {
  id: TierlistHabitId;
  className?: string;
}) {
  const shared = cn("size-8 shrink-0", className);

  switch (id) {
    // Mind — Hot-air balloon lifting thoughts away
    case "mind:braindump":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <path
            d="M18 4.5C11.9 4.5 7.5 9 7.5 14.8c0 4.6 3.5 8.5 6.8 11.2h7.4c3.3-2.7 6.8-6.6 6.8-11.2C28.5 9 24.1 4.5 18 4.5Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M18 4.5c-2.6 2.8-3.8 6.4-3.8 10.3 0 4.3 1.4 8 3.8 11.2M18 4.5c2.6 2.8 3.8 6.4 3.8 10.3 0 4.3-1.4 8-3.8 11.2"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeOpacity="0.7"
          />
          <path
            d="M14.8 29h6.4l-.8 3a1.2 1.2 0 0 1-1.15.9h-2.5a1.2 1.2 0 0 1-1.15-.9l-.8-3Z"
            fill="currentColor"
            fillOpacity="0.32"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M15.4 26v3M20.6 26v3" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );

    // Mind — Bound notebook with glowing spark for Journal
    case "mind:journal":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <rect
            x="8"
            y="6.5"
            width="18.5"
            height="23"
            rx="3"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M12.5 6.5v23M16 13h6.5M16 17.5h6.5M16 22h4.2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeOpacity="0.8"
          />
          <path
            d="M27.5 6.5l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9.9-2.3Z"
            fill="currentColor"
            fillOpacity="0.55"
            stroke="currentColor"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
        </svg>
      );

    // Mind — Moonlit lotus for Meditation
    case "mind:meditate":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <path
            d="M23.5 6.2a4.6 4.6 0 1 0 5.3 5.3 3.7 3.7 0 1 1-5.3-5.3Z"
            fill="currentColor"
            fillOpacity="0.4"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M18 11.5c2.8 3.1 4.2 6.6 4.2 10.2 0 2.5-1.9 4.5-4.2 4.5s-4.2-2-4.2-4.5c0-3.6 1.4-7.1 4.2-10.2Z"
            fill="currentColor"
            fillOpacity="0.24"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M13.8 22.8c-3.5-.3-6.5-2.6-7.8-6 3.5-.5 6.8 1.2 8.2 4.1M22.2 22.8c3.5-.3 6.5-2.6 7.8-6-3.5-.5-6.8 1.2-8.2 4.1"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 28.8c3 1.4 6.2 1.7 9.5 1.7s6.5-.3 9.5-1.7"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeOpacity="0.75"
          />
        </svg>
      );

    // Mind — Open book & bookmark for Reading
    case "mind:reading":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <path
            d="M5.5 9.5c3.8-.9 8.4-.2 12.5 2.4 4.1-2.6 8.7-3.3 12.5-2.4v17.2c-3.9-.9-8.5-.2-12.5 2.3-4-2.5-8.6-3.2-12.5-2.3V9.5Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M18 11.9V29" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M23.5 9.8v8.4l2-1.5 2 1.5V9.5"
            fill="currentColor"
            fillOpacity="0.45"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M9 15h5.2M9 19h5.2M9 23h3.6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeOpacity="0.7"
          />
        </svg>
      );

    // Mind — Mountain summit & guiding star for Wishes (WOOP)
    case "mind:wishes":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <path
            d="M18 4.8l1.2 3.3 3.3 1.2-3.3 1.2L18 13.8l-1.2-3.3-3.3-1.2 3.3-1.2L18 4.8Z"
            fill="currentColor"
            fillOpacity="0.45"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <path
            d="M4.5 29.5 14.5 15.8l4.5 5.8 3.6-4.5 8.9 12.4H4.5Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M11.6 19.8 14.5 21l2.8-1.4"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.75"
          />
        </svg>
      );

    // Mind — Balanced scales of clarity for Disputations (ABCDE)
    case "mind:disputations":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <path
            d="M18 7v22M12.5 29h11M8.5 11.5h19"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M10.5 11.5 6.5 20.5h8l-4-9ZM25.5 11.5l-4 9h8l-4-9Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M6.3 20.5a4.2 4.2 0 0 0 8.4 0h-8.4ZM21.3 20.5a4.2 4.2 0 0 0 8.4 0h-8.4Z"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="7" r="1.8" fill="currentColor" />
        </svg>
      );

    // Mind — Calligraphy quill & calm line for Mantra
    case "mind:mantra":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <path
            d="M28.5 6.5c-7.5.4-14 4.8-17 12.2l-2.5 6.8 6.8-2.5c7.4-3 11.8-9.5 12.7-16.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M9 25.5 23.5 11"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M6.5 29.5c3.8-1.4 6.7-1.4 9.8 0 3.1 1.4 6.3 1.4 10.7 0"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeOpacity="0.75"
          />
        </svg>
      );

    // Heart — Dome & five stars for The five daily prayers
    case "heart:prayer":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <circle cx="8" cy="12" r="1.2" fill="currentColor" />
          <circle cx="12.5" cy="7.8" r="1.2" fill="currentColor" />
          <circle cx="18" cy="6.2" r="1.4" fill="currentColor" />
          <circle cx="23.5" cy="7.8" r="1.2" fill="currentColor" />
          <circle cx="28" cy="12" r="1.2" fill="currentColor" />
          <path
            d="M18 11.5c-3.8 2.6-6.8 5.2-6.8 8.8h13.6c0-3.6-3-6.2-6.8-8.8Z"
            fill="currentColor"
            fillOpacity="0.25"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 20.3h19v9.2h-19v-9.2Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M15.4 29.5v-4.2a2.6 2.6 0 0 1 5.2 0v4.2"
            fill="currentColor"
            fillOpacity="0.35"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );

    // Heart — Glowing lantern for Gratitude
    case "heart:gratitude":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <path
            d="M15 6.5h6M18 6.5V9.5M14 29.5h8"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M12.5 11.5c0-1.1.9-2 2-2h7c1.1 0 2 .9 2 2l2 4.5-2 8.5c0 1.1-.9 2-2 2h-7c-1.1 0-2-.9-2-2l-2-8.5 2-4.5Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M18 14.2c1.6 1.9 2.4 3.4 2.4 4.8a2.4 2.4 0 1 1-4.8 0c0-1.4.8-2.9 2.4-4.8Z"
            fill="currentColor"
            fillOpacity="0.55"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 16h1.8M27.7 16h1.8"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeOpacity="0.7"
          />
        </svg>
      );

    // Heart — Raised hands cradling light for Du'a
    case "heart:dua":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <path
            d="M18 5.2l1 2.7 2.7 1-2.7 1-1 2.7-1-2.7-2.7-1 2.7-1 1-2.7Z"
            fill="currentColor"
            fillOpacity="0.5"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 18.5c2.2 0 4.5 1.2 6.8 3.6l3.2 3.4v4H13c-3.8 0-6.5-2.8-6.5-6.6v-4.4ZM29.5 18.5c-2.2 0-4.5 1.2-6.8 3.6l-3.2 3.4v4H23c3.8 0 6.5-2.8 6.5-6.6v-4.4Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </svg>
      );

    // Heart — Open book on wooden rehal stand for Daily recitation
    case "heart:recitation":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <path
            d="M6.5 10.5 18 17.2l11.5-6.7v8.2L18 24.5 6.5 18.7v-8.2Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M18 17.2v7.3M11.5 21.5l13 8.5M24.5 21.5l-13 8.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="8" r="2" fill="currentColor" fillOpacity="0.45" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      );

    // Body — Dumbbell with vitality leaf arc for Exercises
    case "body:exercises":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <rect
            x="5.5"
            y="13.5"
            width="4"
            height="9"
            rx="1.5"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <rect
            x="9.5"
            y="10.5"
            width="4"
            height="15"
            rx="1.5"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <rect
            x="22.5"
            y="10.5"
            width="4"
            height="15"
            rx="1.5"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <rect
            x="26.5"
            y="13.5"
            width="4"
            height="9"
            rx="1.5"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path
            d="M13.5 18h9"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      );

    // Body — Hourglass & crescent for Fasting
    case "body:fasting":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <path
            d="M10 6.5h16M10 29.5h16"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d="M12 6.5v4.2c0 3 2.5 5.4 6 7.3 3.5-1.9 6-4.3 6-7.3V6.5H12ZM12 29.5v-4.2c0-3 2.5-5.4 6-7.3 3.5 1.9 6 4.3 6 7.3v4.2H12Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M14.2 26.8h7.6c-.4-1.8-1.9-3.2-3.8-4.1-1.9.9-3.4 2.3-3.8 4.1Z"
            fill="currentColor"
            fillOpacity="0.48"
          />
        </svg>
      );

    // Body — Two-tone apothecary capsule for Medicines
    case "body:medicines":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <g transform="rotate(-45 18 18)">
            <rect
              x="7.5"
              y="12.5"
              width="21"
              height="11"
              rx="5.5"
              fill="currentColor"
              fillOpacity="0.14"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <path
              d="M18 12.5h5a5.5 5.5 0 0 1 0 11h-5v-11Z"
              fill="currentColor"
              fillOpacity="0.38"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <path
              d="M11.5 16h3.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeOpacity="0.7"
            />
          </g>
        </svg>
      );

    // Skills — Orbital ring & code chevrons for Development
    case "skills:development":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <circle
            cx="18"
            cy="18"
            r="12"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeDasharray="3.5 2.5"
          />
          <path
            d="M13.5 14 9.5 18l4 4M22.5 14l4 4-4 4M19.5 12.5l-3 11"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="27.5" cy="9.5" r="2.1" fill="currentColor" />
        </svg>
      );

    // Skills — Minimalist frog on lilypad for Eating the Frog
    case "skills:frog":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <circle
            cx="12.5"
            cy="12"
            r="3.2"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <circle
            cx="23.5"
            cy="12"
            r="3.2"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <circle cx="12.5" cy="12" r="1.1" fill="currentColor" />
          <circle cx="23.5" cy="12" r="1.1" fill="currentColor" />
          <path
            d="M8 20c0-4.4 4.5-7.4 10-7.4s10 3 10 7.4c0 4-4.5 6.8-10 6.8S8 24 8 20Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M13.5 21.2c1.4 1.4 3 2 4.5 2s3.1-.6 4.5-2"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d="M6.5 29.8c3.6.9 7.6 1.2 11.5 1.2s7.9-.3 11.5-1.2"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeOpacity="0.65"
          />
        </svg>
      );

    // Skills — Pleated chef toque with warm steam for Cooking
    case "skills:cooking":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <path
            d="M10.5 22.5v-1.2a5.2 5.2 0 0 1-1.3-10 5.5 5.5 0 0 1 8.8-3.8 5.5 5.5 0 0 1 8.8 3.8 5.2 5.2 0 0 1-1.3 10v1.2h-15Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect
            x="10.5"
            y="22.5"
            width="15"
            height="6.2"
            rx="1.8"
            fill="currentColor"
            fillOpacity="0.32"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M15 22.5v-4M21 22.5v-4"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeOpacity="0.7"
          />
        </svg>
      );

    // Close the day — Sunset horizon & evening star for Ending summary
    case "close:ending-summary":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={shared} aria-hidden>
          <path
            d="M11 22.5a7 7 0 0 1 14 0H11Z"
            fill="currentColor"
            fillOpacity="0.32"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M18 9.2v2.4M10.2 12.6l1.7 1.7M25.8 12.6l-1.7 1.7"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M5.5 22.5h25M8.5 26.2h19M12.5 29.8h11"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeOpacity="0.85"
          />
        </svg>
      );
  }
}
