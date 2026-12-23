import Link from "next/link";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Reveal } from "@/components/mystory/MotionPrimitives";
import { BookCallButton } from "@/components/conversion/BookCallButton";
import { IntroVideo } from "./IntroVideo";

/**
 * Centered title, the click-to-play intro video (src/data/introVideo.ts) and,
 * with `bookCall`, the "Book a free 30-min call" button under it. Callers
 * give the outer spacing through `className`.
 */
export function IntroVideoSection({
  placement,
  eyebrow = "INTRO VIDEO",
  title = "A QUICK HELLO",
  description = "Who I am, what I build and the stack I use, in a minute and a half.",
  bookCall = false,
  className = "",
}: {
  /** Event label for video plays and the call button, e.g. "home". */
  placement: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  bookCall?: boolean;
  className?: string;
}) {
  return (
    <section className={className}>
      <div className="max-w-4xl mx-auto">
        <Reveal>
          <SectionTitle align="center" eyebrow={eyebrow} title={title} description={description} />
        </Reveal>
        <Reveal className="mt-10 sm:mt-12">
          <IntroVideo placement={placement} />
        </Reveal>
        <div className="mt-4 flex justify-center">
          <Link
            href="/about/intro-video"
            className="text-xs font-display uppercase tracking-wider text-[#b4b8bb] hover:text-[#e40a2d] transition-colors"
          >
            Open dedicated video watch page →
          </Link>
        </div>
        {bookCall && (
          <div className="mt-6 flex justify-center">
            <BookCallButton placement={`${placement}: video`} />
          </div>
        )}
      </div>
    </section>
  );
}
