"use client";

import { useState, useTransition } from "react";
import { buttonClass, Notice } from "@/components/studio/ui/primitives";
import { StudioIcon } from "@/components/studio/icons";
import { decideConnection } from "./actions";

const CAN = [
  "Read your blog posts, categories and tags, and list your service and tool pages",
  "Create new blog posts as drafts, or schedule them at least an hour ahead",
  "Edit the posts it created, until you save them in Studio or they go live",
  "Upload cover images",
];

const CANNOT = ["Publish straight away, unpublish or delete anything", "Change posts you wrote or edited in Studio", "See anything else in Studio"];

export function ConsentForm({
  params,
  clientName,
  destination,
  adminEmail,
}: {
  params: Record<string, string>;
  clientName: string;
  destination: string;
  adminEmail: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<"allow" | "deny" | null>(null);

  const decide = (approve: boolean) => {
    setError(null);
    setChosen(approve ? "allow" : "deny");
    startTransition(async () => {
      const result = await decideConnection(params, approve);
      if (result.ok) {
        // A plain navigation, not a form redirect: Studio's form-action policy only allows this site.
        window.location.assign(result.redirectTo);
      } else {
        setError(result.error);
        setChosen(null);
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-studio-display text-[28px] font-semibold leading-tight tracking-[-0.02em] text-zinc-900">Connect an app</h1>
        <p className="text-[15px] text-zinc-600">
          <strong className="font-semibold text-zinc-900">{clientName}</strong> wants to work on your blog as{" "}
          <span className="font-medium text-zinc-900">{adminEmail}</span>.
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--studio-stroke)] bg-white p-4 text-sm">
        <p className="flex items-center gap-2 text-[13px] text-zinc-600">
          <StudioIcon name="Globe" className="h-4 w-4 shrink-0 text-zinc-500" />
          After you choose, you go back to <span className="font-medium text-zinc-900">{destination}</span>
        </p>
        <h2 className="mt-4 text-[13px] font-semibold uppercase tracking-wide text-zinc-500">It will be able to</h2>
        <ul className="mt-2 space-y-1.5">
          {CAN.map((item) => (
            <li key={item} className="flex gap-2 text-zinc-800">
              <StudioIcon name="Check" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              {item}
            </li>
          ))}
        </ul>
        <h2 className="mt-4 text-[13px] font-semibold uppercase tracking-wide text-zinc-500">It can&apos;t</h2>
        <ul className="mt-2 space-y-1.5">
          {CANNOT.map((item) => (
            <li key={item} className="flex gap-2 text-zinc-800">
              <StudioIcon name="XCircle" className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
              {item}
            </li>
          ))}
        </ul>
      </div>

      {error && <Notice tone="critical">{error}</Notice>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <button type="button" onClick={() => decide(false)} disabled={pending} className={buttonClass("secondary", "lg", "h-12 flex-1")}>
          {pending && chosen === "deny" ? "Cancelling…" : "Cancel"}
        </button>
        <button type="button" onClick={() => decide(true)} disabled={pending} className={buttonClass("primary", "lg", "h-12 flex-1")}>
          {pending && chosen === "allow" ? "Connecting…" : "Allow"}
        </button>
      </div>

      <p className="text-[13px] text-zinc-600">
        You can disconnect it at any time in Studio under Settings, Connected apps.
      </p>
    </div>
  );
}
