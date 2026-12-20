/**
 * The pages a visitor sees at /s/<name>: the 3-second redirect page, the
 * unsafe-link warning, the "not found" page and the report form. Plain HTML
 * with inline CSS and (on the redirect page only) a ~2 KB inline script, so
 * the wait isn't stretched by loading a framework. Pure functions: every
 * dynamic value is escaped here.
 */
import { domainToUnicode } from "node:url";
import { REDIRECT_SECONDS, REPORT_REASONS, REPORT_THRESHOLD } from "../../config/link-shortener.ts";
import type { ClickSource } from "./clicks.ts";

export const SHORTENER_FOOTER_URL = "/tools/link-shortener?utm_source=shortlink&utm_medium=interstitial&utm_campaign=tools";

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** JSON that is safe inside an inline <script>. */
function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

const SCRIPTS: [string, RegExp][] = [
  ["Latin", /\p{Script=Latin}/u],
  ["Cyrillic", /\p{Script=Cyrillic}/u],
  ["Greek", /\p{Script=Greek}/u],
  ["Armenian", /\p{Script=Armenian}/u],
  ["Hebrew", /\p{Script=Hebrew}/u],
  ["Arabic", /\p{Script=Arabic}/u],
  ["Thai", /\p{Script=Thai}/u],
  ["Devanagari", /\p{Script=Devanagari}/u],
  ["Hangul", /\p{Script=Hangul}/u],
  ["Han", /\p{Script=Han}/u],
  ["Kana", /\p{Script=Hiragana}|\p{Script=Katakana}/u],
];

/** Writing systems used in one label. Digits and hyphens don't count. */
export function scriptsIn(label: string): Set<string> {
  const found = new Set<string>();
  for (const ch of label) {
    const match = SCRIPTS.find(([, re]) => re.test(ch));
    if (match) found.add(match[0]);
  }
  // Han with kana is ordinary Japanese, Han with Hangul ordinary Korean.
  if (found.has("Kana")) {
    found.delete("Han");
  } else if (found.has("Hangul")) {
    found.delete("Han");
  }
  return found;
}

export interface HostDisplay {
  /** As stored and as the browser sends it (punycode). */
  ascii: string;
  /** Decoded for people. */
  unicode: string;
  /** Any xn-- label: the name uses non-Latin characters. */
  punycode: boolean;
  /** A label mixes writing systems, a common trick for look-alike names. */
  mixedScripts: boolean;
}

export function describeHost(url: URL): HostDisplay {
  const ascii = url.hostname.toLowerCase();
  const unicode = domainToUnicode(ascii) || ascii;
  const punycode = ascii.split(".").some((label) => label.startsWith("xn--"));
  const mixedScripts = unicode.split(".").some((label) => scriptsIn(label).size > 1);
  return { ascii, unicode, punycode, mixedScripts };
}

const STYLE = `
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;padding:32px 16px;background:#0d0d0d;color:#e8e8e8;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
.card{width:100%;max-width:560px;background:#141414;border:1px solid #ffffff1f;border-radius:16px;padding:28px}
.logo{display:block;margin:0 0 20px}
h1{margin:0 0 16px;font-size:20px;line-height:1.3;font-weight:700}
.domain{margin:0;font-size:clamp(26px,7vw,36px);font-weight:800;line-height:1.15;overflow-wrap:anywhere;color:#fff}
.url{margin:8px 0 0;font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#b4b8bb;overflow-wrap:anywhere}
.actions{display:flex;flex-wrap:wrap;align-items:center;gap:16px;margin-top:24px}
.btn{display:inline-block;padding:12px 22px;border-radius:999px;background:#e40a2d;color:#fff;font-weight:700;text-decoration:none}
.btn:hover,.btn:focus-visible{background:#c50826}
.btn.secondary{background:transparent;border:1px solid #ffffff40}
a{color:#f2f2f2}
.muted{color:#b4b8bb;font-size:14px}
.note{margin:16px 0 0}
.warn{margin:16px 0 0;padding:12px 14px;border-radius:10px;background:#2b2200;border:1px solid #fbb315;color:#fde68a;font-size:14px}
.danger{margin:0 0 16px;padding:12px 14px;border-radius:10px;background:#3b0a10;border:1px solid #f52b47;color:#fecdd3}
.danger strong{color:#fff}
.plain{display:block;margin-top:8px;padding:10px 12px;border-radius:8px;background:#0d0d0d;font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#e8e8e8;overflow-wrap:anywhere;user-select:all}
fieldset{margin:0;padding:0;border:0}
legend{font-weight:700;margin-bottom:8px}
label{display:flex;gap:10px;align-items:center;padding:8px 0;cursor:pointer}
input[type=radio]{width:18px;height:18px;accent-color:#e40a2d}
button.btn{border:0;font:inherit;font-weight:700;cursor:pointer}
footer{max-width:560px;text-align:center;font-size:14px;color:#b4b8bb}
footer a{color:#e8e8e8}
[hidden]{display:none!important}
`;

const LOGO = `<img class="logo" src="/heyjohnry-logo.svg" alt="HeyJohnry" width="147" height="32">`;

function htmlDocument(opts: { title: string; body: string; head?: string; script?: string }): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${escapeHtml(opts.title)}</title>
<style>${STYLE}</style>
${opts.head ?? ""}
</head>
<body>
${opts.body}
${opts.script ? `<script>${opts.script}</script>` : ""}
</body>
</html>`;
}

function footer(slug: string | null): string {
  const report = slug ? ` <span style="white-space:nowrap">· <a href="/s/${encodeURIComponent(slug)}/report">Report this link</a></span>` : "";
  return `<footer><a href="${escapeHtml(SHORTENER_FOOTER_URL)}">Short link made with the free HeyJohnry link shortener</a>${report}</footer>`;
}

function hostWarning(host: HostDisplay): string {
  if (!host.punycode && !host.mixedScripts) return "";
  const why = host.mixedScripts
    ? "This web address mixes letters from different alphabets"
    : "This web address uses non-Latin characters";
  return `<p class="warn" role="note"><strong>Check the address.</strong> ${why} (written in the browser as ${escapeHtml(host.ascii)}). Some fake sites use letters that look like ordinary ones. Only continue if <strong>${escapeHtml(host.unicode)}</strong> is the site you expect.</p>`;
}

export interface GaConfig {
  /** GA4 measurement ID, e.g. G-XXXX. */
  id: string;
  mode: "off" | "notice" | "opt_in";
  respectGpc: boolean;
}

// Runs on the redirect page. Counts down, then replaces the page with the
// destination (so Back doesn't return here). "Cancel" stops it. If the
// visitor's analytics choice allows it (the same rules as the rest of the
// site: src/lib/analytics/consent.ts), sends one GA4 event,
// short_link_redirect, with the request format gtag.js itself uses, instead
// of loading gtag.js (~185 KB) for a page that lives three seconds.
const REDIRECT_SCRIPT = `(function(){
var c=__CONFIG__;var n=c.seconds;var num=document.getElementById("n");var unit=document.getElementById("u");
var tick=setInterval(function(){n-=1;if(n>0){num.textContent=String(n);unit.textContent=n===1?"second":"seconds";}},1000);
var timer=setTimeout(function(){location.replace(c.dest);},c.seconds*1000);
document.getElementById("cancel").addEventListener("click",function(e){e.preventDefault();clearInterval(tick);clearTimeout(timer);
document.getElementById("title").textContent="Redirect cancelled";document.getElementById("cancelled").hidden=false;this.hidden=true;});
function allowed(ga){var s;try{s=window.localStorage;}catch(e){return false;}if(!s)return false;
if(s.getItem("hj_studio_exclude")==="1")return false;var choice=s.getItem("hj_analytics");if(choice==="denied")return false;
if(ga.mode==="opt_in")return choice==="granted";
if(ga.respectGpc&&(navigator.globalPrivacyControl===true||navigator.doNotTrack==="1"))return false;return true;}
function send(ga,ev){if(!navigator.sendBeacon||!allowed(ga))return;
var m=document.cookie.match(/(?:^|;\\s*)_ga=GA\\d+\\.\\d+\\.(\\d+\\.\\d+)/);var cid,fresh=false;
if(m){cid=m[1];}else{fresh=true;cid=Math.floor(Math.random()*2147483647)+"."+Math.floor(Date.now()/1000);
var dom=/(^|\\.)heyjohnry\\.com$/.test(location.hostname)?"; domain=.heyjohnry.com":"";
document.cookie="_ga=GA1.1."+cid+"; max-age=63072000; path=/"+dom+"; SameSite=Lax"+(location.protocol==="https:"?"; Secure":"");}
var p=new URLSearchParams({v:"2",tid:ga.id,cid:cid,sid:String(Math.floor(Date.now()/1000)),sct:"1",seg:"0",_p:String(Math.floor(Math.random()*1e9)),
en:"short_link_redirect",dl:location.href,dt:document.title,ul:(navigator.language||"").toLowerCase(),sr:screen.width+"x"+screen.height,
"ep.slug":ev.slug,"ep.source":ev.source,"ep.destination_domain":ev.domain});
if(document.referrer)p.set("dr",document.referrer);if(fresh){p.set("_fv","1");p.set("_ss","1");}
navigator.sendBeacon("https://www.google-analytics.com/g/collect?"+p.toString());}
if(c.ga){try{send(c.ga,c.event);}catch(e){}}
})();`;

export interface RedirectPageInput {
  slug: string;
  destination: URL;
  source: ClickSource;
  ga: GaConfig | null;
}

export function redirectPage({ slug, destination, source, ga }: RedirectPageInput): string {
  const host = describeHost(destination);
  const href = escapeHtml(destination.href);
  const config = {
    dest: destination.href,
    seconds: REDIRECT_SECONDS,
    ga,
    event: { slug, source, domain: host.unicode },
  };
  return htmlDocument({
    title: `Redirecting to ${host.unicode}`,
    head: `<noscript><meta http-equiv="refresh" content="${REDIRECT_SECONDS};url=${href}"></noscript>`,
    body: `<main class="card">
${LOGO}
<h1 id="title">Redirecting you to your link in <span id="n">${REDIRECT_SECONDS}</span> <span id="u">seconds</span></h1>
<p class="domain">${escapeHtml(host.unicode)}</p>
<p class="url">${escapeHtml(destination.href)}</p>
${hostWarning(host)}
<div class="actions">
<a class="btn" id="go" href="${href}">Go now</a>
<a id="cancel" href="/">Cancel</a>
</div>
<p id="cancelled" class="muted note" hidden>Redirect cancelled. Use “Go now” if you still want to open the link.</p>
</main>
${footer(slug)}`,
    script: REDIRECT_SCRIPT.replace("__CONFIG__", scriptJson(config)),
  });
}

/** Shown instead of redirecting when Google Web Risk lists the destination. */
export function unsafePage({ slug, destination }: { slug: string; destination: string }): string {
  return htmlDocument({
    title: "Warning: unsafe link",
    body: `<main class="card">
${LOGO}
<div class="danger" role="alert">
<h1>Warning: this link was flagged as unsafe</h1>
<p style="margin:0">Google Web Risk lists where it leads as dangerous (malware, phishing or unwanted software), so this short link has been turned off and you weren't sent there.</p>
</div>
<p class="muted" style="margin:0">The address it pointed to, shown as plain text:</p>
<code class="plain">${escapeHtml(destination)}</code>
<div class="actions">
<a class="btn" href="/">Back to safety</a>
<a class="btn secondary" href="/s/${encodeURIComponent(slug)}/report">Report</a>
</div>
</main>
${footer(null)}`,
  });
}

/** Unknown, expired or turned-off links. */
export function notFoundPage(): string {
  return htmlDocument({
    title: "Short link not found",
    body: `<main class="card">
${LOGO}
<h1>This short link doesn't exist or has been turned off</h1>
<p class="muted" style="margin:0">Check the address for typos, or ask the person who shared it for the full link.</p>
<div class="actions">
<a class="btn" href="/tools/link-shortener">Make your own short link</a>
<a href="/">Go to heyjohnry.com</a>
</div>
</main>
${footer(null)}`,
  });
}

export type ReportPageState = { kind: "form"; error?: string } | { kind: "sent" };

export function reportPage({ slug, host, state }: { slug: string; host: string | null; state: ReportPageState }): string {
  const target = `heyjohnry.com/s/${escapeHtml(slug)}${host ? ` → ${escapeHtml(host)}` : ""}`;
  if (state.kind === "sent") {
    return htmlDocument({
      title: "Report received",
      body: `<main class="card">
${LOGO}
<h1>Thanks, your report was received</h1>
<p class="muted" style="margin:0">${target}</p>
<p class="note">A link reported ${REPORT_THRESHOLD} times is turned off until it has been reviewed.</p>
<div class="actions"><a class="btn" href="/">Go to heyjohnry.com</a></div>
</main>
${footer(null)}`,
    });
  }
  const options = Object.entries(REPORT_REASONS)
    .map(([key, label]) => `<label><input type="radio" name="reason" value="${key}" required> ${escapeHtml(label)}</label>`)
    .join("\n");
  const error = state.error ? `<p class="danger" role="alert" style="margin:0 0 16px">${escapeHtml(state.error)}</p>` : "";
  return htmlDocument({
    title: "Report a short link",
    body: `<main class="card">
${LOGO}
<h1>Report this short link</h1>
<p class="muted" style="margin:0 0 16px">${target}</p>
${error}
<form method="post" action="/s/${encodeURIComponent(slug)}/report">
<fieldset><legend>What's wrong with it?</legend>
${options}
</fieldset>
<div class="actions"><button class="btn" type="submit">Send report</button><a href="/">Cancel</a></div>
</form>
<p class="muted note">Reports are anonymous: only the reason and the date are stored. A link reported ${REPORT_THRESHOLD} times is turned off until it has been reviewed.</p>
</main>
${footer(null)}`,
  });
}
