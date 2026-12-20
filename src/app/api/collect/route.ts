import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import {
  classifyChannel,
  contentForPath,
  deviceFromScreen,
  isBotUserAgent,
  parseUserAgent,
  referrerDomain,
  sanitiseReferrer,
} from "@/lib/analytics/classify";
import { reportError } from "@/lib/monitoring/errors";
import { siteConfig } from "@/data/siteConfig";

/**
 * First-party analytics collector. Receives batched beacons from the public
 * site tracker, drops bots, reduces request metadata to coarse dimensions
 * (no IP address, no raw user agent, no query strings) and hands the batch to
 * the `analytics_ingest` database function, which de-duplicates by id.
 */

const MAX_BODY_BYTES = 32 * 1024;

const path = z
  .string()
  .max(1024)
  .transform((value) => {
    const clean = value.split(/[?#]/)[0] || "/";
    return clean.startsWith("/") ? clean.slice(0, 512) : `/${clean}`.slice(0, 512);
  });

const at = z.iso.datetime({ offset: true }).optional();
const shortText = (max: number) => z.string().max(max * 4).transform((v) => v.trim().slice(0, max));
const propValue = z.union([z.string().max(200), z.number().finite(), z.boolean(), z.null()]);

const pageview = z.object({
  t: z.literal("pv"),
  id: z.uuid(),
  path,
  title: shortText(300).optional(),
  at,
});

const leave = z.object({
  t: z.literal("leave"),
  pageview_id: z.uuid(),
  duration_ms: z.number().int().min(0).max(86_400_000),
  scroll: z.number().int().min(0).max(100).default(0),
  final: z.boolean().default(false),
});

const event = z.object({
  t: z.literal("ev"),
  id: z.uuid(),
  pageview_id: z.uuid().optional(),
  name: z.string().regex(/^[a-z][a-z0-9_]{1,47}$/),
  category: shortText(60).optional(),
  label: shortText(200).optional(),
  path,
  value: z.number().finite().optional(),
  props: z.record(z.string().max(40), propValue).optional(),
  at,
});

const ping = z.object({ t: z.literal("ping") });

const clientError = z.object({
  t: z.literal("err"),
  name: shortText(80).optional(),
  message: shortText(500),
  stack: shortText(1500).optional(),
  path,
});

const payload = z.object({
  v: z.uuid(),
  s: z.uuid(),
  ctx: z
    .object({
      referrer: z.string().max(2048).optional(),
      utm_source: shortText(120).optional(),
      utm_medium: shortText(120).optional(),
      utm_campaign: shortText(160).optional(),
      utm_term: shortText(160).optional(),
      utm_content: shortText(160).optional(),
      sw: z.number().int().min(0).max(20_000).optional(),
      sh: z.number().int().min(0).max(20_000).optional(),
      lang: z.string().max(35).optional(),
    })
    .optional(),
  items: z.array(z.discriminatedUnion("t", [pageview, leave, event, ping, clientError])).max(60),
});

// Conversions that must only be recorded by the server (see /api/contact).
const SERVER_ONLY_EVENTS = new Set(["contact_submit"]);

const noContent = () => new NextResponse(null, { status: 204 });

function headerValue(request: NextRequest, ...names: string[]): string | null {
  for (const name of names) {
    const value = request.headers.get(name);
    if (value && value !== "XX" && value !== "T1") return value;
  }
  return null;
}

export async function POST(request: NextRequest) {
  const userAgent = request.headers.get("user-agent");
  if (isBotUserAgent(userAgent)) return noContent();

  const limit = await rateLimit(clientKey(request.headers, "collect"), 240, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return NextResponse.json({ error: "payload_too_large" }, { status: 413 });

  let body: z.infer<typeof payload>;
  try {
    const parsed = payload.safeParse(JSON.parse(raw));
    if (!parsed.success) return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
    body = parsed.data;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const errors = body.items.filter((item) => item.t === "err");
  const items = body.items
    .filter((item) => item.t !== "err")
    .filter((item) => !("path" in item) || !item.path.startsWith("/studio"))
    .filter((item) => item.t !== "ev" || !SERVER_ONLY_EVENTS.has(item.name))
    .map((item) => {
      if (item.t !== "pv") return item;
      const content = contentForPath(item.path);
      return { ...item, content_type: content.type, content_slug: content.slug };
    });

  for (const err of errors.slice(0, 3)) {
    const errLimit = await rateLimit(clientKey(request.headers, "client-error"), 20, 60_000);
    if (!errLimit.ok) break;
    const error = new Error(err.message);
    error.name = err.name || "ClientError";
    if (err.stack) error.stack = `${error.name}: ${err.message}\n${err.stack}`;
    await reportError(error, { route: err.path, source: "client" });
  }

  if (items.length === 0 || !hasSupabaseAdmin()) return noContent();

  const agent = parseUserAgent(userAgent ?? "");
  const ctx = body.ctx ?? {};
  const refDomain = referrerDomain(ctx.referrer);
  const siteHost = request.headers.get("host") || new URL(siteConfig.url).host;
  const country = headerValue(request, "x-vercel-ip-country", "cf-ipcountry", "cloudfront-viewer-country");
  const region = headerValue(request, "x-vercel-ip-country-region", "cloudfront-viewer-country-region-name");

  const session = {
    id: body.s,
    referrer: refDomain && !refDomain.endsWith(siteHost.replace(/^www\./, "")) ? sanitiseReferrer(ctx.referrer) : null,
    referrer_domain: refDomain,
    channel: classifyChannel({
      referrerDomain: refDomain,
      siteHost,
      utmSource: ctx.utm_source,
      utmMedium: ctx.utm_medium,
    }),
    utm_source: ctx.utm_source || null,
    utm_medium: ctx.utm_medium || null,
    utm_campaign: ctx.utm_campaign || null,
    utm_term: ctx.utm_term || null,
    utm_content: ctx.utm_content || null,
    country: country && /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : null,
    region: region ? decodeURIComponent(region).slice(0, 80) : null,
    device_type: deviceFromScreen(agent.device, ctx.sw),
    browser: agent.browser,
    os: agent.os,
    screen_width: ctx.sw ?? null,
    screen_height: ctx.sh ?? null,
    language: ctx.lang ? ctx.lang.slice(0, 16) : null,
  };

  try {
    const { error } = await getSupabaseAdmin().rpc("analytics_ingest", {
      p: { visitor_id: body.v, session, items },
    });
    if (error) throw new Error(`analytics_ingest: ${error.message}`);
  } catch (err) {
    await reportError(err, { route: "/api/collect", method: "POST", source: "api" });
  }

  return noContent();
}
