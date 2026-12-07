"use client";

import React, { useState } from "react";
import { siteConfig } from "@/data/siteConfig";
import { GithubIcon, LinkedinIcon } from "@/components/ui/Icons";
import {
  PageBanner,
  SectionTitle,
  SplitPillButton,
} from "@/components/mystory/MyStoryUI";
import { Reveal } from "@/components/mystory/MotionPrimitives";
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Copy,
  Check,
} from "lucide-react";

export default function ContactPage() {
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    company: "",
    phone: "",
    projectType: "Web App",
    budget: "$2,000 - $5,000",
    timeline: "1 - 2 Months",
    message: "",
    referenceUrl: "",
  });

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(siteConfig.email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to submit project inquiry.");
      }

      setFormSubmitted(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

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
          <Reveal direction="right" className="lg:col-span-5 space-y-5">
            <a
              href={`tel:${siteConfig.phoneRaw}`}
              className="mystory-bracket-left p-6 flex items-center gap-5 group block"
            >
              <span className="w-14 h-14 rounded-full bg-[#191919] border border-white/10 group-hover:bg-[#e40a2d] text-[#e40a2d] group-hover:text-white flex items-center justify-center shrink-0 transition-all">
                <Phone className="w-5 h-5" />
              </span>
              <div>
                <div className="font-display text-xs uppercase tracking-[0.18em] text-[#e40a2d] mb-1">
                  HAVE QUESTION ?
                </div>
                <div className="font-display text-xl font-bold text-white">
                  {siteConfig.phone}
                </div>
              </div>
            </a>

            <a
              href={`mailto:${siteConfig.email}`}
              className="mystory-bracket-left p-6 flex items-center gap-5 group block"
            >
              <span className="w-14 h-14 rounded-full bg-[#191919] border border-white/10 group-hover:bg-[#e40a2d] text-[#e40a2d] group-hover:text-white flex items-center justify-center shrink-0 transition-all">
                <Mail className="w-5 h-5" />
              </span>
              <div>
                <div className="font-display text-xs uppercase tracking-[0.18em] text-[#e40a2d] mb-1">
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
                <div className="font-display text-xs uppercase tracking-[0.18em] text-[#e40a2d] mb-1">
                  OUR LOCATION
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
                <div className="font-display text-xs uppercase tracking-[0.18em] text-[#e40a2d] mb-1">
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

          {/* Right: Full Project Inquiry Form */}
          <Reveal direction="left" className="lg:col-span-7">
            <div className="rounded-[20px] bg-[#141414] border border-white/10 p-6 sm:p-8 shadow-2xl">
              {formSubmitted ? (
                <div className="py-12 flex flex-col items-center text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 flex items-center justify-center text-[#e40a2d]">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="font-display text-3xl font-bold uppercase text-white">
                    Project Inquiry Received!
                  </h3>
                  <p className="text-sm text-[#878c8f] max-w-md leading-relaxed">
                    Thank you,{" "}
                    <strong className="text-white">{formData.name}</strong>.
                    Your project details have been sent directly to Johnry.
                    I&apos;ll review your requirements and respond shortly.
                  </p>
                  <div className="pt-2">
                    <SplitPillButton
                      label="Send Another Message"
                      onClick={() => setFormSubmitted(false)}
                    />
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-display text-xs uppercase tracking-wider text-white mb-2">
                        Your Name <span className="text-[#e40a2d]">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) =>
                          setFormData({ ...formData, name: e.target.value })
                        }
                        placeholder="e.g. Alex Morgan"
                        className="mystory-input px-4 py-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block font-display text-xs uppercase tracking-wider text-white mb-2">
                        Email Address <span className="text-[#e40a2d]">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) =>
                          setFormData({ ...formData, email: e.target.value })
                        }
                        placeholder="alex@company.com"
                        className="mystory-input px-4 py-3 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-display text-xs uppercase tracking-wider text-[#b4b8bb] mb-2">
                        Company / Project Name
                      </label>
                      <input
                        type="text"
                        value={formData.company}
                        onChange={(e) =>
                          setFormData({ ...formData, company: e.target.value })
                        }
                        placeholder="e.g. Acme Studio"
                        className="mystory-input px-4 py-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block font-display text-xs uppercase tracking-wider text-[#b4b8bb] mb-2">
                        Phone / WhatsApp
                      </label>
                      <input
                        type="tel"
                        value={formData.phone}
                        onChange={(e) =>
                          setFormData({ ...formData, phone: e.target.value })
                        }
                        placeholder="+1 (555) 000-0000"
                        className="mystory-input px-4 py-3 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-display text-xs uppercase tracking-wider text-white mb-2.5">
                      What are you looking to build?
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        "Web App",
                        "Website",
                        "SaaS",
                        "E-commerce",
                        "Custom Tool",
                        "Business System",
                        "AI Integration",
                        "Other",
                      ].map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() =>
                            setFormData({ ...formData, projectType: t })
                          }
                          className={`py-2 px-3 rounded-full font-display text-xs uppercase tracking-wider border transition-all cursor-pointer ${
                            formData.projectType === t
                              ? "bg-[#e40a2d] text-white border-[#e40a2d]"
                              : "bg-[#191919] text-[#b4b8bb] border-white/10 hover:text-white hover:border-[#e40a2d]/50"
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-display text-xs uppercase tracking-wider text-[#b4b8bb] mb-2">
                        Estimated Budget (USD)
                      </label>
                      <select
                        value={formData.budget}
                        onChange={(e) =>
                          setFormData({ ...formData, budget: e.target.value })
                        }
                        className="mystory-input px-4 py-3 text-sm"
                      >
                        <option value="Under $2,000">&lt; $2,000</option>
                        <option value="$2,000 - $5,000">$2,000 - $5,000</option>
                        <option value="$5,000 - $10,000">$5,000 - $10,000</option>
                        <option value="$10,000+">$10,000+ (Enterprise)</option>
                        <option value="Flexible / Undecided">
                          Flexible / Undecided
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-display text-xs uppercase tracking-wider text-[#b4b8bb] mb-2">
                        Target Timeline
                      </label>
                      <select
                        value={formData.timeline}
                        onChange={(e) =>
                          setFormData({ ...formData, timeline: e.target.value })
                        }
                        className="mystory-input px-4 py-3 text-sm"
                      >
                        <option value="Urgent (< 2 weeks)">
                          Urgent (&lt; 2 weeks)
                        </option>
                        <option value="1 - 2 Months">1 - 2 Months</option>
                        <option value="2 - 3 Months">2 - 3 Months</option>
                        <option value="Flexible">Flexible / Ongoing</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-display text-xs uppercase tracking-wider text-white mb-2">
                      Tell me about your project{" "}
                      <span className="text-[#e40a2d]">*</span>
                    </label>
                    <textarea
                      required
                      rows={5}
                      value={formData.message}
                      onChange={(e) =>
                        setFormData({ ...formData, message: e.target.value })
                      }
                      placeholder="What is your product goal? What features do you need?"
                      className="mystory-input px-4 py-3 text-sm leading-relaxed resize-none"
                    />
                  </div>

                  <div>
                    <label className="block font-display text-xs uppercase tracking-wider text-[#b4b8bb] mb-2">
                      Reference Website, Figma, or GitHub Link (Optional)
                    </label>
                    <input
                      type="url"
                      value={formData.referenceUrl}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          referenceUrl: e.target.value,
                        })
                      }
                      placeholder="https://figma.com/... or https://example.com"
                      className="mystory-input px-4 py-3 text-sm"
                    />
                  </div>

                  {errorMessage && (
                    <div className="p-4 rounded-xl bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-xs text-white flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-[#e40a2d] shrink-0 mt-0.5" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  <div className="pt-2 flex items-center gap-3">
                    <SplitPillButton
                      type="submit"
                      disabled={isLoading}
                      label={isLoading ? "Sending..." : "Send Message"}
                      size="lg"
                    />
                    {isLoading && (
                      <Loader2 className="w-5 h-5 text-[#e40a2d] animate-spin" />
                    )}
                  </div>
                </form>
              )}
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
