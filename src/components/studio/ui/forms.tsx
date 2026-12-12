"use client";

import {
  createContext,
  useActionState,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/studio/cn";
import { IDLE, type ActionResult, type FormState } from "@/lib/studio/form-state";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./primitives";
import { StudioIcon } from "../icons";
import { toast } from "./toast";

/* -------------------------------------------------------------------------- */
/* ActionForm: server action + inline / toast feedback                        */
/* -------------------------------------------------------------------------- */
type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

const FormStateContext = createContext<{ state: FormState; pending: boolean }>({ state: IDLE, pending: false });

/*
 * Submission goes through onSubmit + a transition instead of <form action>.
 * React 19 resets uncontrolled fields whenever a form action finishes, even
 * when the server rejected the input, which wiped what the admin had typed.
 * Here the form is reset only after a successful save (resetOnSuccess,
 * default true = the same result React gave on success). Edit forms reset to
 * their refreshed defaultValues, i.e. the values just saved.
 */

export function useFormFeedback() {
  return useContext(FormStateContext);
}

export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = true,
  toastOnSuccess = true,
  showInlineSuccess = false,
  onSuccess,
  refreshOnSuccess = false,
  ...props
}: Omit<ComponentProps<"form">, "action" | "onSubmit"> & {
  action: FormAction;
  children: ReactNode;
  resetOnSuccess?: boolean;
  toastOnSuccess?: boolean;
  showInlineSuccess?: boolean;
  refreshOnSuccess?: boolean;
  onSuccess?: (state: FormState) => void;
}) {
  const [state, formAction, pending] = useActionState(action, IDLE);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const handled = useRef<FormState | null>(null);
  const [, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    // Keep the clicked button's name/value (e.g. intent=publish) like a native submit.
    const formData = new FormData(event.currentTarget, submitter instanceof HTMLElement ? submitter : null);
    startTransition(() => formAction(formData));
  };

  useEffect(() => {
    if (state === handled.current || state.ok === null) return;
    handled.current = state;
    if (state.ok) {
      if (toastOnSuccess) toast.success(state.message || "Saved");
      if (resetOnSuccess) formRef.current?.reset();
      onSuccess?.(state);
      if (refreshOnSuccess) router.refresh();
    } else if (state.ok === false) {
      toast.error(state.error);
    }
  }, [state, toastOnSuccess, resetOnSuccess, onSuccess, refreshOnSuccess, router]);

  return (
    <FormStateContext.Provider value={{ state, pending }}>
      <form ref={formRef} onSubmit={onSubmit} className={className} {...props}>
        {children}
        <FormMessage state={state} showSuccess={showInlineSuccess} />
      </form>
    </FormStateContext.Provider>
  );
}

export function FormMessage({ state, showSuccess = false }: { state: FormState; showSuccess?: boolean }) {
  if (state.ok === false) {
    return (
      <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-red-100 bg-red-50/80 px-3 py-2 text-[13px] text-red-800">
        <StudioIcon name="XCircle" className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{state.error}</span>
      </p>
    );
  }
  if (state.ok && showSuccess && state.message) {
    return (
      <p role="status" className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/80 px-3 py-2 text-[13px] text-emerald-800">
        <StudioIcon name="CheckCircle2" className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{state.message}</span>
      </p>
    );
  }
  return null;
}

/** Shows the server-side validation error for one field of the parent ActionForm. */
export function FieldError({ name }: { name: string }) {
  const { state } = useFormFeedback();
  const message = state.ok === false ? state.fieldErrors?.[name]?.[0] : undefined;
  if (!message) return null;
  return <p className="text-xs text-red-600">{message}</p>;
}

export function SubmitButton({
  children,
  pendingLabel,
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { pendingLabel?: string; variant?: ButtonVariant; size?: ButtonSize }) {
  // ActionForm submits via a transition (context); plain <form action> forms report through useFormStatus.
  const status = useFormStatus();
  const feedback = useFormFeedback();
  const pending = status.pending || feedback.pending;
  return (
    <button type="submit" disabled={pending || props.disabled} aria-busy={pending} className={buttonClass(variant, size, className)} {...props}>
      {pending && <StudioIcon name="Loader2" className="h-4 w-4 animate-spin" />}
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* ActionButton: one-click server action with optional confirmation          */
/* -------------------------------------------------------------------------- */
export function ActionButton({
  action,
  confirm,
  children,
  variant = "secondary",
  size = "md",
  className,
  successMessage,
  onDone,
  title,
  disabled,
}: {
  action: () => Promise<ActionResult<unknown>>;
  confirm?: string;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  successMessage?: string;
  onDone?: (result: ActionResult<unknown>) => void;
  title?: string;
  disabled?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={pending || disabled}
      aria-busy={pending}
      className={buttonClass(variant, size, className)}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        startTransition(async () => {
          const result = await action();
          if (result.ok) {
            const message = result.message ?? successMessage;
            if (message) toast.success(message);
          } else {
            toast.error(result.error);
          }
          onDone?.(result);
        });
      }}
    >
      {pending ? <StudioIcon name="Loader2" className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Small inputs                                                               */
/* -------------------------------------------------------------------------- */
/** Comma/enter separated chips, submitted as repeated hidden inputs. */
export function TagInput({
  name,
  defaultValue = [],
  placeholder = "Type and press Enter",
  max = 30,
  id,
}: {
  name: string;
  defaultValue?: string[];
  placeholder?: string;
  max?: number;
  id?: string;
}) {
  const [tags, setTags] = useState<string[]>(defaultValue.filter(Boolean));
  const [draft, setDraft] = useState("");

  const add = (raw: string) => {
    const values = raw
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
    if (!values.length) return;
    setTags((current) => {
      const next = [...current];
      for (const v of values) if (!next.some((t) => t.toLowerCase() === v.toLowerCase()) && next.length < max) next.push(v.slice(0, 60));
      return next;
    });
    setDraft("");
  };

  return (
    <div className="flex min-h-[38px] flex-wrap items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-2 py-1.5 shadow-[0_1px_2px_rgba(16,22,40,0.04)] focus-within:border-studio focus-within:ring-4 focus-within:ring-studio/15">
      {tags.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-lg bg-studio-wash px-2 py-0.5 text-xs font-medium text-studio-ink">
          {tag}
          <button type="button" aria-label={`Remove ${tag}`} className="cursor-pointer text-zinc-400 hover:text-zinc-700" onClick={() => setTags((t) => t.filter((x) => x !== tag))}>
            <StudioIcon name="X" className="h-3 w-3" />
          </button>
          <input type="hidden" name={name} value={tag} />
        </span>
      ))}
      <input
        id={id}
        value={draft}
        placeholder={tags.length ? "" : placeholder}
        onChange={(e) => {
          if (e.target.value.includes(",")) add(e.target.value);
          else setDraft(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && tags.length) {
            setTags((t) => t.slice(0, -1));
          }
        }}
        onBlur={() => add(draft)}
        className="min-w-[120px] flex-1 bg-transparent px-1 text-sm text-zinc-900 outline-none placeholder:text-zinc-400"
      />
    </div>
  );
}

/** Editable list of short text lines (e.g. outcomes, metrics, marquee items). */
export function ListInput({
  name,
  defaultValue = [],
  placeholder,
  addLabel = "Add item",
  multiline = false,
}: {
  name: string;
  defaultValue?: string[];
  placeholder?: string;
  addLabel?: string;
  multiline?: boolean;
}) {
  const [items, setItems] = useState<{ id: number; value: string }[]>(() => defaultValue.map((value, id) => ({ id, value })));
  const nextId = useRef(defaultValue.length);
  const control =
    "block w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 shadow-[0_1px_2px_rgba(16,22,40,0.04)] focus:border-studio focus:outline-none focus:ring-4 focus:ring-studio/15";
  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <div key={item.id} className="flex items-start gap-2">
          {multiline ? (
            <textarea name={name} defaultValue={item.value} rows={2} placeholder={placeholder} className={cn(control, "py-2")} />
          ) : (
            <input name={name} defaultValue={item.value} placeholder={placeholder} className={cn(control, "h-[38px]")} />
          )}
          <div className="flex shrink-0 gap-1">
            <button
              type="button"
              aria-label="Move up"
              disabled={index === 0}
              className={buttonClass("ghost", "icon", "h-9 w-8")}
              onClick={() =>
                setItems((list) => {
                  const next = [...list];
                  [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
                  return next;
                })
              }
            >
              <StudioIcon name="ArrowUp" className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Remove"
              className={buttonClass("ghost", "icon", "h-9 w-8 text-zinc-400 hover:text-red-600")}
              onClick={() => setItems((list) => list.filter((x) => x.id !== item.id))}
            >
              <StudioIcon name="Trash2" className="h-4 w-4" />
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        className={buttonClass("ghost", "sm", "text-studio hover:text-studio-ink")}
        onClick={() => setItems((list) => [...list, { id: nextId.current++, value: "" }])}
      >
        <StudioIcon name="Plus" className="h-4 w-4" />
        {addLabel}
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Dialog                                                                     */
/* -------------------------------------------------------------------------- */
export function Modal({
  trigger,
  title,
  description,
  children,
  size = "md",
}: {
  trigger: (open: () => void) => ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children: (close: () => void) => ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);
  const show = () => setOpen(true);
  const close = () => setOpen(false);
  return (
    <>
      {trigger(show)}
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        className={cn(
          "m-auto w-[calc(100%-2rem)] rounded-3xl border border-zinc-200/70 bg-white p-0 text-zinc-900 shadow-[0_40px_90px_-30px_rgba(16,22,40,0.45),0_4px_16px_rgba(16,22,40,0.08)] backdrop:bg-zinc-900/30 backdrop:backdrop-blur-sm",
          { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" }[size]
        )}
      >
        {open && (
          <div className="flex max-h-[85vh] flex-col">
            <div className="flex items-start justify-between gap-4 border-b border-zinc-100 px-6 pb-4 pt-5">
              <div>
                <h2 className="font-studio-display text-lg font-semibold tracking-[-0.01em] text-zinc-900">{title}</h2>
                {description && <p className="mt-0.5 text-xs text-zinc-500">{description}</p>}
              </div>
              <button type="button" onClick={close} aria-label="Close" className={buttonClass("ghost", "icon", "h-8 w-8")}>
                <StudioIcon name="X" className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto px-6 py-5">{children(close)}</div>
          </div>
        )}
      </dialog>
    </>
  );
}
