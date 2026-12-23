"use client";

/**
 * Approximate link previews for Facebook, X, LinkedIn, Slack and WhatsApp.
 * Each platform crops and styles cards its own way, and changes them from
 * time to time; these show the usual large-image layout and crop.
 */
import React from "react";

interface Props {
  /** Object URL of the rendered image, or null while it is being made. */
  image: string | null;
  title: string;
  description: string;
  host: string;
  siteName: string;
}

function Img({ src, crop = true, className = "" }: { src: string | null; crop?: boolean; className?: string }) {
  if (!src) return <div className={`w-full aspect-[1.91/1] bg-slate-200 ${className}`} />;
  // eslint-disable-next-line @next/next/no-img-element -- a local object URL, not an optimizable asset
  return <img src={src} alt="Social share card preview" className={`block w-full ${crop ? "aspect-[1.91/1] object-cover" : "h-auto"} ${className}`} />;
}

function Preview({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <figure className="space-y-2" data-testid="share-preview">
      <figcaption className="text-xs font-bold text-slate-200">{name}</figcaption>
      {children}
    </figure>
  );
}

export default function SharePreviews({ image, title, description, host, siteName }: Props) {
  const t = title.trim() || "Your page title";
  const d = description.trim();
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-start">
      <Preview name="Facebook">
        <div className="rounded-lg overflow-hidden border border-black/10 bg-white">
          <Img src={image} />
          <div className="bg-[#f0f2f5] px-3 py-2.5 font-sans">
            <div className="text-[12px] uppercase text-[#5b5d62] truncate">{host}</div>
            <div className="text-[15px] font-semibold leading-snug text-[#050505] line-clamp-2">{t}</div>
            {d && <div className="text-[13px] text-[#5b5d62] line-clamp-1">{d}</div>}
          </div>
        </div>
      </Preview>

      <Preview name="X (Twitter)">
        <div className="bg-white rounded-2xl p-3 font-sans">
          <div className="relative rounded-2xl overflow-hidden border border-[#cfd9de]">
            <Img src={image} />
            <span className="absolute left-2.5 bottom-2.5 max-w-[85%] truncate rounded bg-black/75 px-1.5 py-0.5 text-[13px] text-white">{t}</span>
          </div>
          <div className="mt-1 text-[13px] text-[#536471]">From {host}</div>
        </div>
      </Preview>

      <Preview name="LinkedIn">
        <div className="rounded-lg overflow-hidden border border-black/10 bg-white font-sans">
          <Img src={image} />
          <div className="px-3 py-2.5">
            <div className="text-[14px] font-semibold leading-snug text-black/90 line-clamp-2">{t}</div>
            <div className="text-[12px] text-black/65 truncate">{host}</div>
          </div>
        </div>
      </Preview>

      <Preview name="Slack">
        <div className="bg-white rounded-lg p-3 font-sans flex gap-3">
          <div className="w-1 shrink-0 rounded bg-[#dddddd]" />
          <div className="min-w-0">
            <div className="text-[15px] font-bold text-[#1d1c1d] truncate">{siteName.trim() || host}</div>
            <div className="text-[15px] font-bold text-[#1264a3] leading-snug line-clamp-2">{t}</div>
            {d && <div className="text-[15px] text-[#1d1c1d] leading-snug line-clamp-3">{d}</div>}
            <div className="mt-2 max-w-[360px] rounded-lg overflow-hidden">
              <Img src={image} crop={false} className="max-h-[240px] object-contain object-left" />
            </div>
          </div>
        </div>
      </Preview>

      <Preview name="WhatsApp">
        <div className="bg-[#efeae2] rounded-lg p-3 font-sans">
          <div className="ml-auto max-w-[330px] rounded-lg bg-[#d9fdd3] p-1 shadow-sm">
            <div className="rounded-md overflow-hidden bg-[#d1f4cc]">
              <Img src={image} />
              <div className="px-2.5 py-2">
                <div className="text-[14px] font-semibold leading-snug text-[#111b21] line-clamp-2">{t}</div>
                {d && <div className="text-[13px] text-[#4a5a63] line-clamp-2">{d}</div>}
                <div className="text-[12px] text-[#4a5a63] truncate">{host}</div>
              </div>
            </div>
            <div className="px-1.5 py-1 text-[14px] text-[#0b5394] underline break-all">https://{host}</div>
          </div>
        </div>
      </Preview>
    </div>
  );
}
