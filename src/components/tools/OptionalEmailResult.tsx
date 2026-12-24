"use client";

import React from "react";
import { ResultGate, type GateUnlockPayload } from "./ResultGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";

interface OptionalEmailResultProps {
  gate?: ToolGateClientConfig;
  getPayload: () => GateUnlockPayload | Promise<GateUnlockPayload>;
  className?: string;
}

/**
 * Compact "Email me this result" box shown underneath Group C text utilities.
 * Results stay 100% free; emailing is strictly optional and refuses secrets/keys/JWTs.
 */
export function OptionalEmailResult({ gate, getPayload, className = "mt-8" }: OptionalEmailResultProps) {
  if (!gate || gate.mode === "off") return null;
  return (
    <div className={className}>
      <ResultGate
        tool={gate.slug}
        mode={gate.mode === "required" ? "required" : "optional"}
        heading={gate.mode === "optional" ? "Email me this result" : gate.heading}
        buttonText={gate.buttonText}
        getPayload={getPayload}
      />
    </div>
  );
}
