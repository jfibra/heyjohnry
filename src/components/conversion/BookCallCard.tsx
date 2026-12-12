"use client";

import { useState, useSyncExternalStore } from "react";
import { CalendarClock } from "lucide-react";
import { BookCallButton } from "@/components/conversion/BookCallButton";
import { bookingUrl, calendlyEmbedUrl } from "@/lib/booking";

const noop = () => () => {};
/** false on the server and during hydration, true once JavaScript runs. */
const useHydrated = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false
  );

const toggleClass =
  "inline-flex items-center gap-2 font-display text-xs uppercase tracking-wider text-white underline underline-offset-4 decoration-[#e40a2d] hover:text-[#ff4d6a] transition-colors cursor-pointer bg-transparent border-0 p-0";

/**
 * /contact: "Or book a call". The Calendly scheduler is loaded only after
 * "Show available times" is clicked; until then nothing from Calendly loads.
 * Without JavaScript, "Show available times" is a plain link to the booking
 * page, so the card still works.
 */
export function BookCallCard() {
  const url = bookingUrl();
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  if (!url) return null;

  const embed = hydrated ? calendlyEmbedUrl(url, window.location.host) : undefined;

  return (
    <section
      aria-labelledby="book-call-title"
      className="relative overflow-hidden rounded-[20px] bg-[#141414] border border-[#e40a2d]/40 p-6 space-y-4"
    >
      <div aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-[#e40a2d]" />
      <div className="flex items-center gap-4">
        <span className="w-12 h-12 rounded-full bg-[#191919] border border-white/10 text-[#e40a2d] flex items-center justify-center shrink-0">
          <CalendarClock className="w-5 h-5" aria-hidden="true" />
        </span>
        <h3 id="book-call-title" className="font-display text-xl font-bold uppercase text-white">
          Or book a call
        </h3>
      </div>
      <p className="text-sm text-[#b4b8bb] leading-relaxed">
        Prefer to talk it through? Pick a time for a free 30-minute call.
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <BookCallButton placement="contact: book a call card" size="sm" variant="crimson" />
        {embed ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls="book-call-embed"
            onClick={() => setOpen((o) => !o)}
            className={toggleClass}
            data-track={open ? undefined : "book_call"}
            data-track-category="conversion"
            data-track-label="contact: show available times"
          >
            {open ? "Hide available times" : "Show available times"}
          </button>
        ) : (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={toggleClass}
            data-track="book_call"
            data-track-category="conversion"
            data-track-label="contact: show available times"
          >
            Show available times
          </a>
        )}
      </div>
      <div id="book-call-embed" hidden={!open} className="-mx-6 -mb-6 pt-2">
        {open && embed && (
          <iframe
            src={embed}
            title="Available times for a call with Johnry Fibra, on Calendly"
            className="block w-full h-[700px] border-0 bg-white"
          />
        )}
      </div>
    </section>
  );
}
