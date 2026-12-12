// Renders the 1200×630 Open Graph images for pages that set `ogImage` in
// src/data/seoKeywords.ts (the service landing pages), with the same branded
// artwork as the blog covers (scripts/blog/cover-art.mjs).
// Run: npm run og:build
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/dist/compiled/@vercel/og/index.node.js";
import { coverArt } from "../blog/cover-art.mjs";
import { seoKeywords } from "../../src/data/seoKeywords.ts";

const root = path.resolve(import.meta.dirname, "../..");
const asset = (name) => readFileSync(path.join(root, "scripts/blog/assets", name));
const fonts = [
  { name: "Oswald", data: asset("oswald-latin-500-normal.woff"), weight: 500, style: "normal" },
  { name: "Oswald", data: asset("oswald-latin-700-normal.woff"), weight: 700, style: "normal" },
];
const logoDataUri = `data:image/svg+xml;base64,${readFileSync(path.join(root, "public/heyjohnry-logo.svg")).toString("base64")}`;

/** Eyebrow and artwork per page; pages not listed get "Services" and the code motif. */
const ART = {
  "/services/nextjs-development": { category: "Next.js Development", motif: "code" },
  "/services/saas-mvp-development": { category: "SaaS MVP Development", motif: "circuit" },
  "/web-developer-cebu": { category: "Cebu, Philippines", motif: "graph" },
  "/hire-filipino-web-developer": { category: "Remote from the Philippines", motif: "circuit" },
};

for (const entry of seoKeywords) {
  if (!entry.ogImage?.startsWith("/og/")) continue;
  const art = ART[entry.route] ?? { category: "Services", motif: "code" };
  const width = 1200;
  const height = 630;
  const res = new ImageResponse(coverArt({ title: entry.h1, ...art, width, height, logoDataUri }), { width, height, fonts });
  const out = path.join(root, "public", entry.ogImage);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log(`wrote public${entry.ogImage}`);
}
