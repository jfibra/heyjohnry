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

/** Data URI and width/height ratio of a post's artwork (JPEG or PNG under public/). */
function artwork(src) {
  if (!src) return {};
  if (!/^\/[\w/.-]+\.(jpe?g|png)$/i.test(src)) throw new Error(`artwork "${src}" must be a .jpg or .png path under public/`);
  const data = readFileSync(path.join(root, "public", src));
  let width, height;
  if (data.readUInt32BE(0) === 0x89504e47) {
    width = data.readUInt32BE(16);
    height = data.readUInt32BE(20);
  } else {
    // JPEG: walk the segments to the first start-of-frame marker.
    for (let i = 2; i < data.length; ) {
      const marker = data[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        height = data.readUInt16BE(i + 5);
        width = data.readUInt16BE(i + 7);
        break;
      }
      i += 2 + data.readUInt16BE(i + 2);
    }
  }
  if (!width || !height) throw new Error(`could not read the size of ${src}`);
  const type = /png$/i.test(src) ? "png" : "jpeg";
  return { artworkDataUri: `data:image/${type};base64,${data.toString("base64")}`, artworkRatio: width / height };
}

// Drafts get covers too, so they are ready when published.
for (const post of readPosts({ includeDrafts: true })) {
  const art = { ...post, ...artwork(post.artwork) };
  await render(`${post.slug}.png`, art, 1600, 900);
  await render(`og/${post.slug}.png`, art, 1200, 630);
}
await render("default.png", { title: "Notes on building fast, useful web apps", category: "Blog", motif: "code" }, 1600, 900);
