/**
 * Google Analytics 4 events sent from the server through the Measurement
 * Protocol, for clicks that never load a page of ours (the /whatsapp
 * redirect). Pure helpers, so they can be unit tested; sending is in
 * server-events.ts.
 *
 * Consent follows the same rules as the browser (mayTrack in consent.ts).
 * The browser mirrors the visitor's choice into cookies (hj_analytics,
 * hj_studio_exclude) so the server can read it here.
 */

export type ServerConsentMode = "off" | "notice" | "opt_in";

export interface ServerConsentInput {
  mode: ServerConsentMode;
  respectGpc: boolean;
  /** hj_analytics cookie: "granted", "denied" or absent. */
  consent?: string | null;
  /** hj_studio_exclude cookie: "1" in Johnry's own browsers. */
  studioExcluded?: string | null;
  /** Sec-GPC request header. */
  gpc?: string | null;
  /** DNT request header. */
  dnt?: string | null;
}

/** The server-side twin of mayTrack(): may this request send an analytics event? */
export function serverMayTrack(input: ServerConsentInput): boolean {
  if (input.studioExcluded === "1") return false;
  if (input.consent === "denied") return false;
  if (input.mode === "opt_in") return input.consent === "granted";
  if (input.respectGpc && (input.gpc?.trim() === "1" || input.dnt?.trim() === "1")) return false;
  return true;
}

/** Cookie header → name/value map (values URI-decoded where possible). */
export function parseCookies(header: string | null | undefined): Map<string, string> {
  const cookies = new Map<string, string>();
  for (const part of (header ?? "").split(";")) {
    const eq = part.indexOf("=");
    if (eq < 1) continue;
    const name = part.slice(0, eq).trim();
    const raw = part.slice(eq + 1).trim();
    if (!name || cookies.has(name)) continue;
    try {
      cookies.set(name, decodeURIComponent(raw));
    } catch {
      cookies.set(name, raw);
    }
  }
  return cookies;
}

/** The client ID inside a _ga cookie ("GA1.1.1234567890.1712345678" → "1234567890.1712345678"). */
export function gaClientId(gaCookie: string | null | undefined): string | null {
  const match = /^GA\d\.\d+\.(\d{1,20}\.\d{1,20})$/.exec(gaCookie?.trim() ?? "");
  return match ? match[1] : null;
}

/** Name of the stream's session cookie: G-SDRPJ7S980 → _ga_SDRPJ7S980. */
export function sessionCookieName(measurementId: string): string {
  return `_ga_${measurementId.replace(/^G-/, "")}`;
}

/**
 * The session ID inside a _ga_<stream> cookie, so the event joins the
 * visitor's current session: "GS1.1.1712345678.3.1.…" (older) or
 * "GS2.1.s1712345678$o3$g1$t…" (current).
 */
export function gaSessionId(sessionCookie: string | null | undefined): string | null {
  const value = sessionCookie?.trim() ?? "";
  const gs2 = /^GS2\.\d+\.s(\d{1,20})(?:\$|$)/.exec(value);
  if (gs2) return gs2[1];
  const gs1 = /^GS1\.\d+\.(\d{1,20})(?:\.|$)/.exec(value);
  return gs1 ? gs1[1] : null;
}

/** A new client ID in GA's own format (random number . seconds), for visitors without a _ga cookie. */
export function newClientId(now = Date.now(), random = Math.random): string {
  return `${Math.floor(random() * 2_147_483_647) + 1}.${Math.floor(now / 1000)}`;
}

export interface EventLocation {
  /** ISO 3166-1 alpha-2, e.g. "PH". */
  country?: string | null;
  /** Subdivision code without the country, as Vercel sends it, e.g. "07". */
  region?: string | null;
  city?: string | null;
}

/** GA4's user_location from the hosting network's geo headers; without it GA would place the visitor at the server. */
export function userLocation(location: EventLocation): Record<string, string> | undefined {
  const country = location.country?.trim().toUpperCase() ?? "";
  if (!/^[A-Z]{2}$/.test(country) || country === "XX") return undefined;
  const result: Record<string, string> = { country_id: country };
  const region = location.region?.trim().toUpperCase() ?? "";
  if (/^[A-Z0-9]{1,3}$/.test(region)) result.region_id = `${country}-${region}`;
  let city = location.city?.trim() ?? "";
  try {
    city = decodeURIComponent(city);
  } catch {
    // keep as sent
  }
  if (city && city.length <= 100) result.city = city;
  return result;
}

export interface MeasurementEvent {
  clientId: string;
  sessionId?: string | null;
  name: string;
  params: Record<string, string | number>;
  location?: Record<string, string>;
  device?: { category?: string; language?: string };
}

/** GA4 caps event parameter values at 100 characters. */
const clip = (value: string | number) => (typeof value === "string" ? Array.from(value).slice(0, 100).join("") : value);

/** The JSON body for POST /mp/collect. */
export function measurementBody(event: MeasurementEvent) {
  const params: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(event.params)) params[key] = clip(value);
  // Without engagement time GA doesn't count the event towards active users.
  params.engagement_time_msec ??= 1;
  if (event.sessionId) params.session_id = event.sessionId;
  return {
    client_id: event.clientId,
    ...(event.location ? { user_location: event.location } : {}),
    ...(event.device && (event.device.category || event.device.language) ? { device: event.device } : {}),
    events: [{ name: event.name, params }],
  };
}

/** The Measurement Protocol endpoint for a stream (the API secret is created in GA4 Admin). */
export function measurementUrl(measurementId: string, apiSecret: string): string {
  return `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(apiSecret)}`;
}
