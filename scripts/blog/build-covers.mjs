// Renders branded blog covers from content/blog/*.md:
//   public/blog/<slug>.png     1600×900 cover (cards and post hero)
//   public/blog/og/<slug>.png  1200×630 Open Graph image
//   public/blog/default.png    cover for posts without their own artwork
// Run: node scripts/blog/build-covers.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/dist/compiled/@vercel/og/index.node.js";
import { coverArt } from "./cover-art.mjs";
import { readPosts, root } from "./posts.mjs";

const asset = (name) => readFileSync(path.join(root, "scripts/blog/assets", name));
const fonts = [
  { name: "Oswald", data: asset("oswald-latin-500-normal.woff"), weight: 500, style: "normal" },
  { name: "Oswald", data: asset("oswald-latin-700-normal.woff"), weight: 700, style: "normal" },
];
const logoDataUri = `data:image/svg+xml;base64,${readFileSync(path.join(root, "public/heyjohnry-logo.svg")).toString("base64")}`;

async function render(file, art, width, height) {
  const res = new ImageResponse(coverArt({ ...art, width, height, logoDataUri }), { width, height, fonts });
  const out = path.join(root, "public/blog", file);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log(`wrote public/blog/${file}`);
}

// Drafts get covers too, so they are ready when published.
for (const post of readPosts({ includeDrafts: true })) {
  await render(`${post.slug}.png`, post, 1600, 900);
  await render(`og/${post.slug}.png`, post, 1200, 630);
}
await render("default.png", { title: "Notes on building fast, useful web apps", category: "Blog", motif: "code" }, 1600, 900);
