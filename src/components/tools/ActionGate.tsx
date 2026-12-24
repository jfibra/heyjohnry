"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { ResultGate, type GateUnlockPayload } from "./ResultGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";
import { GATE_DEFAULTS } from "@/lib/gate/config";

/** Encodes a Blob or Uint8Array to base64 if it fits under the 2 MB email attachment cap. */
export async function blobToEmailBase64(blob: Blob): Promise<string | null> {
  if (blob.size === 0 || blob.size > GATE_DEFAULTS.maxAttachmentBytes) return null;
  const buf = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < buf.length; i += chunk) {
    binary += String.fromCharCode(...buf.subarray(i, i + chunk));
  }
  return btoa(binary);
}

interface PendingAction {
  run: () => void | Promise<void>;
  getPayload: () => GateUnlockPayload | Promise<GateUnlockPayload>;
  lockedHeadings?: string[];
}

/**
 * Action-level email gate for Group B generator tools.
 * - Live preview stays 100% free and visible.
 * - No popup on page load.
 * - Clicking Download / Copy / Export checks the 30-day cookie; if not unlocked,
 *   opens a clean modal with the shared <ResultGate> and runs the action immediately on unlock.
 * - If already unlocked (cookie or current session), runs the action immediately and logs/emails in the background.
 */
export function useActionGate(gate?: ToolGateClientConfig) {
  const isRequired = Boolean(gate && gate.mode === "required");
  const [unlocked, setUnlocked] = useState(!isRequired);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const checkedRef = useRef(false);

  useEffect(() => {
    if (!isRequired || checkedRef.current) return;
    checkedRef.current = true;
    let active = true;
    fetch("/api/tools/gate-status", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((d: { unlocked?: boolean }) => {
        if (active && d.unlocked) setUnlocked(true);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [isRequired]);

  const sendViaCookie = useCallback(
    async (getPayload: () => GateUnlockPayload | Promise<GateUnlockPayload>) => {
      if (!gate) return;
      try {
        const payload = await getPayload();
        await fetch("/api/tools/unlock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ tool: gate.slug, useCookie: true, ...payload }),
        });
      } catch {
        // Non-blocking background email/log for already-unlocked cookie users
      }
    },
    [gate]
  );

  const runGated = useCallback(
    async (
      run: () => void | Promise<void>,
      getPayload: () => GateUnlockPayload | Promise<GateUnlockPayload>,
      lockedHeadings?: string[]
    ) => {
      if (!isRequired) {
        await run();
        return;
      }
      if (unlocked) {
        await run();
        void sendViaCookie(getPayload);
        return;
      }
      setPending({ run, getPayload, lockedHeadings });
    },
    [isRequired, unlocked, sendViaCookie]
  );

  const modal =
    pending && gate ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={gate.heading}
        data-testid={`action-gate-modal-${gate.slug}`}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) setPending(null);
        }}
      >
        <div className="relative w-full max-w-xl my-auto">
          <button
            type="button"
            onClick={() => setPending(null)}
            aria-label="Close unlock dialog"
            className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-[#b4b8bb] hover:bg-white/20 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
          <ResultGate
            tool={gate.slug}
            mode="required"
            heading={gate.heading}
            buttonText={gate.buttonText}
            lockedSectionHeadings={pending.lockedHeadings}
            getPayload={pending.getPayload}
            className="pt-12 sm:pt-8"
            onUnlocked={() => {
              const fn = pending.run;
              setPending(null);
              setUnlocked(true);
              void fn();
            }}
          />
        </div>
      </div>
    ) : null;

  return { unlocked, isRequired, runGated, sendViaCookie, modal };
}
