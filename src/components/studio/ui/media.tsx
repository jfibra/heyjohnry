"use client";

import { useId, useRef, useState } from "react";
import { cn } from "@/lib/studio/cn";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { Markdown } from "@/components/content/Markdown";
import { StudioIcon } from "../icons";
import { buttonClass } from "./primitives";
import { STUDIO_MEDIA_BUCKET as BUCKET } from "@/lib/studio/storage";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

function extension(file: File): string {
  const fromName = file.name.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  return file.type.split("/")[1] || "bin";
}

/**
 * Uploads an image to the `heyjohnry` storage bucket (public read; writes are admins only,
 * enforced by storage RLS) and stores the public URL in a hidden input.
 * A URL can also be pasted instead (e.g. existing /public assets).
 */
export function ImageUpload({
  name,
  defaultValue,
  folder = "uploads",
  label = "Image",
  aspect = "video",
}: {
  name: string;
  defaultValue?: string | null;
  folder?: string;
  label?: string;
  aspect?: "video" | "square" | "wide";
}) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();

  const upload = async (file: File) => {
    setError(null);
    if (!ACCEPT.includes(file.type)) return setError("Use a JPEG, PNG, WebP, GIF or AVIF image.");
    if (file.size > MAX_BYTES) return setError("Images must be 5 MB or smaller.");
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const safeFolder = folder.replace(/[^a-z0-9/_-]/gi, "").replace(/^\/+|\/+$/g, "") || "uploads";
      const path = `${safeFolder}/${new Date().getFullYear()}/${crypto.randomUUID()}.${extension(file)}`;
      const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, {
        cacheControl: "31536000",
        contentType: file.type,
        upsert: false,
      });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
      setUrl(data.publicUrl);
    } catch (err) {
      setError(err instanceof Error ? `Upload failed: ${err.message}` : "Upload failed.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={url} />
      <div
        className={cn(
          "relative flex items-center justify-center overflow-hidden rounded-lg border border-dashed border-zinc-300 bg-zinc-50",
          { video: "aspect-video", square: "aspect-square max-w-[220px]", wide: "aspect-[1200/630]" }[aspect]
        )}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file) void upload(file);
        }}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={`${label} preview`} className="h-full w-full object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-1 text-xs text-zinc-500">
            <StudioIcon name="ImagePlus" className="h-6 w-6 text-zinc-400" />
            Drop an image or choose a file
          </div>
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70">
            <StudioIcon name="Loader2" className="h-5 w-5 animate-spin text-zinc-600" />
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={ACCEPT.join(",")}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
          }}
        />
        <label htmlFor={id} className={buttonClass("secondary", "sm")}>
          <StudioIcon name="Upload" className="h-3.5 w-3.5" />
          {url ? "Replace" : "Upload"}
        </label>
        {url && (
          <button type="button" className={buttonClass("ghost", "sm", "text-zinc-500")} onClick={() => setUrl("")}>
            Remove
          </button>
        )}
        <input
          aria-label={`${label} URL`}
          value={url}
          onChange={(e) => setUrl(e.target.value.trim())}
          placeholder="…or paste an image URL / path"
          className="h-8 min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-2 text-xs text-zinc-800"
        />
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

/** Markdown textarea with a live preview tab. */
export function MarkdownEditor({
  name,
  defaultValue = "",
  rows = 18,
  placeholder,
  id,
}: {
  name: string;
  defaultValue?: string;
  rows?: number;
  placeholder?: string;
  id?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const words = value.split(/\s+/).filter(Boolean).length;
  return (
    <div className="overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-sm focus-within:border-[#e40a2d] focus-within:ring-2 focus-within:ring-[#e40a2d]/20">
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-2">
        <div className="flex">
          {(["write", "preview"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cn("cursor-pointer px-3 py-2 text-xs font-medium capitalize", tab === t ? "text-zinc-900" : "text-zinc-500 hover:text-zinc-800")}
            >
              {t}
            </button>
          ))}
        </div>
        <span className="text-[11px] tabular-nums text-zinc-500">
          {words.toLocaleString()} words · ~{Math.max(1, Math.round(words / 220))} min read
        </span>
      </div>
      <textarea
        id={id}
        name={name}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={rows}
        placeholder={placeholder ?? "Write in Markdown: ## Heading, **bold**, [link](https://…), - list, ```code```"}
        className={cn("block w-full resize-y border-0 bg-white px-3 py-2.5 font-mono text-[13px] leading-6 text-zinc-900 outline-none", tab !== "write" && "hidden")}
      />
      {tab === "preview" && (
        <div className="min-h-[200px] px-4 py-3">
          {value.trim() ? <Markdown content={value} variant="studio" /> : <p className="text-sm text-zinc-400">Nothing to preview yet.</p>}
        </div>
      )}
    </div>
  );
}
