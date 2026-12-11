import { requireAdmin } from "@/lib/studio/auth";
import { getShellBadges } from "@/lib/studio/shell";
import { readSetting } from "@/lib/settings/server";
import { StudioShell } from "@/components/studio/shell/StudioShell";

/** Every page below is admin-only; this check runs server-side on each request. */
export default async function StudioAppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  const [badges, analytics] = await Promise.all([getShellBadges(session), readSetting("analytics", session.supabase)]);
  const { profile } = session;

  return (
    <StudioShell
      user={{
        name: profile.full_name || session.email.split("@")[0] || "Administrator",
        email: session.email,
        avatarUrl: profile.avatar_url,
        role: profile.role,
      }}
      badges={badges}
      excludeFromAnalytics={analytics.exclude_studio_browsers}
    >
      {children}
    </StudioShell>
  );
}
