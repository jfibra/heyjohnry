"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Send, CheckCircle2, Loader2 } from "lucide-react";
import { InquiryErrorNotice, useInquiry } from "@/components/contact/useInquiry";
import { socialLink } from "@/config/social";
import { CONTACT } from "@/lib/contact";
import { WhatsAppLink } from "@/components/contact/WhatsAppLink";

/**
 * The quick inquiry popup above the Quick Message button. Loaded the first
 * time the button is hovered, focused or clicked, then kept mounted so typed
 * text and the sent state survive closing and reopening it.
 */
export default function QuickChatPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const { submit, reset, status, sending, error, honeypotField } = useInquiry("quick_chat");
  const sent = status === "success";

  const send = async () => {
    if (!name.trim() || !email.trim() || !message.trim()) return;
    const ok = await submit({ name, email, message });
    // Only clear the fields once the message is delivered.
    if (ok) {
      setName("");
      setEmail("");
      setMessage("");
    }
  };

  const handleQuickSend = (e: React.FormEvent) => {
    e.preventDefault();
    void send();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.96 }}
          transition={{ duration: 0.25 }}
          className="mb-3 w-[300px] sm:w-[330px] rounded-2xl bg-[#141414] border border-white/12 shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden"
        >
          <div className="bg-[#e40a2d] px-5 py-3.5 flex items-center justify-between text-white">
            <div>
              <div className="font-display text-sm font-bold uppercase tracking-wider">
                Quick Message
              </div>
              <div className="text-[11px] text-white/85">
                Direct to Johnry Fibra
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quick chat"
              className="w-7 h-7 rounded-full bg-black/20 hover:bg-black/35 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5">
            {sent ? (
              <div className="py-6 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-[#e40a2d] mx-auto" />
                <div className="font-display text-lg uppercase text-white">
                  Message Sent!
                </div>
                <p className="text-xs text-[#878c8f]">
                  Thanks for reaching out. I&apos;ll reply within 2–4 hours on business days.
                </p>
                <button
                  type="button"
                  onClick={reset}
                  className="mt-2 text-xs font-display uppercase tracking-wider text-[#f52b47] hover:underline cursor-pointer"
                >
                  Send Another
                </button>
              </div>
            ) : (
              <form onSubmit={handleQuickSend} className="relative space-y-3" data-track-form="quick_chat" aria-busy={sending}>
                {honeypotField}
                <input
                  type="text"
                  required
                  aria-label="Your name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your Name"
                  className="mystory-input px-3.5 py-2.5 text-xs"
                />
                <input
                  type="email"
                  required
                  aria-label="Your email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your Email"
                  className="mystory-input px-3.5 py-2.5 text-xs"
                />
                <textarea
                  required
                  rows={3}
                  aria-label="Your message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell me about your project..."
                  className="mystory-input px-3.5 py-2.5 text-xs resize-none"
                />
                {status === "error" && error && (
                  <InquiryErrorNotice compact error={error} onRetry={() => void send()} fields={{ name, email, message }} />
                )}
                <button
                  type="submit"
                  disabled={sending}
                  className="w-full py-2.5 rounded-full bg-[#e40a2d] hover:bg-[#c50826] text-white font-display text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {sending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{sending ? "Sending..." : "Send Message"}</span>
                </button>
              </form>
            )}
            <p className="mt-3 pt-3 border-t border-white/10 text-[11px] leading-relaxed text-[#b4b8bb]">
              Prefer DMs? Message me on{" "}
              <a href={socialLink("instagram").url} target="_blank" rel="noopener noreferrer me" className="text-white underline underline-offset-2 hover:text-[#e40a2d]">
                Instagram
              </a>
              ,{" "}
              <a href={socialLink("facebook").url} target="_blank" rel="noopener noreferrer me" className="text-white underline underline-offset-2 hover:text-[#e40a2d]">
                Facebook
              </a>{" "}
              or{" "}
              <WhatsAppLink className="text-white underline underline-offset-2 hover:text-[#e40a2d]">WhatsApp ({CONTACT.whatsappNumber})</WhatsAppLink>
              .
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
