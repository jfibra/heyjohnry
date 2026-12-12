import { engagements } from "@/data/engagements";
import { processFaqAnswers } from "@/data/faqs";
import { filled } from "@/lib/todo";

export interface FaqItem {
  q: string;
  a: string;
}

/** "A, B and C". */
function joinList(parts: string[]): string {
  return parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** Handover question, while its answer is filled in (src/data/faqs.ts). */
export function handoffFaq(): FaqItem | null {
  const handoff = filled(processFaqAnswers.handoff);
  return handoff ? { q: "What do I get when the project is handed over?", a: handoff } : null;
}

/** After-launch question, while its answer is filled in (src/data/faqs.ts). */
export function maintenanceFaq(): FaqItem | null {
  const maintenance = filled(processFaqAnswers.maintenance);
  return maintenance ? { q: "What happens after launch?", a: maintenance } : null;
}

/** Channels and reply time are the ones already stated on /contact and in the lead emails. */
export function communicationFaq(): FaqItem {
  const cadence = filled(processFaqAnswers.updateCadence);
  return {
    q: cadence ? "How will we communicate, and how often?" : "How will we communicate?",
    a: `By email, phone or WhatsApp, whichever suits you. I reply within 2–4 hours on business days (Philippine time).${cadence ? ` ${cadence}` : ""}`,
  };
}

/**
 * The process questions shown under the Studio FAQs on the homepage: cost,
 * timeline, handoff, maintenance and communication. A question is left out
 * while the facts behind it are still TODO-JOHNRY (prices and timelines in
 * src/data/engagements.ts, answers in src/data/faqs.ts), so nothing
 * placeholder-like is ever shown.
 */
export function processFaqs(): FaqItem[] {
  const out: FaqItem[] = [];

  const prices = engagements.flatMap((e) => {
    const price = filled(e.fromPrice);
    return price ? [`${e.title} from ${price}`] : [];
  });
  if (prices.length > 0) {
    out.push({
      q: "How much does a project cost?",
      a: `Starting prices: ${joinList(prices)}. The final price depends on the scope; tell me about your project and I'll reply with questions or next steps.`,
    });
  }

  const timelines = engagements.flatMap((e) => {
    const timeline = filled(e.timeline);
    return timeline ? [`${e.title}: ${timeline}`] : [];
  });
  if (timelines.length > 0) {
    out.push({
      q: "How long does a project take?",
      a: `Typical timelines: ${timelines.join("; ")}. Your exact schedule depends on the scope and is set in your quote.`,
    });
  }

  const handoff = handoffFaq();
  if (handoff) out.push(handoff);

  const maintenance = maintenanceFaq();
  if (maintenance) out.push(maintenance);

  out.push(communicationFaq());

  return out;
}

/** Studio FAQs first, then the process questions they don't already cover. */
export function withProcessFaqs(studio: FaqItem[]): FaqItem[] {
  const asked = new Set(studio.map((f) => f.q.trim().toLowerCase()));
  return [...studio, ...processFaqs().filter((f) => !asked.has(f.q.trim().toLowerCase()))];
}
