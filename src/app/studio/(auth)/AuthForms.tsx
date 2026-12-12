"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { IDLE } from "@/lib/studio/form-state";
import { FormMessage, SubmitButton } from "@/components/studio/ui/forms";
import { Field, Input, Label } from "@/components/studio/ui/fields";
import { StudioIcon } from "@/components/studio/icons";
import { requestPasswordResetAction, resetPasswordAction, signInAction } from "./actions";

function PasswordInput({ id, name, autoComplete, minLength }: { id: string; name: string; autoComplete: string; minLength?: number }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input id={id} name={name} type={visible ? "text" : "password"} autoComplete={autoComplete} required minLength={minLength} className="h-11 pr-11" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-800"
      >
        <StudioIcon name={visible ? "EyeOff" : "Eye"} className="h-4 w-4" />
      </button>
    </div>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(signInAction, IDLE);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" placeholder="you@heyjohnry.com" required autoFocus className="h-11" />
      </Field>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="password">Password</Label>
          <Link href="/studio/forgot-password" className="text-[13px] font-medium text-studio-ink hover:underline">
            Forgot password?
          </Link>
        </div>
        <PasswordInput id="password" name="password" autoComplete="current-password" />
      </div>
      <SubmitButton className="!mt-7 h-12 w-full text-[15px]" size="lg" pendingLabel="Signing in…">
        Sign in
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordResetAction, IDLE);
  if (state.ok) {
    return (
      <div className="space-y-4">
        <FormMessage state={state} showSuccess />
        <Link href="/studio/login" className="inline-flex items-center gap-1.5 text-sm font-medium text-studio-ink hover:underline">
          <StudioIcon name="ArrowLeft" className="h-4 w-4" />
          Back to sign in
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-5">
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@heyjohnry.com" required autoFocus className="h-11" />
      </Field>
      <SubmitButton className="h-12 w-full text-[15px]" size="lg" pendingLabel="Sending…">
        Send reset link
      </SubmitButton>
      <FormMessage state={state} />
      <Link href="/studio/login" className="inline-flex items-center gap-1.5 text-sm font-medium text-studio-ink hover:underline">
        <StudioIcon name="ArrowLeft" className="h-4 w-4" />
        Back to sign in
      </Link>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action] = useActionState(resetPasswordAction, IDLE);
  return (
    <form action={action} className="space-y-5">
      <Field label="New password" htmlFor="password" hint="At least 12 characters, with letters and a number.">
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={12} />
      </Field>
      <Field label="Confirm new password" htmlFor="confirm">
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" minLength={12} />
      </Field>
      <SubmitButton className="h-12 w-full text-[15px]" size="lg" pendingLabel="Saving…">
        Set new password
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
