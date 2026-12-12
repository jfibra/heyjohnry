import type { Metadata } from "next";
import { ServiceLanding } from "@/components/services/ServiceLanding";
import { buildNextMetadata } from "@/lib/mydailykit";

const ROUTE = "/services/saas-mvp-development";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

/** Landing page: content in src/data/servicePages.ts, SEO in src/data/seoKeywords.ts. */
export default function Page() {
  return <ServiceLanding route={ROUTE} />;
}
