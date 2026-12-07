import type { Metadata } from "next";
import { buildNextMetadata } from "@/lib/mydailykit";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/tools/qr-code-generator", {
    fallback: { title: "Free QR Code Generator | HeyJohnry Tools" },
  });
}

export default function ToolLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
