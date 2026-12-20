"use client";

import React, { useId, useState } from "react";
import {
  AtSign,
  BarChart3,
  CalendarDays,
  Check,
  Contact,
  Copy,
  CreditCard,
  FileDown,
  FileText,
  Globe,
  Link2,
  LoaderCircle,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Smartphone,
  User,
  Wifi,
} from "lucide-react";
import { CONTENT_TYPES, SOCIAL_PLATFORMS, WIFI_SECURITY, type ContentFields, type ContentType, type Payload } from "@/lib/qr/content";
import { RadioCards, Toggle, focusRing, groupTitle, inputClass, labelClass } from "./ui";

const TYPE_ICONS: Record<ContentType, React.ComponentType<{ className?: string }>> = {
  url: Globe,
  text: FileText,
  wifi: Wifi,
  vcard: User,
  mecard: Contact,
  email: Mail,
  phone: Phone,
  sms: MessageSquare,
  whatsapp: MessageCircle,
  location: MapPin,
  event: CalendarDays,
  app: Smartphone,
  social: AtSign,
  file: FileDown,
  payment: CreditCard,
};

export type LinkMode = "tracked" | "static";

export interface TrackedLink {
  destination: string;
  shortUrl: string;
  statsUrl: string;
}

type SetField = <K extends keyof ContentFields>(key: K, value: ContentFields[K]) => void;

function Field({
  id,
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  hint,
  mono = false,
  maxLength,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  hint?: React.ReactNode;
  mono?: boolean;
  maxLength?: number;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`${inputClass} ${mono ? "font-mono" : ""}`}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-[11px] text-[#878c8f] leading-relaxed">
          {hint}
        </p>
      )}
    </div>
  );
}

function Area({ id, label, value, onChange, rows = 3, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <textarea id={id} rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={inputClass} />
    </div>
  );
}

function Select<T extends string>({ id, label, value, options, onChange }: { id: string; label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className={`${inputClass} cursor-pointer`}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function ContactFields({ f, set, mecard }: { f: ContentFields; set: SetField; mecard: boolean }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <Field id="qr-contact-name" label="Full name" value={f.contactName} onChange={(v) => set("contactName", v)} />
      <Field id="qr-contact-org" label={mecard ? "Company (saved as a note)" : "Company or organization"} value={f.contactOrg} onChange={(v) => set("contactOrg", v)} />
      <Field id="qr-contact-title" label="Job title" value={f.contactTitle} onChange={(v) => set("contactTitle", v)} />
      <Field id="qr-contact-phone" label="Phone number" type="tel" mono value={f.contactPhone} onChange={(v) => set("contactPhone", v)} />
      <Field id="qr-contact-email" label="Email address" type="email" mono value={f.contactEmail} onChange={(v) => set("contactEmail", v)} />
      <Field id="qr-contact-url" label="Website" type="url" mono value={f.contactUrl} onChange={(v) => set("contactUrl", v)} placeholder="example.com" />
      <div className="sm:col-span-2">
        <Field id="qr-contact-address" label="Address" value={f.contactAddress} onChange={(v) => set("contactAddress", v)} placeholder="Street, city, country" />
      </div>
      {!mecard && (
        <div className="sm:col-span-2">
          <Field
            id="qr-contact-photo"
            label="Photo URL (optional)"
            type="url"
            mono
            value={f.contactPhoto}
            onChange={(v) => set("contactPhoto", v)}
            placeholder="https://example.com/photo.jpg"
            hint="A link to a photo online. Some phones show it on the saved contact; the photo itself isn't stored in the code."
          />
        </div>
      )}
    </div>
  );
}

function TypeFields({ type, f, set }: { type: ContentType; f: ContentFields; set: SetField }) {
  switch (type) {
    case "url":
      return (
        <Field
          id="qr-url"
          label="Website URL"
          type="url"
          mono
          value={f.url}
          onChange={(v) => set("url", v)}
          placeholder="https://example.com"
          hint={
            <>
              Google Form? In the form editor, click <strong className="text-[#b4b8bb]">Send</strong>, pick the link tab, tick{" "}
              <strong className="text-[#b4b8bb]">Shorten URL</strong>, then copy the forms.gle link and paste it here.
            </>
          }
        />
      );
    case "text":
      return <Area id="qr-text" label="Text" rows={4} value={f.text} onChange={(v) => set("text", v)} placeholder="Any text or notes…" />;
    case "wifi":
      return (
        <div className="space-y-3">
          <Field id="qr-wifi-ssid" label="Network name (SSID)" value={f.wifiSsid} onChange={(v) => set("wifiSsid", v)} placeholder="e.g. Studio_WiFi_5G" />
          <Select id="qr-wifi-security" label="Security" value={f.wifiSecurity} options={WIFI_SECURITY} onChange={(v) => set("wifiSecurity", v)} />
          {f.wifiSecurity !== "nopass" && <Field id="qr-wifi-password" label="Password" mono value={f.wifiPassword} onChange={(v) => set("wifiPassword", v)} />}
          <Toggle label="Hidden network" checked={f.wifiHidden} onChange={(v) => set("wifiHidden", v)} description="Turn on if the network doesn't show up in the list of networks." />
        </div>
      );
    case "vcard":
      return <ContactFields f={f} set={set} mecard={false} />;
    case "mecard":
      return (
        <div className="space-y-3">
          <p className="text-[11px] text-[#878c8f] leading-relaxed">MeCard is a shorter contact format: a smaller code, but fewer fields than a vCard.</p>
          <ContactFields f={f} set={set} mecard />
        </div>
      );
    case "email":
      return (
        <div className="space-y-3">
          <Field id="qr-email-to" label="Send to" type="email" mono value={f.emailTo} onChange={(v) => set("emailTo", v)} />
          <Field id="qr-email-subject" label="Subject" value={f.emailSubject} onChange={(v) => set("emailSubject", v)} />
          <Area id="qr-email-body" label="Message" value={f.emailBody} onChange={(v) => set("emailBody", v)} />
        </div>
      );
    case "phone":
      return <Field id="qr-phone" label="Phone number" type="tel" mono value={f.phone} onChange={(v) => set("phone", v)} placeholder="+63 917 123 4567" />;
    case "sms":
      return (
        <div className="space-y-3">
          <Field id="qr-sms-number" label="Send to number" type="tel" mono value={f.smsNumber} onChange={(v) => set("smsNumber", v)} />
          <Area id="qr-sms-message" label="Message" value={f.smsMessage} onChange={(v) => set("smsMessage", v)} />
        </div>
      );
    case "whatsapp":
      return (
        <div className="space-y-3">
          <Field
            id="qr-wa-number"
            label="WhatsApp number"
            type="tel"
            mono
            value={f.waNumber}
            onChange={(v) => set("waNumber", v)}
            placeholder="63 917 123 4567"
            hint="With the country code, without a leading 0 (63 for the Philippines)."
          />
          <Area id="qr-wa-message" label="Message (optional)" value={f.waMessage} onChange={(v) => set("waMessage", v)} />
        </div>
      );
    case "location":
      return (
        <div className="space-y-3">
          <Select
            id="qr-location-mode"
            label="Find the place by"
            value={f.locationMode}
            options={[
              { id: "place", label: "Address or place name" },
              { id: "coords", label: "Latitude and longitude" },
            ]}
            onChange={(v) => set("locationMode", v)}
          />
          {f.locationMode === "place" ? (
            <Field id="qr-location-query" label="Address or place" value={f.locationQuery} onChange={(v) => set("locationQuery", v)} placeholder="e.g. Ayala Center Cebu" hint="Opens Google Maps searching for this place." />
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Field id="qr-location-lat" label="Latitude" mono value={f.locationLat} onChange={(v) => set("locationLat", v)} placeholder="10.3181" />
              <Field id="qr-location-lng" label="Longitude" mono value={f.locationLng} onChange={(v) => set("locationLng", v)} placeholder="123.9050" />
            </div>
          )}
        </div>
      );
    case "event":
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <Field id="qr-event-title" label="Event name" value={f.eventTitle} onChange={(v) => set("eventTitle", v)} />
          </div>
          <Field id="qr-event-start" label="Starts" type="datetime-local" value={f.eventStart} onChange={(v) => set("eventStart", v)} />
          <Field id="qr-event-end" label="Ends (optional)" type="datetime-local" value={f.eventEnd} onChange={(v) => set("eventEnd", v)} />
          <div className="sm:col-span-2">
            <Field id="qr-event-location" label="Where" value={f.eventLocation} onChange={(v) => set("eventLocation", v)} />
          </div>
          <div className="sm:col-span-2">
            <Area id="qr-event-notes" label="Details (optional)" value={f.eventNotes} onChange={(v) => set("eventNotes", v)} rows={2} />
          </div>
          <p className="sm:col-span-2 text-[11px] text-[#878c8f] leading-relaxed">Times are saved without a time zone, so phones show them as local time.</p>
        </div>
      );
    case "app":
      return (
        <Field
          id="qr-app-url"
          label="App Store or Google Play link"
          type="url"
          mono
          value={f.appUrl}
          onChange={(v) => set("appUrl", v)}
          placeholder="https://apps.apple.com/…"
          hint="One code holds one link. For iPhone and Android, make one code per store, or link to a page that has both."
        />
      );
    case "social":
      return (
        <div className="space-y-3">
          <Select id="qr-social-platform" label="Platform" value={f.socialPlatform} options={SOCIAL_PLATFORMS} onChange={(v) => set("socialPlatform", v)} />
          <Field id="qr-social-handle" label="Username or profile link" mono value={f.socialHandle} onChange={(v) => set("socialHandle", v)} placeholder="@yourname" />
        </div>
      );
    case "file":
      return (
        <Field
          id="qr-file-url"
          label="Link to the PDF or file"
          type="url"
          mono
          value={f.fileUrl}
          onChange={(v) => set("fileUrl", v)}
          placeholder="https://example.com/menu.pdf"
          hint="Upload the file somewhere public first (your website, Google Drive or Dropbox set to “anyone with the link”), then paste its link."
        />
      );
    case "payment":
      return (
        <div className="space-y-3">
          <Select
            id="qr-pay-provider"
            label="Payment link"
            value={f.payProvider}
            options={[
              { id: "paypal", label: "PayPal.me" },
              { id: "link", label: "Another payment link (GCash, Maya, Stripe…)" },
            ]}
            onChange={(v) => set("payProvider", v)}
          />
          {f.payProvider === "paypal" ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-3">
                <Field id="qr-pay-user" label="PayPal.me name" mono value={f.payUser} onChange={(v) => set("payUser", v)} placeholder="yourname" />
              </div>
              <Field id="qr-pay-amount" label="Amount (optional)" mono value={f.payAmount} onChange={(v) => set("payAmount", v)} placeholder="250" />
              <Field id="qr-pay-currency" label="Currency" mono value={f.payCurrency} maxLength={3} onChange={(v) => set("payCurrency", v.toUpperCase())} />
            </div>
          ) : (
            <Field
              id="qr-pay-url"
              label="Payment link"
              type="url"
              mono
              value={f.payUrl}
              onChange={(v) => set("payUrl", v)}
              placeholder="https://…"
              hint="Paste the payment link your app or provider gives you. This doesn't make an in-app QR Ph code."
            />
          )}
        </div>
      );
  }
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // Clipboard blocked: the text is visible to copy by hand.
        }
      }}
      className={`inline-flex items-center gap-1 rounded-lg border border-white/12 bg-[#191919] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:border-white/30 cursor-pointer ${focusRing}`}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
      {copied ? "Copied" : label}
    </button>
  );
}

export function ContentPanel({
  type,
  onType,
  fields,
  setField,
  payload,
  mode,
  onMode,
  tracked,
  trackedReady,
  alreadyShort,
  onCreateTracked,
  trackBusy,
  trackError,
}: {
  type: ContentType;
  onType: (t: ContentType) => void;
  fields: ContentFields;
  setField: SetField;
  payload: Payload;
  mode: LinkMode;
  onMode: (m: LinkMode) => void;
  tracked: TrackedLink | null;
  trackedReady: boolean;
  alreadyShort: boolean;
  onCreateTracked: () => void;
  trackBusy: boolean;
  trackError: string | null;
}) {
  const modeId = useId();
  const showMode = payload.ok && payload.link && !alreadyShort;
  return (
    <div className="space-y-6">
      <RadioCards
        label="What the code does"
        name="Content type"
        columns="grid-cols-3 sm:grid-cols-5"
        size="sm"
        options={CONTENT_TYPES.map((t) => {
          const Icon = TYPE_ICONS[t.id];
          return { value: t.id, label: t.label, sample: <Icon className="h-4 w-4" aria-hidden="true" /> };
        })}
        value={type}
        onChange={onType}
      />

      <div className="space-y-3">
        <TypeFields type={type} f={fields} set={setField} />
        {!payload.ok && (
          <p role="status" className="text-xs text-amber-300">
            {payload.error}
          </p>
        )}
      </div>

      {alreadyShort && (
        <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-xs text-emerald-200 leading-relaxed">
          This is a HeyJohnry short link, so scans are already counted. The code adds <code className="font-mono">?src=qr</code> so they show up apart from clicks.
        </p>
      )}

      {showMode && (
        <div className="space-y-3">
          <div id={modeId} className={groupTitle}>
            Tracked or static
          </div>
          <div role="radiogroup" aria-labelledby={modeId} aria-describedby={`${modeId}-note`} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(
              [
                { id: "tracked", title: "Tracked (recommended)", text: "Opens through a heyjohnry.com short link that counts scans and checks the link's safety, with a 3-second redirect page." },
                { id: "static", title: "Static", text: "Your link is written straight into the code: no redirect, nothing counted, and it never expires." },
              ] as const
            ).map((o) => {
              const checked = mode === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  tabIndex={checked ? 0 : -1}
                  onClick={() => onMode(o.id)}
                  onKeyDown={(e) => {
                    if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) {
                      e.preventDefault();
                      const next = o.id === "tracked" ? "static" : "tracked";
                      onMode(next);
                      (e.currentTarget.parentElement?.querySelector(`[data-mode="${next}"]`) as HTMLElement | null)?.focus();
                    }
                  }}
                  data-mode={o.id}
                  className={`relative rounded-xl border p-3 text-left cursor-pointer ${focusRing} ${checked ? "border-[#e40a2d] bg-[#e40a2d]/12" : "border-white/10 bg-[#191919] hover:border-white/25"}`}
                >
                  <span className="flex items-center gap-2 text-xs font-bold text-white">
                    <span className={`flex h-4 w-4 items-center justify-center rounded-full border ${checked ? "border-[#e40a2d] bg-[#e40a2d]" : "border-white/30"}`} aria-hidden="true">
                      {checked && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                    </span>
                    {o.title}
                  </span>
                  <span className="mt-1 block text-[11px] text-[#b4b8bb] leading-relaxed">{o.text}</span>
                </button>
              );
            })}
          </div>
          <p id={`${modeId}-note`} className="text-[11px] text-[#b4b8bb] leading-relaxed">
            Tracked codes count scans but rely on heyjohnry.com. For business cards, signs or anything printed to last years, choose Static.
          </p>

          {mode === "tracked" && (
            <div className="rounded-xl border border-white/10 bg-[#111111] p-4 space-y-3" aria-live="polite">
              {trackedReady && tracked ? (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Link2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    <span className="font-semibold text-white">Tracked link ready:</span>
                    <span className="font-mono text-emerald-300 break-all">{tracked.shortUrl.replace(/^https:\/\//, "")}</span>
                    <CopyButton text={tracked.shortUrl} label="Copy" />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <BarChart3 className="h-4 w-4 text-[#f52b47]" aria-hidden="true" />
                    <a href={tracked.statsUrl} target="_blank" rel="noopener noreferrer" className={`font-semibold text-white underline underline-offset-4 rounded ${focusRing}`}>
                      Your private stats page
                    </a>
                    <CopyButton text={tracked.statsUrl} label="Copy stats link" />
                  </div>
                  <p className="text-[11px] text-amber-200 leading-relaxed">Save the stats link now: it&apos;s only shown here, and it&apos;s the only way to see your scan counts.</p>
                </>
              ) : (
                <>
                  <p className="text-xs text-[#b4b8bb] leading-relaxed">
                    {tracked ? "The link changed, so the code needs a new tracked link." : "Create the tracked link to put it in your code. The preview shows your link until then."}
                  </p>
                  <button
                    type="button"
                    onClick={onCreateTracked}
                    disabled={trackBusy || !payload.ok}
                    className={`inline-flex items-center gap-2 rounded-xl bg-[#e40a2d] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#ff1e42] disabled:opacity-60 cursor-pointer ${focusRing}`}
                  >
                    {trackBusy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}
                    {trackBusy ? "Creating…" : "Create tracked link"}
                  </button>
                  {trackError && (
                    <p role="alert" className="text-xs text-rose-300">
                      {trackError}
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
