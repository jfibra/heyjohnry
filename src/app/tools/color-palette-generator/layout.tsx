import type { Metadata } from "next";
import { buildNextMetadata } from "@/lib/mydailykit";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/tools/color-palette-generator", {
    fallback: { title: "Color Palette Generator | HeyJohnry Tools" },
  });
}

export default function ToolLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
