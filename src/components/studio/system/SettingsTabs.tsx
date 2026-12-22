import { LinkTabs } from "@/components/studio/ui/filters";

/** Sub-navigation for Settings. The Administrators tab is shown to owners only. */
export function SettingsTabs({ isOwner }: { isOwner: boolean }) {
  const tabs = [
    { label: "General", href: "/studio/settings" },
    { label: "Analytics", href: "/studio/settings/analytics" },
    { label: "Notifications", href: "/studio/settings/notifications" },
    { label: "Monitoring", href: "/studio/settings/monitoring" },
    ...(isOwner ? [{ label: "Administrators", href: "/studio/settings/administrators" }] : []),
    { label: "Security", href: "/studio/settings/security" },
    { label: "Connected apps", href: "/studio/settings/connected-apps" },
  ];
  return <LinkTabs tabs={tabs} />;
}
