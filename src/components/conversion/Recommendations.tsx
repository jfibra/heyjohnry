import { Quote } from "lucide-react";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/mystory/MotionPrimitives";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { LinkedinIcon } from "@/components/ui/Icons";
import {
  LINKEDIN_RECOMMENDATION_COUNT,
  LINKEDIN_RECOMMENDATIONS_URL,
  initialsOf,
  recommendations,
  type Recommendation,
} from "@/data/testimonials";

/**
 * LinkedIn recommendations from colleagues (src/data/testimonials.ts), always
 * labelled as such and linked to the source. Plain visible text only: no
 * Review, AggregateRating or star-rating structured data, because Google
 * treats self-hosted reviews of your own business as self-serving.
 * No hooks, so these render from server pages and from HomeClient.
 */

const external = { target: "_blank", rel: "noopener noreferrer" } as const;
const EYEBROW = "Recommendations from LinkedIn";
const TITLE = "What people I've worked with say";

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="w-11 h-11 rounded-full bg-[#191919] border border-white/10 text-[#e40a2d] font-display text-sm font-bold tracking-wider flex items-center justify-center shrink-0"
    >
      {initialsOf(name)}
    </span>
  );
}

function Credit({ item, className = "" }: { item: Recommendation; className?: string }) {
  return (
    <figcaption className={`flex items-start gap-3 ${className}`}>
      <Avatar name={item.name} />
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="font-display text-sm font-bold uppercase tracking-wider text-white">{item.name}</div>
        <div className="text-xs text-[#b4b8bb]">{item.role}</div>
        <div className="text-xs text-[#878c8f]">
          {item.relationship} · <time dateTime={item.dateIso}>{item.date}</time>
        </div>
      </div>
      <LinkedinIcon className="w-4 h-4 mt-0.5 shrink-0 text-[#b4b8bb]" />
      <span className="sr-only">Recommendation on LinkedIn</span>
    </figcaption>
  );
}

/** "Read all 5 on LinkedIn →", opening the recommendations in a new tab. */
export function ReadAllOnLinkedIn({ className = "" }: { className?: string }) {
  return (
    <a
      href={LINKEDIN_RECOMMENDATIONS_URL}
      {...external}
      className={`inline-flex items-center gap-2 font-display text-xs sm:text-sm uppercase tracking-wider text-white underline underline-offset-4 decoration-[#e40a2d] hover:text-[#ff4d6a] transition-colors ${className}`}
    >
      Read all {LINKEDIN_RECOMMENDATION_COUNT} on LinkedIn <span aria-hidden="true">→</span>
    </a>
  );
}

/** "Recommended by 5 colleagues on LinkedIn", for next to the main calls to action. */
export function RecommendedByLine({ align = "left", className = "" }: { align?: "left" | "center" | "right"; className?: string }) {
  const alignClass = align === "center" ? "text-center" : align === "right" ? "text-right" : "text-left";
  return (
    <p className={`text-xs sm:text-sm ${alignClass} ${className}`}>
      <a
        href={LINKEDIN_RECOMMENDATIONS_URL}
        {...external}
        className="inline-flex items-center gap-2 text-[#b4b8bb] hover:text-white underline-offset-4 hover:underline transition-colors"
      >
        <LinkedinIcon className="w-4 h-4 shrink-0 text-[#e40a2d]" />
        Recommended by {LINKEDIN_RECOMMENDATION_COUNT} colleagues on LinkedIn
      </a>
    </p>
  );
}

/** The recommendation cards: homepage, /projects and the service pages. */
export function RecommendationsSection({ className = "" }: { className?: string }) {
  if (recommendations.length === 0) return null;
  return (
    <section className={`relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8 ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal className="mb-14">
          <SectionTitle eyebrow={EYEBROW} title={TITLE} align="center" />
        </Reveal>

        <StaggerGroup className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {recommendations.map((item) => (
            <StaggerItem key={item.id}>
              <figure className="mystory-card p-7 h-full flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <Quote className="w-8 h-8 text-[#e40a2d]" aria-hidden="true" />
                  <blockquote className="text-sm sm:text-base text-[#b4b8bb] leading-relaxed">
                    &ldquo;{item.quote}&rdquo;
                  </blockquote>
                </div>
                <Credit item={item} className="pt-4 border-t border-white/8" />
              </figure>
            </StaggerItem>
          ))}
        </StaggerGroup>

        <div className="mt-10 text-center">
          <ReadAllOnLinkedIn />
        </div>
      </div>
    </section>
  );
}

/** /about: the first recommendation's longer passage as a featured block. */
export function FeaturedRecommendation({ className = "" }: { className?: string }) {
  const item = recommendations.find((r) => r.longQuote);
  if (!item?.longQuote) return null;
  return (
    <section className={className}>
      <Reveal className="mb-12">
        <SectionTitle eyebrow={EYEBROW} title={TITLE} />
      </Reveal>
      <Reveal>
        <div className="mystory-bracket-left p-8 sm:p-12 space-y-8">
          <figure className="space-y-8">
            <Quote className="w-10 h-10 text-[#e40a2d]" aria-hidden="true" />
            <blockquote className="text-lg sm:text-2xl leading-relaxed text-white max-w-4xl">
              &ldquo;{item.longQuote}&rdquo;
            </blockquote>
            <Credit item={item} className="max-w-md" />
          </figure>
          <ReadAllOnLinkedIn />
        </div>
      </Reveal>
    </section>
  );
}
