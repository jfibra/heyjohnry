import { engagements } from "@/data/engagements";
import type { LandingFaq, SharedFaq } from "@/data/servicePages";
import { filled } from "@/lib/todo";
import { communicationFaq, handoffFaq, maintenanceFaq } from "./process-faqs";

/**
 * The FAQ a landing page shows (and puts in its FAQPage JSON-LD): its own
 * questions plus shared ones, leaving out every question whose answer is
 * still a TODO-JOHNRY placeholder.
 */
export function resolveLandingFaqs(items: (LandingFaq | SharedFaq)[]): LandingFaq[] {
  const out: LandingFaq[] = [];
  for (const item of items) {
    const faq = resolve(item);
    if (faq && filled(faq.a)) out.push(faq);
  }
  return out;
}

function resolve(item: LandingFaq | SharedFaq): LandingFaq | null {
  if (item === "communication") return communicationFaq();
  if (item === "handoff") return handoffFaq();
  if (item === "maintenance") return maintenanceFaq();
  if ("price" in item) {
    const pkg = engagements.find((e) => e.id === item.price);
    const price = filled(pkg?.fromPrice);
    if (!pkg || !price) return null;
    return {
      q: item.q,
      a: `The ${pkg.title} package starts at ${price}. The final price depends on the scope; tell me about your project and I'll reply with questions or next steps.`,
    };
  }
  if ("timeline" in item) {
    const pkg = engagements.find((e) => e.id === item.timeline);
    const timeline = filled(pkg?.timeline);
    if (!pkg || !timeline) return null;
    return {
      q: item.q,
      a: `A typical ${pkg.title} project takes ${timeline}. Your exact schedule depends on the scope and is set in your quote.`,
    };
  }
  return item;
}
