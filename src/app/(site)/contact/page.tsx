import ContactClient from "./ContactClient";
import { getShownTestimonials } from "@/lib/content/testimonials";
import { TestimonialQuote } from "@/components/conversion/Testimonials";
import { VerifiedElsewhere } from "@/components/conversion/VerifiedElsewhere";
import { requireSeo } from "@/data/seoKeywords";
import { IntroVideoSection } from "@/components/video/IntroVideoSection";

/**
 * /contact: the inquiry form and contact details (ContactClient), with a
 * client quote and the "Verified elsewhere" row under the details. Both are
 * rendered here on the server and hide themselves until they have real
 * content. The intro video goes under the form. Metadata and JSON-LD come
 * from layout.tsx.
 */
export default async function ContactPage() {
  const testimonials = await getShownTestimonials();
  return (
    <ContactClient
      heading={requireSeo("/contact").h1}
      intro={requireSeo("/contact").intro}
      aside={
        <>
          <TestimonialQuote item={testimonials[0]} />
          <VerifiedElsewhere />
        </>
      }
      video={<IntroVideoSection placement="contact" eyebrow="MEET ME FIRST" className="pt-6" />}
    />
  );
}
