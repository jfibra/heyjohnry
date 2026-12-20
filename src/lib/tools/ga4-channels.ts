/**
 * Predicts which GA4 default channel a manually tagged link lands in, from
 * Google's published rules ("[GA4] Default channel group", checked December
 * 2026). Rules are tried in the order Google lists them and matching ignores
 * case, as GA4 does. Google's site lists (search, social, video, shopping)
 * are long; the lists below hold the common sources only, so an unusual
 * source may be classified by its medium alone.
 */

export type Ga4Channel =
  | "Direct"
  | "Cross-network"
  | "Paid Shopping"
  | "Paid Search"
  | "Paid Social"
  | "Paid Video"
  | "Display"
  | "Paid Other"
  | "Organic Shopping"
  | "Organic Social"
  | "Organic Video"
  | "Organic Search"
  | "AI Assistant"
  | "Referral"
  | "Email"
  | "Affiliates"
  | "Audio"
  | "SMS"
  | "Mobile Push Notifications"
  | "Unassigned";

const SEARCH = ["google", "bing", "yahoo", "baidu", "duckduckgo", "yandex", "ecosia", "naver", "ask", "aol", "seznam", "daum", "sogou", "startpage", "qwant", "msn"];
const SOCIAL = [
  "facebook", "fb", "instagram", "ig", "linkedin", "lnkd", "twitter", "t.co", "pinterest", "reddit", "quora", "snapchat",
  "tumblr", "whatsapp", "messenger", "discord", "vk", "weibo", "wechat", "line", "threads", "mastodon", "meetup", "slack",
];
const VIDEO = ["youtube", "youtu.be", "vimeo", "tiktok", "twitch", "dailymotion", "wistia"];
const SHOPPING = ["amazon", "ebay", "etsy", "shopify", "walmart", "aliexpress", "alibaba", "mercadolibre", "shopee", "lazada", "google shopping"];

/** Second-level labels that come before a country code (google.co.uk). */
const SLD = new Set(["co", "com", "net", "org", "gov", "edu", "ac", "ne", "or"]);

/** The brand part of a source: "m.facebook.com" → "facebook", "news.google.co.uk" → "google". */
export function sourceBrand(source: string): string {
  const s = source.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/\/.*$/, "");
  if (s === "t.co" || s === "youtu.be" || s === "lnkd.in") return s === "lnkd.in" ? "lnkd" : s;
  const labels = s.split(".").filter(Boolean);
  if (labels.length < 2) return s;
  let end = labels.length - 1; // drop the top-level domain
  if (end >= 2 && SLD.has(labels[end - 1]) && labels[end].length === 2) end--;
  return labels[end - 1];
}

const inList = (source: string, list: string[]) => {
  const s = source.trim().toLowerCase();
  return list.includes(s) || list.includes(sourceBrand(s));
};

const PAID = /^(.*cp.*|ppc|retargeting|paid.*)$/;
const SHOP_CAMPAIGN = /^(.*(([^a-df-z]|^)shop|shopping).*)$/;
const EMAIL = ["email", "e-mail", "e_mail", "e mail"];

export interface ChannelInput {
  source: string;
  medium: string;
  campaign?: string;
}

export function predictChannel({ source, medium, campaign = "" }: ChannelInput): Ga4Channel {
  const src = source.trim().toLowerCase();
  const med = medium.trim().toLowerCase();
  const camp = campaign.trim().toLowerCase();
  const paid = PAID.test(med);
  const shopping = inList(src, SHOPPING) || SHOP_CAMPAIGN.test(camp);

  if (src === "(direct)" && (med === "(not set)" || med === "(none)")) return "Direct";
  if (camp.includes("cross-network")) return "Cross-network";
  if (shopping && paid) return "Paid Shopping";
  if (inList(src, SEARCH) && paid) return "Paid Search";
  if (inList(src, SOCIAL) && paid) return "Paid Social";
  if (inList(src, VIDEO) && paid) return "Paid Video";
  if (["display", "banner", "expandable", "interstitial", "cpm"].includes(med)) return "Display";
  if (paid) return "Paid Other";
  if (shopping) return "Organic Shopping";
  if (inList(src, SOCIAL) || ["social", "social-network", "social-media", "sm", "social network", "social media"].includes(med)) return "Organic Social";
  if (inList(src, VIDEO) || /video/.test(med)) return "Organic Video";
  if (inList(src, SEARCH) || med === "organic") return "Organic Search";
  if (med === "ai-assistant") return "AI Assistant";
  if (["referral", "app", "link"].includes(med)) return "Referral";
  if (EMAIL.includes(src) || EMAIL.includes(med)) return "Email";
  if (med === "affiliate") return "Affiliates";
  if (med === "audio") return "Audio";
  if (src === "sms" || med === "sms") return "SMS";
  if (med.endsWith("push") || med.includes("mobile") || med.includes("notification") || src === "firebase") return "Mobile Push Notifications";
  return "Unassigned";
}

/** Suggestions for the source and medium fields, with the channel each usually gives. */
export const SOURCE_SUGGESTIONS = [
  "google", "bing", "facebook", "instagram", "linkedin", "twitter", "tiktok", "youtube", "pinterest", "reddit", "whatsapp",
  "newsletter", "email", "sms", "partner_site",
];

export const MEDIUM_SUGGESTIONS: { value: string; hint: string }[] = [
  { value: "email", hint: "Email" },
  { value: "social", hint: "Organic Social" },
  { value: "paid_social", hint: "Paid Social, with a social source" },
  { value: "cpc", hint: "Paid Search with a search source, Paid Social with a social one" },
  { value: "display", hint: "Display" },
  { value: "affiliate", hint: "Affiliates" },
  { value: "referral", hint: "Referral" },
  { value: "video", hint: "Organic Video" },
  { value: "sms", hint: "SMS" },
  { value: "push", hint: "Mobile Push Notifications" },
  { value: "audio", hint: "Audio" },
];
