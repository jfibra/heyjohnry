"use client";

import { useEffect } from "react";
import { StudioIcon } from "@/components/studio/icons";
import { buttonClass } from "@/components/studio/ui/primitives";

/**
 * Studio error boundary. Server errors are already recorded in Error Logs by
 * instrumentation (onRequestError); the digest links the two.
 */
export default function StudioError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-3 py-20 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
        <StudioIcon name="AlertTriangle" className="h-5 w-5" />
      </span>
      <h1 className="text-lg font-semibold text-zinc-900">This screen could not be loaded</h1>
      <p className="text-sm text-zinc-500">
        The error has been logged{error.digest ? ` (reference ${error.digest})` : ""}. If the database migrations have not been applied
        yet, apply them first — see docs/studio/README.md.
      </p>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={reset} className={buttonClass("primary")}>
          Try again
        </button>
        <a href="/studio" className={buttonClass("secondary")}>
          Dashboard
        </a>
      </div>
    </div>
  );
}
