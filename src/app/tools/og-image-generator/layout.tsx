import type { Metadata } from "next";
import { buildNextMetadata } from "@/lib/mydailykit";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/tools/og-image-generator", {
    fallback: { title: "OG Social Image Generator | HeyJohnry Tools" },
  });
}

export default function ToolLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
