import type { Metadata } from "next";
import { buildNextMetadata } from "@/lib/mydailykit";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/tools", {
    fallback: {
      title: "Free Web & Developer Tools | HeyJohnry",
      description:
        "A curated suite of 10 fast, privacy-first web utilities including QR Code Generator, Link Shortener, JSON Formatter, and Image Compressor.",
    },
  });
}

export default function ToolsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
