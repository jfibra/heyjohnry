import type { Metadata } from "next";
import { buildNextMetadata } from "@/lib/mydailykit";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/tools/image-compressor", {
    fallback: { title: "Free Browser Image Compressor | HeyJohnry Tools" },
  });
}

export default function ToolLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
