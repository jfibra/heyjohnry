/**
 * The Core Web Vitals summary as display tiles, shared by the report page
 * and the PDF so both show the same numbers, labels and ratings.
 */
import type { Status, Vital, Vitals } from "./types.ts";

export const RATING_LABEL: Record<Status, string> = { pass: "Good", warning: "Needs work", critical: "Poor", info: "" };
export const SOURCE_LABEL: Record<Vital["source"], string> = { lab: "Lab test", page: "Real users", site: "Real users, whole site" };

export interface VitalTile {
  key: "mobile" | "desktop" | "lcp" | "inp" | "tbt" | "cls";
  label: string;
  short: string;
  value: string;
  vital: Vital;
}

export function vitalTiles(v: Vitals): VitalTile[] {
  const tiles: VitalTile[] = [];
  if (v.mobile) tiles.push({ key: "mobile", label: "PageSpeed, mobile", short: "Mobile", value: `${v.mobile.value}`, vital: v.mobile });
  if (v.desktop) tiles.push({ key: "desktop", label: "PageSpeed, desktop", short: "Desktop", value: `${v.desktop.value}`, vital: v.desktop });
  if (v.lcpMs) tiles.push({ key: "lcp", label: "Largest Contentful Paint (LCP)", short: "LCP", value: `${(v.lcpMs.value / 1000).toFixed(1)} s`, vital: v.lcpMs });
  const r = v.responsiveness;
  if (r) {
    const inp = r.metric === "inp";
    tiles.push({ key: r.metric, label: inp ? "Interaction to Next Paint (INP)" : "Total Blocking Time (TBT)", short: inp ? "INP" : "TBT", value: `${Math.round(r.value)} ms`, vital: r });
  }
  if (v.cls) tiles.push({ key: "cls", label: "Cumulative Layout Shift (CLS)", short: "CLS", value: v.cls.value.toFixed(2), vital: v.cls });
  return tiles;
}

export const VITALS_NOTE =
  "Good means LCP under 2.5 s, INP under 200 ms (or Total Blocking Time under 200 ms in the lab), CLS under 0.1 and a PageSpeed score of 90 or more. Lab numbers come from Google's test on a simulated mid-range phone; real-user numbers come from Chrome visitors over the last 28 days.";
