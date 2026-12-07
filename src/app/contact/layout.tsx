import type { Metadata } from "next";
import { buildNextMetadata } from "@/lib/mydailykit";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/contact", {
    fallback: {
      title: "Contact Johnry Fibra | HeyJohnry",
      description:
        "Start a project inquiry or connect directly with Johnry Fibra for full-stack web applications, SaaS builds, and custom tools.",
    },
  });
}

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
