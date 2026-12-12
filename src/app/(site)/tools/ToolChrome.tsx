import React from "react";
import Link from "next/link";
import { requireSeo, splitH1 } from "@/data/seoKeywords";

/**
 * Server-rendered parts of a tool page that come from the keyword map
 * (src/data/seoKeywords.ts): the visible breadcrumb and the H1 with its lead
 * paragraph. Each tool's page.tsx passes them to the interactive client
 * component, so the copy ships as HTML instead of client JavaScript.
 */
export interface ToolChromeProps {
  breadcrumb: React.ReactNode;
  heading: React.ReactNode;
}

/** Trail for a tool route: Home / Tools / [parent tool /] page. */
export function toolTrail(route: string): { label: string; href: string }[] {
  const trail = [
    { label: "Home", href: "/" },
    { label: requireSeo("/tools").label, href: "/tools" },
  ];
  const parts = route.split("/").filter(Boolean);
  for (let i = 2; i <= parts.length; i++) {
    const href = `/${parts.slice(0, i).join("/")}`;
    trail.push({ label: requireSeo(href).label, href });
  }
  return trail;
}

export function ToolBreadcrumb({ route }: { route: string }) {
  const trail = toolTrail(route);
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="flex flex-wrap items-center gap-2 text-xs text-[#878c8f] font-mono">
        {trail.map((crumb, i) => {
          const last = i === trail.length - 1;
          return (
            <li key={crumb.href} className="flex items-center gap-2">
              {i > 0 && <span aria-hidden="true">/</span>}
              {last ? (
                <span aria-current="page" className="text-slate-200">
                  {crumb.label}
                </span>
              ) : (
                <Link href={crumb.href} className="hover:text-[#e40a2d] transition-colors">
                  {crumb.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function ToolHeading({ route }: { route: string }) {
  const entry = requireSeo(route);
  const [before, accent, after] = splitH1(entry);
  return (
    <>
      <h1 className="font-heavy text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-3 leading-tight">
        {before}
        {accent && <span className="text-gradient-neon">{accent}</span>}
        {after}
      </h1>
      <p className="text-base text-[#b4b8bb] leading-relaxed">{entry.intro}</p>
    </>
  );
}

/** The two pieces every tool page passes to its client component. */
export function toolChrome(route: string): ToolChromeProps {
  return {
    breadcrumb: <ToolBreadcrumb route={route} />,
    heading: <ToolHeading route={route} />,
  };
}
