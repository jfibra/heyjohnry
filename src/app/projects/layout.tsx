import type { Metadata } from "next";
import { buildNextMetadata } from "@/lib/mydailykit";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/projects", {
    fallback: {
      title: "Projects & Case Studies | HeyJohnry",
      description:
        "Real websites, custom web applications, SaaS tools, and business platforms engineered by Johnry Fibra.",
    },
  });
}

export default function ProjectsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
