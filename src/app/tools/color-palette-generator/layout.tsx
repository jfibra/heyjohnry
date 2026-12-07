import type { Metadata } from "next";
import { buildNextMetadata } from "@/lib/mydailykit";
import { PageJsonLd } from "@/components/seo/PageJsonLd";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/tools/color-palette-generator");
}

export default function ToolLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <PageJsonLd path="/tools/color-palette-generator" />
      {children}
    </>
  );
}
