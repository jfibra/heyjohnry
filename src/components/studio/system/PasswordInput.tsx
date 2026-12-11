"use client";

import { useState, type ComponentProps } from "react";
import { Input } from "@/components/studio/ui/fields";
import { StudioIcon } from "@/components/studio/icons";

/** Password field with a show/hide toggle. */
export function PasswordInput(props: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className="pr-10" spellCheck={false} autoCapitalize="off" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-9 cursor-pointer items-center justify-center text-zinc-400 hover:text-zinc-700"
      >
        <StudioIcon name={visible ? "EyeOff" : "Eye"} className="h-4 w-4" />
      </button>
    </div>
  );
}
