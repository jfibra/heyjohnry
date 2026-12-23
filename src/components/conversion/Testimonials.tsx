import Image from "next/image";
import { ArrowUpRight, Quote, Star } from "lucide-react";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/mystory/MotionPrimitives";
import { SectionTitle } from "@/components/ui/SectionTitle";

/** A testimonial ready to show (TODO-JOHNRY entries are filtered out upstream). */
export interface ShownTestimonial {
  id: string;
  name: string;
  role: string | null;
  company: string | null;
  quote: string;
  photo: string | null;
  link: string | null;
  rating: number | null;
}

/**
 * "What clients say" cards. Renders nothing when there are no testimonials,
 * so the section stays hidden until real quotes exist. No hooks: usable from
 * server pages and from HomeClient.
 */
export function TestimonialsSection({
  items,
  className = "",
}: {
  items: ShownTestimonial[];
  className?: string;
}) {
  if (items.length === 0) return null;
  return (
    <section className={`relative py-20 sm:py-28 bg-[#0d0d0d] border-b border-white/8 ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal className="mb-14">
          <SectionTitle eyebrow="TESTIMONIALS" title="WHAT CLIENTS SAY" align="center" />
        </Reveal>

        <StaggerGroup className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {items.map((item) => (
            <StaggerItem key={item.id}>
              <figure className="mystory-card p-7 h-full flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <Quote className="w-8 h-8 text-[#e40a2d]" aria-hidden="true" />
                    {item.rating ? (
                      <div className="flex items-center gap-0.5" role="img" aria-label={`Rated ${item.rating} out of 5`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            aria-hidden="true"
                            className={`w-4 h-4 ${
                              n <= (item.rating ?? 0) ? "text-[#e40a2d] fill-[#e40a2d]" : "text-white/20"
                            }`}
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <blockquote className="text-sm sm:text-base text-[#b4b8bb] leading-relaxed whitespace-pre-line">
                    &ldquo;{item.quote}&rdquo;
                  </blockquote>
                </div>
                <figcaption className="flex items-center gap-3 pt-4 border-t border-white/8">
                  {item.photo ? (
                    <Image
                      src={item.photo}
                      alt={item.company ? `${item.name}, ${item.company}` : item.name}
                      width={44}
                      height={44}
                      className="w-11 h-11 rounded-full object-cover border border-white/10"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="w-11 h-11 rounded-full bg-[#191919] border border-white/10 text-[#e40a2d] font-display font-bold flex items-center justify-center shrink-0"
                    >
                      {item.name.trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-sm font-bold uppercase tracking-wider text-white truncate">
                      {item.name}
                    </div>
                    {(item.role || item.company) && (
                      <div className="text-xs text-[#878c8f] truncate">
                        {[item.role, item.company].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </div>
                  {item.link && (
                    <a
                      href={item.link}
                      {...(item.link.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                      aria-label={`More about ${item.company || item.name}`}
                      className="w-9 h-9 shrink-0 rounded-full border border-white/12 hover:border-[#e40a2d] text-[#e40a2d] flex items-center justify-center transition-colors"
                    >
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                  )}
                </figcaption>
              </figure>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>
    </section>
  );
}

/**
 * One testimonial as a compact card, for next to the contact forms. Renders
 * nothing until there is a real quote (the first one shown, so Studio's
 * order decides which).
 */
export function TestimonialQuote({ item, className = "" }: { item?: ShownTestimonial; className?: string }) {
  if (!item) return null;
  const credit = [item.role, item.company].filter(Boolean).join(" · ");
  return (
    <figure className={`p-5 rounded-2xl bg-[#141414] border border-white/10 space-y-3 ${className}`}>
      <Quote className="w-6 h-6 text-[#e40a2d]" aria-hidden="true" />
      <blockquote className="text-sm text-[#b4b8bb] leading-relaxed whitespace-pre-line line-clamp-6">
        &ldquo;{item.quote}&rdquo;
      </blockquote>
      <figcaption className="text-xs">
        <span className="font-display font-bold uppercase tracking-wider text-white">{item.name}</span>
        {credit && <span className="text-[#878c8f]"> · {credit}</span>}
      </figcaption>
    </figure>
  );
}
