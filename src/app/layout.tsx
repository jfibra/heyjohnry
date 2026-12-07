import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Oswald, Lato, Geist_Mono } from "next/font/google";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PageTransition } from "@/components/mystory/MotionPrimitives";
import {
  CustomCursor,
  ScrollToTopBar,
  QuickChatWidget,
} from "@/components/mystory/FloatingExtras";
import {
  buildNextMetadata,
  buildNextViewport,
  getOrganizationJsonLd,
  getPageStructuredData,
  resolveSeo,
} from "@/lib/mydailykit";
import "./globals.css";

const oswald = Oswald({
  variable: "--font-oswald",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

const lato = Lato({
  variable: "--font-lato",
  subsets: ["latin"],
  weight: ["300", "400", "700", "900"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/");
}

export async function generateViewport(): Promise<Viewport> {
  return buildNextViewport("/");
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const rootSeo = await resolveSeo("/");
  const jsonLdItems = [
    getOrganizationJsonLd(rootSeo),
    ...getPageStructuredData("/", rootSeo),
  ];

  return (
    <html
      lang={rootSeo.locale || "en"}
      className={`${oswald.variable} ${lato.variable} ${geistMono.variable} h-full antialiased dark scroll-smooth`}
    >
      <body className="min-h-full flex flex-col bg-[#0d0d0d] text-[#878c8f] selection:bg-[#e40a2d] selection:text-white relative">
        {/* Google Tag Manager & Google Analytics (gtag / dataLayer) */}
        <Script id="gtm-datalayer-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){window.dataLayer.push(arguments);}
            gtag('js', new Date());
            window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
          `}
        </Script>
        <Script
          id="gtm-5rmg9kqc"
          src="https://www.googletagmanager.com/gtm.js?id=GTM-5RMG9KQC"
          strategy="afterInteractive"
        />
        <Script
          id="gtm-p3d6lcrq"
          src="https://www.googletagmanager.com/gtm.js?id=GTM-P3D6LCRQ"
          strategy="afterInteractive"
        />
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-5RMG9KQC"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-P3D6LCRQ"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        {jsonLdItems.map((schema, idx) => (
          <script
            key={idx}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
          />
        ))}
        <CustomCursor />
        <Navbar />
        <main className="flex-1 relative z-10">
          <PageTransition>{children}</PageTransition>
        </main>
        <Footer />
        <ScrollToTopBar />
        <QuickChatWidget />
      </body>
    </html>
  );
}
