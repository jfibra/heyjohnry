import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Clock } from "lucide-react";
import { engagements } from "@/data/engagements";
import { filled } from "@/lib/todo";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/mystory/MotionPrimitives";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { TrustStrip } from "./TrustStrip";

/**
 * "Typical engagements": three packages, each opening /contact with its
 * project type preselected. Prices and timelines that are still TODO-JOHNRY
 * show neutral copy instead.
 */
export function Engagements({
  eyebrow = "TYPICAL ENGAGEMENTS",
  title = "WEB DEVELOPMENT SERVICES & ENGAGEMENTS",
  description = "Every project gets a written scope and a quote before any work starts.",
  className = "",
}: {
  eyebrow?: string;
  title?: string;
  description?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <Reveal className="mb-12">
        <SectionTitle eyebrow={eyebrow} title={title} description={description} align="center" />
      </Reveal>

      <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {engagements.map((pkg) => {
          const price = filled(pkg.fromPrice);
          const timeline = filled(pkg.timeline);
          return (
            <StaggerItem key={pkg.id}>
              <article className="mystory-card p-7 h-full flex flex-col gap-6">
                <div className="space-y-3">
                  <h3 className="font-display text-2xl font-bold uppercase text-white">{pkg.title}</h3>
                  <p className="text-sm text-[#878c8f] leading-relaxed">{pkg.summary}</p>
                </div>

                <div className="space-y-2 pb-5 border-b border-white/8">
                  <div className="font-display text-xl font-bold uppercase text-white">
                    {price ? (
                      <>
                        <span className="text-xs text-[#878c8f] tracking-[0.14em] mr-1.5">From</span>
                        {price}
                      </>
                    ) : (
                      <span className="text-base">Quote after a short call</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#b4b8bb]">
                    <Clock className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
                    <span>{timeline ? `Typical timeline: ${timeline}` : "Timeline set in your quote"}</span>
                  </div>
                </div>

                <ul className="space-y-2.5 flex-1">
                  {pkg.includes
                    .filter((item) => filled(item))
                    .map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-[#b4b8bb]">
                        <CheckCircle2 className="w-4 h-4 text-[#e40a2d] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                </ul>

                <Link
                  href={`/contact?type=${encodeURIComponent(pkg.projectType)}`}
                  className="inline-flex items-center justify-center gap-2 w-full py-3 px-5 rounded-full bg-[#e40a2d] hover:bg-white hover:text-[#0d0d0d] text-white font-display text-xs font-semibold uppercase tracking-[0.14em] transition-colors"
                >
                  <span>{pkg.cta}</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </article>
            </StaggerItem>
          );
        })}
      </StaggerGroup>

      <TrustStrip className="mt-10" />
    </div>
  );
}
