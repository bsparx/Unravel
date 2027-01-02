"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Layers, SlidersHorizontal } from "lucide-react";

import { cn } from "@/lib/utils";

const SECTIONS = [
  { href: "/settings", label: "General", icon: SlidersHorizontal },
  { href: "/settings/tierlist", label: "Tierlist", icon: Layers },
] as const;

/**
 * Settings sub-navigation, matching BudgetNav's pill row pattern. Lives in
 * `app/(app)/settings/layout.tsx` so switching between General and Tierlist
 * keeps the navigation steady while the page beneath updates.
 */
export function SettingsNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Settings"
      className="-mx-5 mb-6 overflow-x-auto px-5 [contain:inline-size] [scrollbar-width:none] md:mx-0 md:px-0"
    >
      <ul className="border-border/80 bg-card/70 inline-flex w-max gap-1 rounded-full border p-1 backdrop-blur-md">
        {SECTIONS.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/settings"
              ? pathname === "/settings"
              : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "focus-visible:ring-ring inline-flex min-h-9 items-center gap-2 rounded-full px-4 text-label whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none",
                  active
                    ? "bg-primary text-primary-foreground font-medium shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/60",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
