import { cookies } from "next/headers";

import { AppShell } from "@/components/app-shell";
import { AuthedProviders } from "@/app/_components/authed-providers";
import { requireUser } from "@/lib/auth";
import { bodyEnabled } from "@/lib/body-data";
import { heartEnabled } from "@/lib/heart-data";
import { mindEnabled } from "@/lib/mind-data";
import { skillsEnabled } from "@/lib/skills-data";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The sidebar provider writes `sidebar_state` ("true"/"false") on every
  // toggle; reading it here means a collapsed rail stays collapsed across
  // reloads, before any JS runs.
  const [user, cookieStore] = await Promise.all([requireUser(), cookies()]);
  const sidebarOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <AuthedProviders user={user}>
      <AppShell
        defaultOpen={sidebarOpen}
        mindEnabled={Object.values(mindEnabled(user)).some(Boolean)}
        heartEnabled={Object.values(heartEnabled(user)).some(Boolean)}
        bodyEnabled={Object.values(bodyEnabled(user)).some(Boolean)}
        skillsEnabled={Object.values(skillsEnabled(user)).some(Boolean)}
      >
        {children}
      </AppShell>
    </AuthedProviders>
  );
}
