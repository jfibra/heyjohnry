import type { AuditFacts } from "../facts.ts";
import type { Check } from "../types.ts";
import { make } from "./shared.ts";

/** Zoom is blocked when user-scalable=no/0 or maximum-scale is under 2. */
export function zoomBlocked(viewport: string): boolean {
  const v = viewport.toLowerCase().replace(/\s+/g, "");
  if (/user-scalable=(no|0)(,|;|$)/.test(v)) return true;
  const m = /maximum-scale=([\d.]+)/.exec(v);
  return !!m && Number(m[1]) < 2;
}

export function mobileChecks(f: AuditFacts): Check[] {
  const out: Check[] = [];
  const viewport = f.page.viewport;
  const deviceWidth = !!viewport && /width\s*=\s*device-width/i.test(viewport);

  out.push(
    make("mobile.viewport", "mobile", 5, "Mobile viewport tag", {
      status: deviceWidth ? "pass" : "critical",
      found: viewport ? `<meta name="viewport" content="${viewport}">.` : "No viewport meta tag.",
      why: "Without it, phones show a shrunken desktop page that people have to pinch to read.",
      fix: ['Add <meta name="viewport" content="width=device-width, initial-scale=1"> to the <head>.'],
      platforms: { wordpress: "Every modern theme includes it; if it's missing, switch to a responsive theme." },
    }),
  );

  if (viewport) {
    const blocked = zoomBlocked(viewport);
    out.push(
      make("mobile.zoom", "mobile", 2, "Zooming on phones", {
        status: blocked ? "warning" : "pass",
        found: blocked ? "The viewport tag stops people from zooming (user-scalable=no or a low maximum-scale)." : "Zooming isn't blocked.",
        why: "People with weaker eyesight zoom in to read; blocking it fails accessibility guidelines.",
        fix: ["Remove user-scalable=no and maximum-scale from the viewport tag."],
      }),
    );
  }

  const icons = [f.page.appleTouchIcon ? "apple-touch-icon" : null, f.page.manifest ? "web app manifest" : null].filter(Boolean);
  out.push(
    make("mobile.home_screen", "mobile", 1, "Home screen icon and web app manifest", {
      status: icons.length === 2 ? "pass" : "warning",
      found: icons.length === 2 ? "Both an apple-touch-icon and a manifest are linked." : icons.length === 1 ? `Found the ${icons[0]}, but not the ${icons[0] === "apple-touch-icon" ? "web app manifest" : "apple-touch-icon"}.` : "No apple-touch-icon or web app manifest.",
      why: "They give your site a proper icon when someone saves it to their phone's home screen.",
      fix: [
        'Add a 180 × 180 PNG with <link rel="apple-touch-icon" href="/apple-touch-icon.png">.',
        'Add a site.webmanifest with your name and icons, linked with <link rel="manifest">. Our favicon generator makes both: /tools/favicon-generator.',
      ],
      platforms: { wordpress: "Setting a Site Icon (Appearance → Customize → Site Identity) adds the apple-touch-icon." },
    }),
  );

  const m = f.pagespeed?.mobile;
  if (m) {
    if (m.pageWidth !== null && m.viewportWidth !== null) {
      const overflow = m.pageWidth > m.viewportWidth + 1;
      out.push(
        make("mobile.horizontal_scroll", "mobile", 3, "Sideways scrolling on phones", {
          status: overflow ? "critical" : "pass",
          found: overflow
            ? `On a ${m.viewportWidth} px wide phone screen the page is ${m.pageWidth} px wide, so it scrolls sideways.`
            : `The page fits a ${m.viewportWidth} px wide phone screen (Google's test phone).`,
          why: "When content is wider than the screen, visitors have to scroll sideways and things get cut off.",
          fix: [
            "Find the element that's too wide (often a table, image, embed or fixed-width section) and give it max-width: 100%.",
            "Let long tables scroll inside their own box (overflow-x: auto).",
          ],
        }),
      );
    }
    if (m.targetSizeOk !== null) {
      out.push(
        make("mobile.tap_targets", "mobile", 2, "Tap target size", {
          status: m.targetSizeOk ? "pass" : "warning",
          found: m.targetSizeOk ? "Links and buttons are big enough and spaced apart (Google's test)." : "Some links or buttons are too small or too close together (Google's test).",
          why: "Small, crowded links make people tap the wrong thing on a phone.",
          fix: ["Make buttons and links at least 24 × 24 pixels (48 × 48 is better) with space between them."],
        }),
      );
    }
    if (m.viewportOk === false && deviceWidth) {
      out.push(
        make("mobile.lighthouse_viewport", "mobile", 1, "Google's mobile viewport test", {
          status: "warning",
          found: "Google's test flagged the viewport settings.",
          why: "A correct viewport lets phones lay the page out at their own width.",
          fix: ['Use exactly <meta name="viewport" content="width=device-width, initial-scale=1">.'],
        }),
      );
    }
  }
  return out;
}
