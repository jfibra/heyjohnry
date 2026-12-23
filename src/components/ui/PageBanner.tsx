import React from "react";
import Link from "next/link";
import { getImageProps } from "next/image";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface PageBannerProps {
  title: string;
  subtitle?: string;
  breadcrumbs: BreadcrumbItem[];
  /** Backdrop photo; pass null for the plain brand background (noise + red glow). */
  backgroundImage?: string | null;
  /** Use "div" when the page renders its own <h1> (e.g. a blog article title). */
  titleAs?: "h1" | "div";
}

function toCssImageSet(srcSet = "", fallbackSrc = ""): string | undefined {
  if (!srcSet) return fallbackSrc ? `url("${fallbackSrc}")` : undefined;
  const parts = srcSet
    .split(", ")
    .map((entry) => {
      const [url, descriptor] = entry.split(" ");
      return descriptor ? `url("${url}") ${descriptor}` : `url("${url}")`;
    })
    .join(", ");
  return `image-set(${parts})`;
}

/**
 * Banner at the top of inner pages. A server component: the entrance
 * animation is the CSS .rise-in class (globals.css), so the title is painted
 * with the HTML instead of after hydration, and the banner adds no client JS.
 *
 * The decorative backdrop is rendered as a CSS background (via Next.js
 * getImageProps + image-set for AVIF/WebP optimization) instead of an <img>,
 * so crawlers like Bing never flag an empty alt attribute on decorative art.
 */
export function PageBanner({
  title,
  subtitle,
  breadcrumbs,
  backgroundImage = "/864869683_1105405352340465_1137373300181445207_n.jpg",
  titleAs = "h1",
}: PageBannerProps) {
  const Title = titleAs;

  let backdropCss: string | undefined;
  if (backgroundImage) {
    const {
      props: { src, srcSet },
    } = getImageProps({
      src: backgroundImage,
      alt: "",
      width: 960,
      height: 540,
      quality: 50,
    });
    backdropCss = toCssImageSet(srcSet, src);
  }

  return (
    <section className="relative overflow-hidden bg-[#0d0d0d] border-b border-white/10 pt-16 pb-16 sm:pt-24 sm:pb-24">
      {/* Subtle Editorial Photo Backdrop (CSS background, AVIF/WebP via Next image optimizer) */}
      {backdropCss && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none select-none"
        >
          <div
            className="absolute inset-0 bg-cover bg-center opacity-22 grayscale-[30%]"
            style={{ backgroundImage: backdropCss }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0d0d0d]/85 via-[#0d0d0d]/75 to-[#0d0d0d]" />
        </div>
      )}

      {/* Noise & Crimson top-right radial glow */}
      <div className="absolute inset-0 mystory-noise pointer-events-none" />
      <div className="absolute inset-0 crimson-glow-tr pointer-events-none" />
      <div
        className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full pointer-events-none"
        style={{
          background:
            "radial-gradient(circle, rgba(228,10,45,0.16) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <Title className="rise-in font-display text-4xl sm:text-5xl lg:text-6xl font-bold uppercase tracking-tight text-white leading-tight drop-shadow-[0_4px_20px_rgba(0,0,0,0.6)]">
          {title}
        </Title>

        {subtitle && (
          <p
            className="rise-in mt-4 text-sm sm:text-base text-[#b4b8bb] max-w-2xl mx-auto"
            style={
              { "--rise-from": "16px", animationDelay: "80ms" } as React.CSSProperties
            }
          >
            {subtitle}
          </p>
        )}

        <nav
          aria-label="Breadcrumb"
          className="rise-in mt-6 inline-flex flex-wrap items-center justify-center gap-3 px-5 py-2 rounded-full bg-[#0d0d0d]/75 border border-white/10 backdrop-blur-md text-sm font-medium"
          style={
            { "--rise-from": "14px", animationDelay: "140ms" } as React.CSSProperties
          }
        >
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={crumb.label}>
                {idx > 0 && (
                  <span className="text-[#e40a2d] font-bold select-none">|</span>
                )}
                {crumb.href && !isLast ? (
                  <Link
                    href={crumb.href}
                    className="text-white hover:text-[#e40a2d] transition-colors"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-[#e40a2d] font-semibold">
                    {crumb.label}
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </div>
    </section>
  );
}
