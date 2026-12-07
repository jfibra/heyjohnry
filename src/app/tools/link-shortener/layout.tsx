import type { Metadata } from "next";
import { buildNextMetadata } from "@/lib/mydailykit";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/tools/link-shortener", {
    fallback: { title: "Free Link Shortener | HeyJohnry Tools" },
  });
}

export default function ToolLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
