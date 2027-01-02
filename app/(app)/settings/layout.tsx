import { SettingsNav } from "./_components/settings-nav";

/**
 * Shared frame for Settings pages (/settings and /settings/tierlist). The pill
 * navigation stays mounted across switches; General keeps its form within
 * `max-w-3xl`, while Tierlist uses the full `max-w-5xl` width for the S -> F
 * board.
 */
export default function SettingsLayout({ children }: LayoutProps<"/settings">) {
  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8 md:px-8 md:py-10">
      <SettingsNav />
      {children}
    </div>
  );
}
