"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/studio/cn";
import { STUDIO_NAV, type NavItem } from "@/lib/studio/nav";
import type { ShellBadges } from "@/lib/studio/shell";
import { setStudioBrowser } from "@/lib/analytics/consent";
import { signOutAction } from "@/app/studio/actions";
import { StudioIcon } from "../icons";
import { Avatar } from "../ui/primitives";
import { Toaster } from "../ui/toast";

interface ShellUser {
  name: string;
  email: string;
  avatarUrl: string | null;
  role: "owner" | "admin";
}

const COLLAPSE_KEY = "studio:sidebar-collapsed";
const COLLAPSE_EVENT = "studio:sidebar";

function subscribeCollapse(onChange: () => void) {
  window.addEventListener(COLLAPSE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(COLLAPSE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const readCollapsed = () => localStorage.getItem(COLLAPSE_KEY) === "1";

function isActive(pathname: string, item: NavItem) {
  if (item.prefix === false) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function Sidebar({
  badges,
  collapsed,
  onNavigate,
  onToggle,
  mobile = false,
}: {
  badges: ShellBadges;
  collapsed: boolean;
  onNavigate?: () => void;
  onToggle?: () => void;
  mobile?: boolean;
}) {
  const pathname = usePathname();
  return (
    <div className="studio-sidebar flex h-full flex-col bg-[#0f0f12] text-zinc-300">
      <div className={cn("flex h-14 shrink-0 items-center border-b border-white/[0.06] px-4", collapsed ? "justify-center px-0" : "justify-between")}>
        <Link href="/studio" onClick={onNavigate} className="flex items-center gap-2.5 text-sm font-semibold text-white">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#e40a2d] font-[family-name:var(--font-outfit)] text-sm font-bold">H</span>
          {!collapsed && <span className="truncate tracking-tight">HeyJohnry Studio</span>}
        </Link>
        {mobile && (
          <button type="button" onClick={onNavigate} aria-label="Close menu" className="cursor-pointer rounded-md p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white">
            <StudioIcon name="X" className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav aria-label="Studio" className="flex-1 overflow-y-auto px-2.5 py-3">
        {STUDIO_NAV.map((section) => (
          <div key={section.title} className="mb-4">
            {collapsed ? (
              <div className="mx-auto mb-2 h-px w-6 bg-white/10" />
            ) : (
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">{section.title}</p>
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const active = isActive(pathname, item);
                const count = item.badgeKey ? badges[item.badgeKey] : 0;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors",
                        collapsed && "justify-center px-0",
                        active ? "bg-white/[0.08] font-medium text-white" : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100"
                      )}
                    >
                      {active && <span aria-hidden className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#e40a2d]" />}
                      <StudioIcon name={item.icon} className={cn("h-4 w-4 shrink-0", active ? "text-white" : "text-zinc-500 group-hover:text-zinc-300")} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                      {count > 0 &&
                        (collapsed ? (
                          <span aria-label={`${count} pending`} className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#e40a2d]" />
                        ) : (
                          <span className="ml-auto rounded-full bg-[#e40a2d] px-1.5 text-[10px] font-semibold leading-4 text-white tabular-nums">
                            {count > 99 ? "99+" : count}
                          </span>
                        ))}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className={cn("shrink-0 border-t border-white/[0.06] p-2.5", collapsed && "flex justify-center")}>
        {onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn("flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-[13px] text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100", collapsed && "w-8 justify-center px-0")}
          >
            <StudioIcon name={collapsed ? "PanelLeftOpen" : "PanelLeftClose"} className="h-4 w-4" />
            {!collapsed && "Collapse"}
          </button>
        ) : (
          <Link href="/" target="_blank" className="flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100">
            <StudioIcon name="ExternalLink" className="h-4 w-4" />
            View website
          </Link>
        )}
      </div>
    </div>
  );
}

function UserMenu({ user }: { user: ShellUser }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex cursor-pointer items-center gap-2 rounded-lg p-1 pr-2 hover:bg-zinc-100"
      >
        <Avatar name={user.name} src={user.avatarUrl} size={28} />
        <span className="hidden text-left sm:block">
          <span className="block max-w-[140px] truncate text-[13px] font-medium leading-4 text-zinc-900">{user.name}</span>
          <span className="block text-[11px] capitalize leading-4 text-zinc-500">{user.role}</span>
        </span>
        <StudioIcon name="ChevronDown" className="hidden h-3.5 w-3.5 text-zinc-400 sm:block" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-1.5 w-56 overflow-hidden rounded-lg border border-zinc-200 bg-white py-1 shadow-lg">
          <div className="border-b border-zinc-100 px-3 py-2">
            <p className="truncate text-sm font-medium text-zinc-900">{user.name}</p>
            <p className="truncate text-xs text-zinc-500">{user.email}</p>
          </div>
          {[
            { href: "/studio/profile", label: "Profile", icon: "CircleUser" },
            { href: "/studio/settings", label: "Settings", icon: "Settings" },
            { href: "/", label: "View website", icon: "ExternalLink" },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              role="menuitem"
              onClick={() => setOpen(false)}
              target={item.href === "/" ? "_blank" : undefined}
              className="flex items-center gap-2 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50"
            >
              <StudioIcon name={item.icon} className="h-4 w-4 text-zinc-400" />
              {item.label}
            </Link>
          ))}
          <form action={signOutAction} className="border-t border-zinc-100">
            <button type="submit" role="menuitem" className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50">
              <StudioIcon name="LogOut" className="h-4 w-4 text-zinc-400" />
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/**
 * Studio frame: dark collapsible sidebar (drawer on mobile), light work area,
 * top bar with notifications and the account menu.
 */
export function StudioShell({
  user,
  badges,
  excludeFromAnalytics,
  children,
}: {
  user: ShellUser;
  badges: ShellBadges;
  excludeFromAnalytics: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribeCollapse, readCollapsed, () => false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    // Keep this browser out of the public-site analytics while it is used for Studio.
    setStudioBrowser(excludeFromAnalytics);
  }, [excludeFromAnalytics]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  const toggle = () => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? "0" : "1");
    window.dispatchEvent(new Event(COLLAPSE_EVENT));
  };

  const current = STUDIO_NAV.flatMap((s) => s.items.map((i) => ({ ...i, section: s.title }))).find((i) => isActive(pathname, i));

  return (
    <div className="flex h-screen min-h-0 flex-1 overflow-hidden">
      <a href="#studio-main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:shadow">
        Skip to content
      </a>

      <aside className={cn("hidden shrink-0 transition-[width] duration-200 lg:block", collapsed ? "w-[64px]" : "w-[248px]")}>
        <Sidebar badges={badges} collapsed={collapsed} onToggle={toggle} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-zinc-950/50" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[272px] max-w-[85vw] shadow-2xl">
            <Sidebar badges={badges} collapsed={false} mobile onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white/90 px-3 backdrop-blur sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="cursor-pointer rounded-md p-2 text-zinc-600 hover:bg-zinc-100 lg:hidden"
            >
              <StudioIcon name="Menu" className="h-5 w-5" />
            </button>
            {current && (
              <p className="truncate text-sm text-zinc-500">
                <span className="hidden sm:inline">{current.section} / </span>
                <span className="font-medium text-zinc-900">{current.label}</span>
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              href="/studio/business/leads"
              className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] text-zinc-600 hover:bg-zinc-100 md:flex"
            >
              <StudioIcon name="Inbox" className="h-4 w-4" />
              {badges.newLeads > 0 ? `${badges.newLeads} new lead${badges.newLeads === 1 ? "" : "s"}` : "Leads"}
            </Link>
            <Link
              href="/studio/notifications"
              aria-label={`Notifications${badges.unreadNotifications ? ` (${badges.unreadNotifications} unread)` : ""}`}
              className="relative rounded-lg p-2 text-zinc-600 hover:bg-zinc-100"
            >
              <StudioIcon name="Bell" className="h-[18px] w-[18px]" />
              {badges.unreadNotifications > 0 && (
                <span className="absolute right-1 top-1 min-w-4 rounded-full bg-[#e40a2d] px-1 text-center text-[10px] font-semibold leading-4 text-white tabular-nums">
                  {badges.unreadNotifications > 9 ? "9+" : badges.unreadNotifications}
                </span>
              )}
            </Link>
            <UserMenu user={user} />
          </div>
        </header>

        <main id="studio-main" className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
      <Toaster />
    </div>
  );
}
