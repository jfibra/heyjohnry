import type { Metadata } from "next";
import { PageBanner } from "@/components/ui/PageBanner";
import { getPublicSettings } from "@/lib/content/public";
import { buildNextMetadata } from "@/lib/mydailykit";
import { siteConfig } from "@/data/siteConfig";
import { CLICK_RETENTION_DAYS } from "@/config/link-shortener";
import { AnalyticsPreference } from "./AnalyticsPreference";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/privacy", {
    fallback: {
      title: "Privacy & Analytics | HeyJohnry",
      description: "What heyjohnry.com collects, why, how long it is kept, and how to opt out.",
    },
  });
}

const H2 = "font-display text-xl sm:text-2xl font-bold uppercase text-white pt-4";

export default async function PrivacyPage() {
  const analytics = await getPublicSettings("analytics");
  const retentionMonths = Math.max(1, Math.round(analytics.raw_retention_days / 30));

  return (
    <div className="bg-[#0d0d0d] min-h-screen">
      <PageBanner
        title="PRIVACY"
        subtitle="What this site collects, why, and how to opt out."
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Privacy" }]}
      />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-6 text-sm sm:text-base leading-relaxed text-[#b4b8bb]">
        <AnalyticsPreference respectGpc={analytics.respect_gpc} />

        <h2 className={H2}>First-party analytics</h2>
        <p>
          To understand which pages and tools are useful, this site records anonymous, first-party usage data on its own
          servers. {analytics.enabled ? "It is currently enabled." : "It is currently disabled."} It does not use tracking
          cookies, advertising identifiers or fingerprinting, and it never stores your IP address. Your analytics choice
          (&ldquo;Allow&rdquo; or &ldquo;Opt out&rdquo;) is kept in your browser and copied into a first-party cookie,
          hj_analytics, that holds only that choice, so the WhatsApp link below can follow it too.
        </p>
        <ul className="list-disc pl-6 space-y-2 marker:text-[#e40a2d]">
          <li>A random visitor ID and session ID kept in your browser&apos;s local storage (delete them any time by clearing site data).</li>
          <li>Pages viewed (without query strings), time on page and scroll depth.</li>
          <li>Clicks on contact links, calls to action, outbound links and tool buttons — never what you type.</li>
          <li>Country and region supplied by the hosting network, device type, browser, operating system, screen size and language.</li>
          <li>The referring website and campaign (UTM) tags, and page-speed measurements (Core Web Vitals).</li>
          <li>Anonymous JavaScript error reports with personal data removed.</li>
        </ul>
        <p>
          The free tools run in your browser. Text you enter, passwords you generate and files you upload are not sent to
          or stored by the analytics system.
        </p>
        <p>
          Detailed records are kept for about {retentionMonths} months and then deleted; only aggregated daily totals are
          kept after that. {analytics.respect_gpc ? "Global Privacy Control and Do Not Track signals are honoured." : ""}
        </p>

        <h2 className={H2}>Contact form</h2>
        <p>
          When you send an inquiry, the details you enter (name, email, optional phone, company, budget, timeline and
          message) are stored so I can reply and manage the project. If you were browsing with analytics enabled, the
          inquiry is linked to that anonymous visit (for example, which page you arrived on). Inquiries are never sold or
          shared for marketing.
        </p>

        <h2 className={H2}>Vercel Web Analytics</h2>
        <p>
          The site is hosted on Vercel and also counts page views with Vercel Web Analytics.{" "}
          {analytics.enabled ? "It is currently enabled." : "It is currently disabled."} It does not use cookies: Vercel
          identifies a visitor by a hash of the incoming request that resets every day, so visits can&apos;t be linked
          across days or to other websites. Each page view records the time, the page address, the referring website,
          approximate location (country, region and city), browser, operating system and device type. Query strings other
          than campaign (UTM) tags are removed before the address is sent.
        </p>
        <p>
          It follows the same choice as the first-party analytics: while analytics is off for your browser
          {analytics.respect_gpc ? " (including through Global Privacy Control or Do Not Track)" : ""}, nothing is sent
          to Vercel Web Analytics.
        </p>

        <h2 className={H2}>Google Analytics</h2>
        <p>
          This site also uses Google Analytics, loaded from Google Tag Manager, which may set Google cookies according to
          Google&apos;s own policies. It follows the same choice as the first-party analytics: while analytics is off for
          your browser{analytics.respect_gpc ? " (including through Global Privacy Control or Do Not Track)" : ""}, nothing
          is sent to Google Analytics, and turning analytics off removes its cookies from this site. You can also block it
          with your browser&apos;s tracking protection or an extension without affecting the site.
        </p>

        <h2 className={H2}>WhatsApp link</h2>
        <p>
          The WhatsApp links on this site go through heyjohnry.com/whatsapp, which forwards you to WhatsApp (wa.me)
          straight away. When your analytics choice on this site allows it, the server then sends Google Analytics one
          whatsapp_click event: the page you clicked from, your country, region and city as supplied by the hosting
          network, your device type and language, and the Google Analytics ID already in your browser&apos;s cookies (or
          a new random one). The prefilled message isn&apos;t sent to Google Analytics, and link previews and bots
          aren&apos;t counted.
        </p>

        <h2 className={H2}>Link shortener</h2>
        <p>
          A short link is stored so it can send people on: its name, destination address, creation date, total clicks,
          safety-check result, number of reports and a private key for its stats page. When someone opens a short link,
          the click is recorded with its date and time, whether it came from the link or its QR code, the referring
          website&apos;s name, the country supplied by the hosting network and the device type (phone, tablet or
          computer). IP addresses and browser details are not stored, click details are deleted after{" "}
          {CLICK_RETENTION_DAYS} days, and link previews and bots aren&apos;t counted.
        </p>
        <p>
          The short link&apos;s redirect page sends one Google Analytics event (the link&apos;s name, whether it came
          from the link or its QR code, and the destination&apos;s domain) only when your analytics choice on this site
          allows it. Destination addresses are checked with Google Web Risk; Google receives the address being checked,
          nothing about you. Reporting a link stores only the reason and the date.
        </p>

        <h2 className={H2}>Website audit</h2>
        <p>
          When you audit a website, the address you typed, the address it ended up at, its domain, the scores and the
          full report are stored so the result can be reused for 24 hours and its share link works. They are deleted
          after 30 days. Nothing about you is stored with an audit: your IP address is used only in the server&apos;s
          memory to limit audits to 5 an hour. To run the audit, the server fetches the page, its robots.txt, its
          sitemap and some of its links and files as HeyJohnryAuditBot, and sends the address to Google Web Risk and,
          for the speed results, to Google PageSpeed Insights; Google receives the address being checked, nothing about
          you.
        </p>
        <p>
          If you ask for the report as a PDF or by email, your email address, the name you give (if any), the audited
          page, its score and whether you ticked the box allowing follow-up are stored as an inquiry, so I can see who
          asked for it. When your analytics choice on this site allows it, the tool also sends events such as
          audit_start and audit_complete with the score range and grade, never the address you checked or your email.
        </p>

        <h2 className={H2}>Email-gated tool results &amp; unlock cookie</h2>
        <p>
          Several free tools on heyjohnry.com show an instant summary or live preview and ask for your email address to
          unlock the full result, download files or email you a copy. What we store depends on the tool group:
        </p>
        <ul className="list-disc pl-6 space-y-2 marker:text-[#e40a2d]">
          <li>
            <strong className="text-white">URL &amp; SEO checkers</strong> (Website Audit, SEO Checker, Speed Test, Meta
            Tag Checker, Broken Link Checker, HTTP Header Checker, Redirect Checker, XML Sitemap Generator, and live
            robots.txt tests): we store your email address, optional name, your consent choices and timestamps, the tool
            used, and the checked URL, domain, score and grade. Full shareable reports are kept for 30 days (marked
            noindex) and then deleted.
          </li>
          <li>
            <strong className="text-white">Generators &amp; converters</strong> (QR Code Generator, Link Shortener, OG
            Image Generator, Favicon Generator, Color Palette Generator, UTM Builder, Schema Markup Generator, and
            robots.txt Generator): we store your email address, optional name, consent choices and timestamps, and the
            tool used (plus the short link&apos;s destination when you create a short link or tracked QR code). We never
            store other text you enter or files you upload.
          </li>
          <li>
            <strong className="text-white">Image tools</strong> (Image Compressor and Image Resizer): all image
            processing runs in your browser. Your images are <strong className="text-white">never uploaded</strong> to
            our servers and <strong className="text-white">never attached</strong> to any email; the email only confirms
            your images are ready in your browser.
          </li>
          <li>
            <strong className="text-white">Text &amp; developer utilities</strong> (JSON Formatter, Base64, URL
            Encoder/Decoder, Regex Tester, Unix Timestamp, UUID Generator, Word Counter and SERP Preview): results stay
            free on the page with an optional &ldquo;Email me this result&rdquo; box. We automatically scan optional
            email requests for secrets (API keys, private keys, passwords and JWTs) and refuse to email them.
          </li>
          <li>
            <strong className="text-white">Security tools</strong> (Password Generator and JWT Decoder): never gated,
            never emailed and never stored.
          </li>
        </ul>
        <p>
          <strong className="text-white">Consent, email delivery &amp; retention:</strong> Result emails are sent only
          when you tick the required delivery box, through our transactional email provider (currently Hostinger SMTP,
          or a configured transactional mail provider). Follow-up tips or offers are sent only if you separately tick
          the optional marketing box, and every email includes a one-click unsubscribe link (plus RFC 8058
          List-Unsubscribe headers) that immediately stops all non-result emails. Tool leads without marketing consent
          are automatically anonymized after 12 months of inactivity.
        </p>
        <p>
          <strong className="text-white">Unlock cookie (hj_gate_v1):</strong> After you unlock a tool once, we set a
          signed, HTTP-only first-party cookie (<code className="text-white">hj_gate_v1</code>) for 30 days so you
          aren&apos;t asked for your email again on other tools during that period. Clearing site cookies removes it
          immediately.
        </p>

        <h2 className={H2}>Your requests</h2>
        <p>
          To access, export or delete any inquiry or tool-lead data you submitted, email{" "}
          <a className="text-[#e40a2d] underline underline-offset-2 hover:text-white" href={`mailto:${siteConfig.email}`}>
            {siteConfig.email}
          </a>
          . You can also unsubscribe from follow-up emails at any time using the one-click link at the bottom of any
          tool email.
        </p>
      </div>
    </div>
  );
}
