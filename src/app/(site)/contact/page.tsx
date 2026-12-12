"use client";

import React, { useEffect, useState } from "react";
import { siteConfig } from "@/data/siteConfig";
import { GithubIcon, LinkedinIcon } from "@/components/ui/Icons";
import {
  PageBanner,
  SectionTitle,
  SplitPillButton,
} from "@/components/mystory/MyStoryUI";
import { Reveal } from "@/components/mystory/MotionPrimitives";
import { InquiryErrorNotice, useInquiry } from "@/components/contact/useInquiry";
import { BookCallButton } from "@/components/conversion/BookCallButton";
import { TrustStrip } from "@/components/conversion/TrustStrip";
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  Loader2,
  Copy,
  Check,
} from "lucide-react";

const PROJECT_TYPES = [
  "Web App",
  "Website",
  "SaaS",
  "E-commerce",
  "Custom Tool",
  "Business System",
  "AI Integration",
  "Other",
];

const EMPTY_FORM = {
  name: "",
  email: "",
  company: "",
  phone: "",
  projectType: "",
  budget: "",
  timeline: "",
  message: "",
  referenceUrl: "",
};

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const TYPE_ALIASES: Record<string, string> = {
  businesswebsite: "Website",
  webappmvp: "Web App",
  mvp: "Web App",
  webapp: "Web App",
  customtoolintegration: "Custom Tool",
  integration: "Custom Tool",
};

/** ?type=… preselects a project type (used by the "Typical engagements" CTAs). */
function projectTypeFromQuery(): string {
  const raw = new URLSearchParams(window.location.search).get("type");
  if (!raw) return "";
  const key = normalize(raw);
  return PROJECT_TYPES.find((t) => normalize(t) === key) ?? TYPE_ALIASES[key] ?? "";
}

const labelClass = "block font-display text-xs uppercase tracking-wider mb-2";

export default function ContactPage() {
  const [copied, setCopied] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [sentName, setSentName] = useState("");
  const { submit, reset, status, sending, error, honeypotField } = useInquiry("contact_page");

  useEffect(() => {
    const type = projectTypeFromQuery();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the URL after hydration
    if (type) setFormData((f) => (f.projectType ? f : { ...f, projectType: type }));
  }, []);

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(siteConfig.email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const send = async () => {
    const ok = await submit(formData);
    // Fields are only cleared once the message is safely delivered.
    if (ok) {
      setSentName(formData.name);
      setFormData(EMPTY_FORM);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void send();
  };

  const update = (field: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setFormData((f) => ({ ...f, [field]: e.target.value }));

  return (
    <div className="bg-[#0d0d0d] min-h-screen overflow-hidden">
      <PageBanner
        title="CONTACT"
        subtitle="Tell me what you're building. I'll help architect the solution, roadmap the build, and ship your product."
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Contact" }]}
        backgroundImage="/805027235_4741147142836454_7817189755673232914_n.jpg"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-14">
        <Reveal>
          <SectionTitle eyebrow="CONTACT ME" title="GET IN TOUCH NOW" />
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: MyStory Crimson Left-Bracketed Contact Info Cards */}
          <Reveal direction="right" className="lg:col-span-5 space-y-5 order-2 lg:order-1">
            <div className="mystory-bracket-left p-6 flex items-center gap-5">
              <span className="w-14 h-14 rounded-full bg-[#191919] border border-white/10 text-[#e40a2d] flex items-center justify-center shrink-0">
                <Phone className="w-5 h-5" />
              </span>
              <div>
                <div className="font-display text-xs uppercase tracking-[0.18em] text-[#f52b47] mb-1">
                  CALL / WHATSAPP
                </div>
                <a href={siteConfig.links.phone} className="font-display text-xl font-bold text-white hover:text-[#e40a2d] transition-colors">
                  {siteConfig.phone}
                </a>
                <div className="pt-1">
                  <a
                    href={siteConfig.links.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-display text-xs uppercase tracking-wider text-white/75 hover:text-[#e40a2d] underline underline-offset-2 transition-colors"
                  >
                    Message on WhatsApp
                  </a>
                </div>
              </div>
            </div>

            <a
              href={`mailto:${siteConfig.email}`}
              className="mystory-bracket-left p-6 flex items-center gap-5 group block"
            >
              <span className="w-14 h-14 rounded-full bg-[#191919] border border-white/10 group-hover:bg-[#e40a2d] text-[#e40a2d] group-hover:text-white flex items-center justify-center shrink-0 transition-all">
                <Mail className="w-5 h-5" />
              </span>
              <div>
                <div className="font-display text-xs uppercase tracking-[0.18em] text-[#f52b47] mb-1">
                  WRITE EMAIL
                </div>
                <div className="font-display text-xl font-bold text-white break-all">
                  {siteConfig.email}
                </div>
              </div>
            </a>

            <div className="mystory-bracket-left p-6 flex items-center gap-5">
              <span className="w-14 h-14 rounded-full bg-[#191919] border border-white/10 text-[#e40a2d] flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </span>
              <div>
                <div className="font-display text-xs uppercase tracking-[0.18em] text-[#f52b47] mb-1">
                  BASED IN
                </div>
                <div className="font-display text-xl font-bold text-white">
                  {siteConfig.location}
                </div>
              </div>
            </div>

            <div className="mystory-bracket-left p-6 flex items-center gap-5">
              <span className="w-14 h-14 rounded-full bg-[#191919] border border-white/10 text-[#e40a2d] flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </span>
              <div>
                <div className="font-display text-xs uppercase tracking-[0.18em] text-[#f52b47] mb-1">
                  RESPONSE TIME
                </div>
                <div className="font-display text-xl font-bold text-white">
                  Within 2 — 4 Hours
                </div>
              </div>
            </div>

            {/* Quick Copy Email + Socials */}
            <div className="p-5 rounded-2xl bg-[#141414] border border-white/10 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-[#b4b8bb] truncate">
                  {siteConfig.email}
                </span>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="px-3.5 py-1.5 rounded-full bg-[#191919] border border-white/12 hover:border-[#e40a2d] text-white font-display text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-[#e40a2d]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>

              <div className="flex items-center gap-3 pt-3 border-t border-white/10">
                <a
                  href={siteConfig.links.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2.5 px-3 rounded-full bg-[#191919] border border-white/10 hover:border-[#e40a2d] text-xs font-display uppercase tracking-wider text-white flex items-center justify-center gap-2 transition-colors"
                >
                  <LinkedinIcon className="w-4 h-4 text-[#e40a2d]" />
                  <span>LinkedIn</span>
                </a>
                <a
                  href={siteConfig.links.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2.5 px-3 rounded-full bg-[#191919] border border-white/10 hover:border-[#e40a2d] text-xs font-display uppercase tracking-wider text-white flex items-center justify-center gap-2 transition-colors"
                >
                  <GithubIcon className="w-4 h-4 text-[#e40a2d]" />
                  <span>GitHub</span>
                </a>
              </div>
            </div>
          </Reveal>

          {/* Right: Full Project Inquiry Form (first on mobile) */}
          <Reveal direction="left" className="lg:col-span-7 order-1 lg:order-2">
            <div className="rounded-[20px] bg-[#141414] border border-white/10 p-6 sm:p-8 shadow-2xl">
              {status === "success" ? (
                <div className="py-12 flex flex-col items-center text-center space-y-4" role="status">
                  <div className="w-16 h-16 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 flex items-center justify-center text-[#e40a2d]">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="font-display text-3xl font-bold uppercase text-white">
                    Project Inquiry Received!
                  </h3>
                  <p className="text-sm text-[#b4b8bb] max-w-md leading-relaxed">
                    Thank you, <strong className="text-white">{sentName}</strong>. Your project details are with me,
                    and a copy is on its way to your inbox. I&apos;ll reply within 2–4 hours on business days.
                  </p>
                  <div className="pt-2 flex flex-wrap justify-center gap-3">
                    <SplitPillButton label="Send Another Message" onClick={reset} />
                    <BookCallButton />
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} data-track-form="contact_page" className="relative space-y-6" aria-busy={sending}>
                  {honeypotField}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="contact-name" className={`${labelClass} text-white`}>
                        Your Name <span className="text-[#e40a2d]">*</span>
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        autoComplete="name"
                        value={formData.name}
                        onChange={update("name")}
                        placeholder="e.g. Alex Morgan"
                        className="mystory-input px-4 py-3 text-sm"
                      />
                    </div>

                    <div>
                      <label htmlFor="contact-email" className={`${labelClass} text-white`}>
                        Email Address <span className="text-[#e40a2d]">*</span>
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={formData.email}
                        onChange={update("email")}
                        placeholder="alex@company.com"
                        className="mystory-input px-4 py-3 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="contact-company" className={`${labelClass} text-[#b4b8bb]`}>
                        Company / Project Name
                      </label>
                      <input
                        id="contact-company"
                        type="text"
                        autoComplete="organization"
                        value={formData.company}
                        onChange={update("company")}
                        placeholder="e.g. Acme Studio"
                        className="mystory-input px-4 py-3 text-sm"
                      />
                    </div>

                    <div>
                      <label htmlFor="contact-phone" className={`${labelClass} text-[#b4b8bb]`}>
                        Phone / WhatsApp
                      </label>
                      <input
                        id="contact-phone"
                        type="tel"
                        autoComplete="tel"
                        value={formData.phone}
                        onChange={update("phone")}
                        placeholder="+1 555 000 0000"
                        className="mystory-input px-4 py-3 text-sm"
                      />
                    </div>
                  </div>

                  <fieldset>
                    <legend className={`${labelClass} text-white mb-2.5`}>What are you looking to build?</legend>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {PROJECT_TYPES.map((t) => {
                        const active = formData.projectType === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setFormData((f) => ({ ...f, projectType: f.projectType === t ? "" : t }))}
                            className={`py-2 px-3 rounded-full font-display text-xs uppercase tracking-wider border transition-all cursor-pointer ${
                              active
                                ? "bg-[#e40a2d] text-white border-[#e40a2d]"
                                : "bg-[#191919] text-[#b4b8bb] border-white/10 hover:text-white hover:border-[#e40a2d]/50"
                            }`}
                          >
                            {t}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="contact-budget" className={`${labelClass} text-[#b4b8bb]`}>
                        Estimated Budget (USD)
                      </label>
                      <select
                        id="contact-budget"
                        value={formData.budget}
                        onChange={update("budget")}
                        className={`mystory-input px-4 py-3 text-sm ${formData.budget ? "" : "text-[#878c8f]"}`}
                      >
                        <option value="">Select budget…</option>
                        <option value="Under $2,000">&lt; $2,000</option>
                        <option value="$2,000 - $5,000">$2,000 - $5,000</option>
                        <option value="$5,000 - $10,000">$5,000 - $10,000</option>
                        <option value="$10,000+">$10,000+ (Enterprise)</option>
                        <option value="Flexible / Undecided">Flexible / Undecided</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="contact-timeline" className={`${labelClass} text-[#b4b8bb]`}>
                        Target Timeline
                      </label>
                      <select
                        id="contact-timeline"
                        value={formData.timeline}
                        onChange={update("timeline")}
                        className={`mystory-input px-4 py-3 text-sm ${formData.timeline ? "" : "text-[#878c8f]"}`}
                      >
                        <option value="">Select timeline…</option>
                        <option value="Urgent (< 2 weeks)">Urgent (&lt; 2 weeks)</option>
                        <option value="1 - 2 Months">1 - 2 Months</option>
                        <option value="2 - 3 Months">2 - 3 Months</option>
                        <option value="Flexible">Flexible / Ongoing</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-message" className={`${labelClass} text-white`}>
                      Tell me about your project <span className="text-[#e40a2d]">*</span>
                    </label>
                    <textarea
                      id="contact-message"
                      required
                      rows={5}
                      value={formData.message}
                      onChange={update("message")}
                      placeholder="What is your product goal? What features do you need?"
                      className="mystory-input px-4 py-3 text-sm leading-relaxed resize-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-reference" className={`${labelClass} text-[#b4b8bb]`}>
                      Reference Website, Figma, or GitHub Link (Optional)
                    </label>
                    <input
                      id="contact-reference"
                      type="text"
                      inputMode="url"
                      value={formData.referenceUrl}
                      onChange={update("referenceUrl")}
                      placeholder="https://figma.com/... or example.com"
                      className="mystory-input px-4 py-3 text-sm"
                    />
                  </div>

                  {status === "error" && error && (
                    <InquiryErrorNotice error={error} onRetry={() => void send()} fields={formData} />
                  )}

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <SplitPillButton
                      type="submit"
                      disabled={sending}
                      label={sending ? "Sending..." : "Send Message"}
                      size="lg"
                    />
                    {sending && (
                      <Loader2 className="w-5 h-5 text-[#e40a2d] animate-spin" aria-label="Sending" />
                    )}
                    <BookCallButton size="lg" />
                  </div>
                  <TrustStrip align="left" />
                </form>
              )}
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
