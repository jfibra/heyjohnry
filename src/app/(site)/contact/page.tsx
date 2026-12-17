import ContactClient from "./ContactClient";
import { getShownTestimonials } from "@/lib/content/testimonials";
import { TestimonialQuote } from "@/components/conversion/Testimonials";
import { VerifiedElsewhere } from "@/components/conversion/VerifiedElsewhere";
import { requireSeo } from "@/data/seoKeywords";
import { IntroVideoSection } from "@/components/video/IntroVideoSection";
import { ServiceLinks } from "@/components/services/ServiceLinks";

/**
 * /contact: the inquiry form and contact details (ContactClient), with a
 * client quote and the "Verified elsewhere" row under the details. Both are
 * rendered here on the server and hide themselves until they have real
 * content. The intro video and links to the service pages go under the form.
 * Metadata and JSON-LD come from layout.tsx.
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
      below={
        <>
          <IntroVideoSection placement="contact" eyebrow="MEET ME FIRST" className="pt-6" />
          <ServiceLinks
            heading="Not sure what you need yet?"
            text="These pages explain what each kind of project includes and how it runs."
            routes={["/web-developer-cebu", "/hire-filipino-web-developer", "/services/nextjs-development", "/services/saas-mvp-development"]}
            className="pt-6"
          />
        </>
      }
    />
  );
}
