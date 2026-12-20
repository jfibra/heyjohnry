/**
 * Built-in centre icons: simple original line drawings on a 24×24 grid,
 * drawn with a 2-unit round stroke in the code's dot color. `fill` parts are
 * small solid shapes (dots, the play triangle).
 */
import { circlePath, rectPath } from "./shapes.ts";

export interface IconPart {
  d: string;
  fill?: boolean;
}

export const ICONS = {
  website: {
    label: "Website",
    parts: [{ d: circlePath(12, 12, 9) }, { d: "M12 3a13 13 0 0 1 0 18a13 13 0 0 1 0-18" }, { d: "M3.5 12h17M5 7.5h14M5 16.5h14" }],
  },
  wifi: {
    label: "Wi-Fi",
    parts: [{ d: "M2.5 9a14 14 0 0 1 19 0M5.6 12.6a9.4 9.4 0 0 1 12.8 0M8.7 16.1a4.8 4.8 0 0 1 6.6 0" }, { d: circlePath(12, 19.6, 1.3), fill: true }],
  },
  phone: {
    label: "Phone",
    parts: [{ d: rectPath(6.5, 2.5, 11, 19, [2.5, 2.5, 2.5, 2.5]) }, { d: "M10.5 18h3" }],
  },
  email: {
    label: "Email",
    parts: [{ d: rectPath(3, 5.5, 18, 13, [2, 2, 2, 2]) }, { d: "M3.8 7.2L12 13.2l8.2-6" }],
  },
  location: {
    label: "Location",
    parts: [{ d: "M12 21.5s-7-6.3-7-11.6a7 7 0 0 1 14 0c0 5.3-7 11.6-7 11.6z" }, { d: circlePath(12, 9.9, 2.6) }],
  },
  whatsapp: {
    label: "WhatsApp",
    parts: [
      { d: "M4 20.5l1.4-4.3A8.6 8.6 0 1 1 8.6 19.4z" },
      { d: "M9.4 8.5c-.4.9 0 2.6 1.5 4.1s3.2 1.9 4.1 1.5l.7-1.3-1.8-1-.8.7c-.8-.4-1.4-1-1.8-1.8l.7-.8-1-1.8z", fill: true },
    ],
  },
  facebook: {
    label: "Facebook",
    parts: [{ d: rectPath(3, 3, 18, 18, [4.5, 4.5, 4.5, 4.5]) }, { d: "M15.5 7.6h-1.7a2.3 2.3 0 0 0-2.3 2.3V21M9.2 12.6h6" }],
  },
  instagram: {
    label: "Instagram",
    parts: [{ d: rectPath(3.5, 3.5, 17, 17, [5, 5, 5, 5]) }, { d: circlePath(12, 12, 3.9) }, { d: circlePath(17.1, 6.9, 1.1), fill: true }],
  },
  tiktok: {
    label: "TikTok",
    parts: [{ d: "M13.8 3.2v11.6a3.6 3.6 0 1 1-3.6-3.6" }, { d: "M13.8 3.2c.4 2.6 2.4 4.5 5.2 4.7" }],
  },
  youtube: {
    label: "YouTube",
    parts: [{ d: rectPath(2.5, 5.5, 19, 13, [4, 4, 4, 4]) }, { d: "M10 9.1v5.8l5-2.9z", fill: true }],
  },
  linkedin: {
    label: "LinkedIn",
    parts: [{ d: rectPath(3, 3, 18, 18, [3.5, 3.5, 3.5, 3.5]) }, { d: "M8 10.6v6M12 16.6v-6M12 13.3a2.6 2.6 0 0 1 5.2 0v3.3" }, { d: circlePath(8, 7.6, 1.15), fill: true }],
  },
  menu: {
    label: "Menu or restaurant",
    parts: [{ d: "M6.5 3v5.4a2.5 2.5 0 0 0 5 0V3M9 3v18" }, { d: "M17.5 21V3c-2.1 1.4-2.8 4.1-2.8 7.3h2.8" }],
  },
  payment: {
    label: "Payment",
    parts: [{ d: rectPath(2.5, 5.5, 19, 13, [2.2, 2.2, 2.2, 2.2]) }, { d: "M2.5 10h19M6 14.6h4.5" }],
  },
} as const satisfies Record<string, { label: string; parts: readonly IconPart[] }>;

export type IconId = keyof typeof ICONS;
export const ICON_IDS = Object.keys(ICONS) as IconId[];

export const isIconId = (v: unknown): v is IconId => typeof v === "string" && Object.prototype.hasOwnProperty.call(ICONS, v);

/** The icon's SVG elements for a 24×24 box, stroked (and filled) in `color`. */
export function iconElements(id: IconId, color: string): string {
  return (ICONS[id].parts as readonly IconPart[])
    .map((p) => (p.fill ? `<path d="${p.d}" fill="${color}" stroke="none"/>` : `<path d="${p.d}"/>`))
    .join("");
}

/** Attributes for the group that holds an icon. */
export const iconGroupAttrs = (color: string) =>
  `fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;
