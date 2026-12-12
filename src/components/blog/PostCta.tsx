import { SplitPillButton } from "@/components/ui/SplitPillButton";
import { BookCallButton } from "@/components/conversion/BookCallButton";

/** Project call-to-action shown after every blog post. */
export function PostCta() {
  return (
    <section
      aria-labelledby="post-cta-title"
      className="relative overflow-hidden rounded-[20px] border border-[#e40a2d]/40 bg-[#191919] p-6 sm:p-10"
    >
      <div aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-[#e40a2d]" />
      <div className="space-y-4">
        <div className="font-display text-[11px] uppercase tracking-[0.2em] text-[#ff4d6a]">Work with me</div>
        <h2 id="post-cta-title" className="font-display text-2xl sm:text-3xl font-bold uppercase text-white leading-tight">
          Have a project like this? Let&apos;s talk
        </h2>
        <p className="text-sm sm:text-base text-[#b4b8bb] max-w-2xl">
          Tell me what you&apos;re building and where it&apos;s stuck. I reply within a few hours on business days with
          next steps and honest advice, even if I&apos;m not the right fit.
        </p>
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <SplitPillButton label="Start a project" href="/contact" />
          <BookCallButton placement="blog post cta" />
        </div>
      </div>
    </section>
  );
}
