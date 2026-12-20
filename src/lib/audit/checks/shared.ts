import type { Category, Check, PlatformNotes, Status } from "../types.ts";

export interface CheckInput {
  status: Status;
  found: string;
  why: string;
  fix?: string[];
  platforms?: PlatformNotes;
}

/** Builds one check; a passed check carries no fix steps or platform notes. */
export function make(id: string, category: Category, weight: number, title: string, input: CheckInput): Check {
  const passed = input.status === "pass";
  return {
    id,
    category,
    weight,
    title,
    status: input.status,
    found: input.found,
    why: input.why,
    fix: passed ? [] : (input.fix ?? []),
    ...(!passed && input.platforms ? { platforms: input.platforms } : {}),
  };
}

export const kb = (bytes: number) => `${Math.round(bytes / 1024).toLocaleString("en-US")} KB`;
export const mb = (bytes: number) => `${(bytes / 1_048_576).toFixed(1)} MB`;
export const ms = (value: number) => (value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${Math.round(value)} ms`);
export const quote = (s: string, max = 120) => `“${s.length > max ? `${s.slice(0, max - 1)}…` : s}”`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const list = (items: string[], max = 5) =>
  items.length <= max ? items.join(", ") : `${items.slice(0, max).join(", ")} and ${items.length - max} more`;

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function shortUrl(url: string, max = 80): string {
  const s = url.replace(/^https?:\/\//, "");
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
