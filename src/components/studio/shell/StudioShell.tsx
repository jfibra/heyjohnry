"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/studio/cn";
import { STUDIO_NAV, type NavItem } from "@/lib/studio/nav";
import type { ShellBadges } from "@/lib/studio/shell";
import { setStudioBrowser } from "@/lib/analytics/consent";
import { signOutAction } from "@/app/studio/actions";
import { StudioIcon } from "../icons";
import { LinkPending } from "../ui/link-pending";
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

const FLAT_NAV = STUDIO_NAV.flatMap((section) => section.items.map((item) => ({ ...item, section: section.title })));

function matches(query: string, ...values: string[]) {
  const q = query.trim().toLowerCase();
  return !q || values.some((v) => v.toLowerCase().includes(q));
}

const iconButton =
  "relative flex h-[38px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-zinc-200/80 bg-white/80 text-zinc-600 " +
  "shadow-[0_1px_2px_rgba(16,22,40,0.04)] transition-colors hover:border-zinc-300 hover:text-zinc-900";

/* -------------------------------------------------------------------------- */
/* Sidebar                                                                    */
/* -------------------------------------------------------------------------- */
function Sidebar({
  user,
  badges,
  collapsed,
  onNavigate,
  mobile = false,
}: {
  user: ShellUser;
  badges: ShellBadges;
  collapsed: boolean;
  onNavigate?: () => void;
  mobile?: boolean;
}) {
  const pathname = usePathname();
  const [filter, setFilter] = useState("");
  const sections = STUDIO_NAV.map((section) => ({
    ...section,
    items: section.items.filter((item) => matches(filter, item.label, section.title)),
  })).filter((section) => section.items.length > 0);

  return (
    <div className="flex h-full flex-col border-r border-[var(--studio-stroke)] bg-white/75 backdrop-blur-xl">
      <div className={cn("flex h-[60px] shrink-0 items-center gap-2 px-5", collapsed && "justify-center px-0")}>
        <Link href="/studio" onClick={onNavigate} className="flex min-w-0 items-center gap-2.5" aria-label="HeyJohnry Studio dashboard">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2fb592] to-studio font-studio-display text-[15px] font-bold text-white shadow-[var(--studio-shadow-accent)]">
            H
          </span>
          {!collapsed && (
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-studio-display text-[15px] font-semibold tracking-[-0.01em] text-zinc-900">HeyJohnry</span>
              <span className="block text-[11px] font-medium text-zinc-500">Studio</span>
            </span>
          )}
        </Link>
        {mobile && (
          <button type="button" onClick={onNavigate} aria-label="Close menu" className={cn(iconButton, "ml-auto h-9 w-9")}>
            <StudioIcon name="X" className="h-4 w-4" />
          </button>
        )}
      </div>

      {!collapsed && (
        <div className="px-4 pb-2 pt-1">
          <label className="relative block">
            <span className="sr-only">Filter menu</span>
            <StudioIcon name="Search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter menu…"
              className="h-9 w-full rounded-xl border border-zinc-200/80 bg-zinc-50/80 pl-9 pr-3 text-[13px] text-zinc-900 placeholder:text-zinc-500 transition-[border-color,box-shadow,background-color] focus:border-studio focus:bg-white focus:outline-none focus:ring-4 focus:ring-studio/15"
            />
          </label>
        </div>
      )}

      <nav aria-label="Studio" className={cn("flex-1 overflow-y-auto pb-4 pt-2", collapsed ? "px-3" : "px-4")}>
        {sections.length === 0 && <p className="px-3 py-6 text-center text-xs text-zinc-500">No menu items match “{filter}”.</p>}
        {sections.map((section) => (
          <div key={section.title} className="mb-5 last:mb-0">
            {collapsed ? (
              <div className="mx-auto mb-2 h-px w-6 bg-zinc-200" />
            ) : (
              <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-zinc-500">{section.title}</p>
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
                      aria-label={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex h-9 items-center gap-3 rounded-xl px-3 text-[13.5px] transition-colors",
                        collapsed && "justify-center px-0",
                        active ? "bg-studio-wash font-semibold text-studio-ink" : "text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900"
                      )}
                    >
                      {active && <span aria-hidden className="absolute -left-1 bottom-2 top-2 w-[3px] rounded-full bg-studio" />}
                      <span className="relative flex shrink-0">
                        <StudioIcon name={item.icon} className={cn("h-[18px] w-[18px]", active ? "text-studio" : "text-zinc-500 group-hover:text-zinc-700")} />
                        <LinkPending className="absolute -right-1 -top-1 ring-2 ring-white" />
                      </span>
                      {!collapsed && <span className="truncate">{item.label}</span>}
                      {count > 0 &&
                        (collapsed ? (
                          <span aria-label={`${count} pending`} className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-studio ring-2 ring-white" />
                        ) : (
                          <span className="ml-auto rounded-full bg-studio px-1.5 font-studio-mono text-[10px] font-semibold leading-[18px] text-white tabular-nums">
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

      <div className={cn("shrink-0 border-t border-[var(--studio-stroke)] p-3", collapsed && "flex justify-center")}>
        {collapsed ? (
          <Link href="/studio/profile" title={`${user.name} (${user.email})`} aria-label="Profile" className="rounded-full">
            <Avatar name={user.name} src={user.avatarUrl} size={34} />
          </Link>
        ) : (
          <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--studio-stroke)] bg-white/90 p-2.5 shadow-[0_1px_2px_rgba(16,22,40,0.04)]">
            <Link href="/studio/profile" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl">
              <Avatar name={user.name} src={user.avatarUrl} size={34} />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[13px] font-semibold text-zinc-900">{user.name}</span>
                <span className="block truncate text-[11px] text-zinc-500">{user.email}</span>
              </span>
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                aria-label="Sign out"
                title="Sign out"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
              >
                <StudioIcon name="LogOut" className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Jump to page (⌘K)                                                          */
/* -------------------------------------------------------------------------- */
function JumpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const results = useMemo(() => FLAT_NAV.filter((item) => matches(query, item.label, item.section)), [query]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <dialog
      ref={ref}
      onClose={() => {
        setQuery("");
        setIndex(0);
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label="Jump to a page"
      className="m-auto mt-[12vh] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-3xl border border-zinc-200/70 bg-white p-0 text-zinc-900 shadow-[0_40px_90px_-30px_rgba(16,22,40,0.45),0_4px_16px_rgba(16,22,40,0.08)] backdrop:bg-zinc-900/30 backdrop:backdrop-blur-sm"
    >
      {open && (
        <div>
          <div className="flex items-center gap-3 border-b border-zinc-100 px-4">
            <StudioIcon name="Search" className="h-[18px] w-[18px] shrink-0 text-zinc-400" />
            <input
              autoFocus
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={results[index] ? `${listId}-${index}` : undefined}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setIndex(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setIndex((i) => Math.min(results.length - 1, i + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setIndex((i) => Math.max(0, i - 1));
                } else if (e.key === "Enter" && results[index]) {
                  e.preventDefault();
                  go(results[index].href);
                }
              }}
              placeholder="Search or jump to…"
              className="h-14 min-w-0 flex-1 bg-transparent text-[15px] text-zinc-900 outline-none placeholder:text-zinc-500"
            />
            <kbd className="rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-studio-mono text-[10px] text-zinc-500">Esc</kbd>
          </div>
          <ul id={listId} role="listbox" aria-label="Pages" className="max-h-[50vh] overflow-y-auto p-2">
            {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-zinc-500">No pages match “{query}”.</li>}
            {results.map((item, i) => (
              <li
                key={item.href}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === index}
                onMouseEnter={() => setIndex(i)}
                onClick={() => go(item.href)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm",
                  i === index ? "bg-studio-wash text-studio-ink" : "text-zinc-700"
                )}
              >
                <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", i === index ? "bg-white text-studio" : "bg-zinc-100 text-zinc-500")}>
                  <StudioIcon name={item.icon} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
                <span className="shrink-0 text-xs text-zinc-500">{item.section}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* Account menu                                                               */
/* -------------------------------------------------------------------------- */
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
        aria-label="Account menu"
        className="flex cursor-pointer items-center gap-2 rounded-xl p-1 transition-colors hover:bg-white sm:pr-2"
      >
        <Avatar name={user.name} src={user.avatarUrl} size={32} />
        <span className="hidden text-left md:block">
          <span className="block max-w-[140px] truncate text-[13px] font-semibold leading-4 text-zinc-900">{user.name}</span>
          <span className="block text-[11px] capitalize leading-4 text-zinc-500">{user.role}</span>
        </span>
        <StudioIcon name="ChevronDown" className="hidden h-3.5 w-3.5 text-zinc-400 md:block" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-1.5 shadow-[0_24px_56px_-24px_rgba(16,22,40,0.4),0_2px_8px_rgba(16,22,40,0.06)]">
          <div className="mb-1 flex items-center gap-2.5 rounded-xl bg-zinc-50 px-3 py-2.5">
            <Avatar name={user.name} src={user.avatarUrl} size={32} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-zinc-900">{user.name}</p>
              <p className="truncate text-xs text-zinc-500">{user.email}</p>
            </div>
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
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
            >
              <StudioIcon name={item.icon} className="h-4 w-4 text-zinc-500" />
              {item.label}
            </Link>
          ))}
          <form action={signOutAction} className="mt-1 border-t border-zinc-100 pt-1">
            <button
              type="submit"
              role="menuitem"
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-zinc-700 transition-colors hover:bg-red-50 hover:text-red-700"
            >
              <StudioIcon name="LogOut" className="h-4 w-4" />
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Shell                                                                      */
/* -------------------------------------------------------------------------- */
/**
 * Studio frame: light glass sidebar (collapsible on desktop, a drawer on
 * mobile), a translucent top bar with ⌘K page jump, notifications and the
 * account menu, and the work area on a soft canvas.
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
  const collapsed = useSyncExternalStore(subscribeCollapse, readCollapsed, () => false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);

  useEffect(() => {
    // Keep this browser out of the public-site analytics while it is used for Studio.
    setStudioBrowser(excludeFromAnalytics);
  }, [excludeFromAnalytics]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setJumpOpen((v) => !v);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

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

  return (
    <div className="studio-canvas flex h-dvh min-h-0 overflow-hidden">
      <a href="#studio-main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:shadow">
        Skip to content
      </a>

      <aside className={cn("hidden shrink-0 transition-[width] duration-200 lg:block", collapsed ? "w-[76px]" : "w-[264px]")}>
        <Sidebar user={user} badges={badges} collapsed={collapsed} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-zinc-900/30 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[284px] max-w-[85vw] bg-white shadow-2xl">
            <Sidebar user={user} badges={badges} collapsed={false} mobile onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[60px] shrink-0 items-center justify-between gap-3 border-b border-[var(--studio-stroke)] bg-white/60 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Open menu" className={cn(iconButton, "lg:hidden")}>
              <StudioIcon name="Menu" className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={toggle}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-pressed={collapsed}
              className={cn(iconButton, "hidden lg:flex")}
            >
              <StudioIcon name={collapsed ? "PanelLeftOpen" : "PanelLeftClose"} className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setJumpOpen(true)}
              aria-haspopup="dialog"
              className="hidden h-[38px] w-full max-w-[380px] cursor-pointer items-center gap-2.5 rounded-xl border border-zinc-200/80 bg-white/80 px-3 text-left text-[13px] text-zinc-500 shadow-[0_1px_2px_rgba(16,22,40,0.04)] transition-colors hover:border-zinc-300 hover:text-zinc-700 sm:flex"
            >
              <StudioIcon name="Search" className="h-4 w-4 shrink-0 text-zinc-400" />
              <span className="flex-1 truncate">Search or jump to…</span>
              <kbd className="rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-studio-mono text-[10px] text-zinc-500">⌘K</kbd>
            </button>
            <button type="button" onClick={() => setJumpOpen(true)} aria-label="Search or jump to a page" className={cn(iconButton, "sm:hidden")}>
              <StudioIcon name="Search" className="h-[18px] w-[18px]" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/studio/business/leads"
              className={cn(
                "hidden h-[38px] items-center gap-2 rounded-xl px-3 text-[13px] font-medium transition-colors md:flex",
                badges.newLeads > 0 ? "bg-studio-wash text-studio-ink hover:bg-studio-soft/60" : "text-zinc-600 hover:bg-white hover:text-zinc-900"
              )}
            >
              <StudioIcon name="Inbox" className="h-4 w-4" />
              {badges.newLeads > 0 ? `${badges.newLeads} new lead${badges.newLeads === 1 ? "" : "s"}` : "Leads"}
            </Link>
            <Link href="/" target="_blank" aria-label="View website (opens in a new tab)" title="View website" className={cn(iconButton, "hidden sm:flex")}>
              <StudioIcon name="ExternalLink" className="h-[18px] w-[18px]" />
            </Link>
            <Link
              href="/studio/notifications"
              aria-label={`Notifications${badges.unreadNotifications ? ` (${badges.unreadNotifications} unread)` : ""}`}
              className={iconButton}
            >
              <StudioIcon name="Bell" className="h-[18px] w-[18px]" />
              {badges.unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-studio px-1 text-center font-studio-mono text-[10px] font-semibold leading-[18px] text-white tabular-nums ring-2 ring-white">
                  {badges.unreadNotifications > 9 ? "9+" : badges.unreadNotifications}
                </span>
              )}
            </Link>
            <span aria-hidden className="mx-1 hidden h-6 w-px bg-zinc-200 sm:block" />
            <UserMenu user={user} />
          </div>
        </header>

        <main id="studio-main" className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
      <JumpDialog open={jumpOpen} onClose={() => setJumpOpen(false)} />
      <Toaster />
    </div>
  );
}
