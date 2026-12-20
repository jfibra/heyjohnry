"use client";

import { useSyncExternalStore } from "react";
import { estimateWidth, type Measure } from "@/lib/seo-tools/serp";

let context: CanvasRenderingContext2D | null = null;
const canvasMeasure: Measure = (text, font) => {
  context ??= document.createElement("canvas").getContext("2d");
  if (!context) return estimateWidth(text, font);
  context.font = font;
  return context.measureText(text).width;
};
const subscribe = () => () => {};

/**
 * Text widths for Google's title and description limits. The server and the
 * first render estimate them from a table of Arial widths; the browser then
 * measures with a canvas.
 */
export function useTextMeasure(): Measure {
  const inBrowser = useSyncExternalStore(subscribe, () => true, () => false);
  return inBrowser ? canvasMeasure : estimateWidth;
}
