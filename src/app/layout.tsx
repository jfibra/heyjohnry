import type { Metadata } from "next";
import { Oswald, Lato, Geist_Mono, Inter, Space_Grotesk, JetBrains_Mono } from "next/font/google";
import { siteConfig } from "@/data/siteConfig";
import "./globals.css";

const oswald = Oswald({
  variable: "--font-oswald",
  subsets: ["latin"],
  // 300 is unused on the site (variable font: a narrower range is smaller).
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const lato = Lato({
  variable: "--font-lato",
  subsets: ["latin"],
  // 300 is unused on the site; 900 is its own family below.
  weight: ["400", "700"],
  display: "swap",
});

// Lato 900, used only by the tool page headings (font-heavy + font-extrabold).
// A separate family so it is not preloaded on every page: it loads only where
// a heading uses it, and renders with the same 900 face as before.
const latoHeavy = Lato({
  variable: "--font-lato-heavy",
  subsets: ["latin"],
  weight: ["900"],
  display: "swap",
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  // Only used below the fold (code blocks, tool inputs): no need to preload.
  preload: false,
});

// Inter, Space Grotesk and JetBrains Mono are used by HeyJohnry Studio only;
// `preload: false` keeps them off public pages.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  preload: false,
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
  preload: false,
});

// Site-wide SEO metadata lives in `(site)/layout.tsx`; the Studio sets its own.
export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
};

/**
 * Root shell shared by the public website and HeyJohnry Studio. Each area
 * brings its own chrome (navigation, analytics, fonts) through its layout.
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${oswald.variable} ${lato.variable} ${latoHeavy.variable} ${geistMono.variable} ${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} h-full antialiased dark scroll-smooth`}
    >
      <body className="min-h-full flex flex-col bg-[#0d0d0d] text-[#878c8f] selection:bg-[#e40a2d] selection:text-white relative">
        {children}
      </body>
    </html>
  );
}
