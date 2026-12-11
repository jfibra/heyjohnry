"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/studio/ui/primitives";
import { StudioIcon } from "@/components/studio/icons";
import { useFormFeedback } from "@/components/studio/ui/forms";

/** Submit button for plain server-action forms, with an optional confirmation prompt. */
export function ConfirmSubmit({
  confirm,
  variant = "secondary",
  size = "md",
  className,
  children,
  disabled,
  ...props
}: Omit<ComponentProps<"button">, "type" | "onClick"> & { confirm?: string; variant?: ButtonVariant; size?: ButtonSize }) {
  const status = useFormStatus();
  const feedback = useFormFeedback();
  const pending = status.pending || feedback.pending;
  return (
    <button
      {...props}
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending}
      className={buttonClass(variant, size, className)}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending && <StudioIcon name="Loader2" className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}
