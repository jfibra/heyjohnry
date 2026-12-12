/**
 * Chart colours for the Studio (light surface). Categorical slots are the
 * validated reference order and are assigned by entity, never cycled; the
 * sequential ramp is single-hue blue. Status colours are reserved for
 * state and always paired with an icon + label. The Studio accent (teal
 * green) is UI chrome only, never a data colour.
 */
export const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"] as const;

export const SEQUENTIAL = {
  100: "#cce3fd",
  150: "#b6d5f8",
  200: "#9dc8f7",
  250: "#84b9f3",
  300: "#6aabf1",
  350: "#519ced",
  400: "#338ced",
  450: "#257de0",
  500: "#2370cd",
  550: "#1b64be",
  600: "#1757ac",
  650: "#0f4a96",
  700: "#0e3d7e",
} as const;

export const STATUS = {
  good: "#0aac23",
  warning: "#fbb315",
  serious: "#f18a59",
  critical: "#dc3c3d",
} as const;

export const CHART_INK = {
  text: "#151b27",
  muted: "#626e86",
  grid: "#e9edf4",
  axis: "#cdd5e3",
  surface: "#ffffff",
} as const;

/** Fixed colour per known entity so filters never repaint survivors. */
export const ENTITY_COLORS: Record<string, string> = {
  // channels
  direct: SERIES[0],
  organic_search: SERIES[1],
  social: SERIES[2],
  referral: SERIES[3],
  campaign: SERIES[4],
  email: SERIES[5],
  internal: SERIES[6],
  // devices
  desktop: SERIES[0],
  mobile: SERIES[1],
  tablet: SERIES[2],
  // visitor type
  new: SERIES[0],
  returning: SERIES[1],
};

export function seriesColor(index: number): string {
  return SERIES[Math.min(index, SERIES.length - 1)]!;
}
