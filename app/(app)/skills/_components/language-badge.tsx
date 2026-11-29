import { DEV_LANGUAGES, type DevLanguageKey } from "@/lib/dev-roadmaps";
import { cn } from "@/lib/utils";

/**
 * Each language's colour as Tailwind classes, written out in full so the
 * compiler finds them. The colours themselves are CSS variables in
 * globals.css, with a light and a dark value.
 */
export const LANG_STYLE: Record<DevLanguageKey, { badge: string; bar: string; dot: string; ring: string }> = {
  python: {
    badge: "bg-[var(--lang-python)] text-[var(--lang-python-ink)]",
    bar: "*:data-[slot=progress-indicator]:bg-[var(--lang-python)]",
    dot: "bg-[var(--lang-python)]",
    ring: "ring-[var(--lang-python)]",
  },
  javascript: {
    badge: "bg-[var(--lang-javascript)] text-[var(--lang-javascript-ink)]",
    bar: "*:data-[slot=progress-indicator]:bg-[var(--lang-javascript)]",
    dot: "bg-[var(--lang-javascript)]",
    ring: "ring-[var(--lang-javascript)]",
  },
  java: {
    badge: "bg-[var(--lang-java)] text-[var(--lang-java-ink)]",
    bar: "*:data-[slot=progress-indicator]:bg-[var(--lang-java)]",
    dot: "bg-[var(--lang-java)]",
    ring: "ring-[var(--lang-java)]",
  },
  rust: {
    badge: "bg-[var(--lang-rust)] text-[var(--lang-rust-ink)]",
    bar: "*:data-[slot=progress-indicator]:bg-[var(--lang-rust)]",
    dot: "bg-[var(--lang-rust)]",
    ring: "ring-[var(--lang-rust)]",
  },
  go: {
    badge: "bg-[var(--lang-go)] text-[var(--lang-go-ink)]",
    bar: "*:data-[slot=progress-indicator]:bg-[var(--lang-go)]",
    dot: "bg-[var(--lang-go)]",
    ring: "ring-[var(--lang-go)]",
  },
};

const SIZES = {
  sm: "size-6 rounded-md text-[0.625rem]",
  md: "size-9 rounded-lg text-micro",
  lg: "size-14 rounded-xl text-heading",
} as const;

/** A language's two-letter mark on its own colour. Decorative: the name is always beside it. */
export function LanguageBadge({
  language,
  size = "md",
  className,
}: {
  language: DevLanguageKey;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid shrink-0 place-items-center font-mono font-semibold tracking-tight",
        SIZES[size],
        LANG_STYLE[language].badge,
        className,
      )}
    >
      {DEV_LANGUAGES[language].mark}
    </span>
  );
}
