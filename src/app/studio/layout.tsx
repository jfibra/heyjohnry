import type { Metadata, Viewport } from "next";
import "./studio.css";

export const metadata: Metadata = {
  title: { template: "%s · HeyJohnry Studio", default: "HeyJohnry Studio" },
  description: "Private developer command center for HeyJohnry.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "same-origin",
};

export const viewport: Viewport = {
  themeColor: "#0f0f12",
  colorScheme: "light",
};

/** Private Studio: no public-site chrome, no tag manager, no visitor analytics. */
export default function StudioRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="studio-root flex min-h-screen flex-1 flex-col">{children}</div>;
}
