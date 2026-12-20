/** Helpers for the image compressor's batch view: file names, totals, the cap. */

import { EXTENSION, type OutputMime } from "../encode-image.ts";

/** Most images compressed in one go. */
export const MAX_FILES = 50;

/** The download name: the original's name when it was kept, else "<name>-compressed.<ext>". */
export function outputName(fileName: string, keptOriginal: boolean, mime: string): string {
  if (keptOriginal) return fileName;
  const ext = EXTENSION[mime as OutputMime] ?? "img";
  return `${fileName.replace(/\.[^/.]+$/, "") || "image"}-compressed.${ext}`;
}

/** Makes names unique for a ZIP: "a.jpg", "a (2).jpg", "a (3).jpg". Case-insensitive, like most file systems. */
export function uniqueNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf(".");
    const stem = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : "";
    let candidate = name;
    for (let n = 2; used.has(candidate.toLowerCase()); n++) candidate = `${stem} (${n})${ext}`;
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

export interface Totals {
  before: number;
  after: number;
  /** Whole percent saved (0 when nothing was saved). */
  percent: number;
}

/** Total size before and after for the finished images. */
export function totals(pairs: { before: number; after: number }[]): Totals {
  const before = pairs.reduce((sum, p) => sum + p.before, 0);
  const after = pairs.reduce((sum, p) => sum + p.after, 0);
  return { before, after, percent: before > 0 ? Math.max(0, Math.round((1 - after / before) * 100)) : 0 };
}

/** The files to add without going over MAX_FILES, and how many were left out. */
export function capFiles<T>(incoming: T[], existing: number): { accepted: T[]; skipped: number } {
  const room = Math.max(0, MAX_FILES - existing);
  return { accepted: incoming.slice(0, room), skipped: Math.max(0, incoming.length - room) };
}
