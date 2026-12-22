/**
 * Studio MCP connector, part 2: the blog tools and their guardrails
 * (drafts and scheduled posts only, the 1 hour to 90 day window, 5 creates
 * a day, no duplicates, agent posts only and only until edited in Studio,
 * Markdown without raw HTML or unsafe links, cover images checked by their
 * bytes).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ToolError,
  createPost,
  getPost,
  listCategories,
  listPosts,
  listSitePages,
  listTags,
  updatePost,
  uploadCoverImage,
  type AgentContext,
  type BlogDeps,
} from "../src/lib/mcp/blog/service.ts";
import { checkCoverUrl, checkPublishAt, decodeBase64Image, findRawHtml, findUnsafeLink, normalizeTitle, sniffImage } from "../src/lib/mcp/blog/rules.ts";
import { STORAGE_ORIGIN, jpegBytes, memoryBlogStore, pngBytes, webpBytes } from "./helpers/mcp-blog-memory.ts";

const SITE = "https://heyjohnry.com";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const START = Date.parse("2026-12-22T00:00:00Z");
const CTX: AgentContext = { userId: "u-admin", email: "owner@example.com", clientId: "hjc_test", clientName: "Claude", grantId: "g1" };

function setup() {
  let clock = START;
  const now = () => clock;
  const store = memoryBlogStore(now);
  let n = 0;
  const deps: BlogDeps = { store, siteOrigin: SITE, storageOrigin: STORAGE_ORIGIN, now, randomId: () => `img-${++n}` };
  return { store, deps, advance: (ms: number) => (clock += ms) };
}

const post = (over: Record<string, unknown> = {}) => ({
  title: "Why your business needs a website",
  excerpt: "A short case for owning your site.",
  content: "Your Facebook page is rented land.\n\n## What a site gives you\n\nControl.",
  category: "business-growth",
  ...over,
});

const refuses = async (fn: () => Promise<unknown>, pattern: RegExp) => {
  await assert.rejects(fn, (err: unknown) => {
    assert.ok(err instanceof ToolError, `expected a ToolError, got ${String(err)}`);
    assert.match(err.message, pattern);
    return true;
  });
};

const iso = (ms: number) => new Date(ms).toISOString();

// ---------------------------------------------------------------------------
// Read tools
// ---------------------------------------------------------------------------
test("list_categories, list_tags and list_site_pages return what the agent needs", async () => {
  const { deps, store } = setup();
  store.addStudioPost({ title: "Old post", slug: "old-post", tags: ["SEO", "Next.js"] });
  const cats = await listCategories(deps);
  assert.deepEqual(
    cats.categories.map((c) => c.slug),
    ["ai-technology", "business-growth", "engineering", "strategy-seo"]
  );
  assert.ok(!("id" in cats.categories[0]!), "category ids aren't exposed");
  const tags = await listTags(deps);
  assert.deepEqual(tags.tags.map((t) => t.name).sort(), ["Next.js", "SEO"]);
  const pages = await listSitePages(deps);
  assert.ok(pages.pages.some((p) => p.path === "/tools/regex-tester"));
  assert.match(pages.note, /site paths/);
});

test("list_posts filters by status, category and agent posts, and pages", async () => {
  const { deps, store, advance } = setup();
  store.addStudioPost({ title: "Live", slug: "live" });
  store.addStudioPost({ title: "Studio draft", slug: "studio-draft", status: "draft", published_at: null, category_id: "c3" });
  advance(1000);
  const a = await createPost(deps, CTX, post({ title: "Agent draft" }));
  advance(1000);
  const b = await createPost(deps, CTX, post({ title: "Agent scheduled", status: "scheduled", publish_at: iso(START + DAY) }));

  const all = await listPosts(deps, {});
  assert.equal(all.total, 4);
  assert.equal(all.posts[0]!.id, b.id, "newest first");
  assert.equal((await listPosts(deps, { status: "scheduled" })).posts[0]!.title, "Agent scheduled");
  assert.equal((await listPosts(deps, { status: "published" })).posts[0]!.url, `${SITE}/news/live`);
  assert.deepEqual((await listPosts(deps, { status: "draft" })).posts.map((p) => p.title).sort(), ["Agent draft", "Studio draft"]);
  assert.deepEqual((await listPosts(deps, { category: "Engineering" })).posts.map((p) => p.title), ["Studio draft"]);

  const mine = await listPosts(deps, { created_by_agent: true });
  assert.deepEqual(mine.posts.map((p) => p.id).sort(), [a.id, b.id].sort());
  assert.ok(mine.posts.every((p) => p.created_by_agent && p.agent_can_edit));
  assert.equal(mine.posts.find((p) => p.id === b.id)!.publish_at, iso(START + DAY));

  const page2 = await listPosts(deps, { per_page: 3, page: 2 });
  assert.equal(page2.posts.length, 1);
  assert.equal(page2.total_pages, 2);
  await refuses(() => listPosts(deps, { per_page: 51 }), /per_page/);
  await refuses(() => listPosts(deps, { status: "deleted" }), /status/);
});

test("get_post by id or slug returns the content", async () => {
  const { deps } = setup();
  const created = await createPost(deps, CTX, post());
  const byId = await getPost(deps, { id: created.id });
  assert.equal(byId.content, post().content);
  assert.equal(byId.status, "draft");
  assert.equal(byId.url, null, "no public URL until it's live");
  assert.equal(byId.studio_url, `${SITE}/studio/website/blog/${created.id}`);
  assert.equal((await getPost(deps, { slug: "Why-Your-Business-Needs-A-Website" })).id, created.id);
  await refuses(() => getPost(deps, {}), /either id or slug/);
  await refuses(() => getPost(deps, { slug: "nope" }), /No post/);
});

// ---------------------------------------------------------------------------
// create_post
// ---------------------------------------------------------------------------
test("create_post saves a marked draft by default", async () => {
  const { deps, store } = setup();
  const out = await createPost(deps, CTX, post({ tags: ["SEO", " seo ", "Small business"], seo_title: "Why your business needs a website" }));
  assert.equal(out.status, "draft");
  assert.equal(out.slug, "why-your-business-needs-a-website");
  assert.equal(out.publish_at, null);
  assert.equal(out.creates_left_today, 4);
  assert.deepEqual(out.tags, ["SEO", "Small business"], "duplicate tags collapse");
  const stored = store.posts.get(out.id)!;
  assert.equal(stored.status, "draft");
  assert.equal(stored.published_at, null);
  assert.equal(stored.category_id, "c2");
  assert.ok(stored.reading_time_minutes >= 1);
  assert.deepEqual(stored.agent && { by: stored.agent.created_by, client: stored.agent.client_name, locked: stored.agent.locked_at }, {
    by: CTX.userId,
    client: "Claude",
    locked: null,
  });
});

test("create_post never publishes now: only draft or scheduled, and no back doors", async () => {
  const { deps } = setup();
  await refuses(() => createPost(deps, CTX, post({ status: "published" })), /status/);
  await refuses(() => createPost(deps, CTX, post({ published_at: iso(START - HOUR) })), /published_at/);
  await refuses(() => createPost(deps, CTX, post({ is_featured: true })), /is_featured/);
  await refuses(() => createPost(deps, CTX, post({ author_name: "Someone else" })), /author_name/);
});

test("scheduling needs publish_at 1 hour to 90 days ahead, with a time zone", async () => {
  const { deps, store } = setup();
  const sched = (publish_at: string | undefined, title: string) => createPost(deps, CTX, post({ title, status: "scheduled", publish_at }));
  await refuses(() => sched(undefined, "A"), /publish_at is required/);
  await refuses(() => sched(iso(START + HOUR - 1000), "B"), /at least 1 hour/);
  await refuses(() => sched(iso(START - DAY), "C"), /at least 1 hour/);
  await refuses(() => sched(iso(START + 90 * DAY + 60_000), "D"), /at most 90 days/);
  await refuses(() => sched("2026-12-24T09:00:00", "E"), /time zone/);
  await refuses(() => sched("tomorrow 9am", "F"), /ISO 8601/);
  await refuses(() => createPost(deps, CTX, post({ title: "G", publish_at: iso(START + DAY) })), /only applies when status is scheduled/);

  const ok = await sched("2026-12-23T09:00:00+08:00", "Next morning");
  assert.equal(ok.status, "scheduled");
  assert.equal(ok.publish_at, "2026-12-23T01:00:00.000Z");
  const stored = store.posts.get(ok.id)!;
  assert.equal(stored.status, "published", "scheduled is published with a future date, as in Studio");
  assert.equal(stored.published_at, "2026-12-23T01:00:00.000Z");
  assert.equal((await getPost(deps, { id: ok.id })).status, "scheduled");
  assert.ok((await sched(iso(START + HOUR), "Exactly an hour")).id);
  assert.ok((await sched(iso(START + 90 * DAY), "Exactly 90 days")).id);
});

test("at most 5 creates per administrator in 24 hours", async () => {
  const { deps, store, advance } = setup();
  store.addStudioPost({ title: "Studio post", slug: "studio-post" });
  for (let i = 1; i <= 5; i++) {
    const out = await createPost(deps, CTX, post({ title: `Post ${i}` }));
    assert.equal(out.creates_left_today, 5 - i);
    advance(HOUR);
  }
  await refuses(() => createPost(deps, CTX, post({ title: "Post 6" })), /Daily limit reached: 5 new posts in 24 hours.*after 2026-12-23T00:00:00\.000Z/);
  // Another administrator has their own allowance.
  assert.ok((await createPost(deps, { ...CTX, userId: "u-other" }, post({ title: "Other admin" }))).id);
  // The window slides: once the first create is 24 hours old, one more is allowed.
  advance(DAY - 5 * HOUR);
  await refuses(() => createPost(deps, CTX, post({ title: "Post 6" })), /Daily limit/);
  advance(1000);
  assert.ok((await createPost(deps, CTX, post({ title: "Post 6" }))).id);
  await refuses(() => createPost(deps, CTX, post({ title: "Post 7" })), /Daily limit/);
});

test("simultaneous creates can't get past the daily limit", async () => {
  const { deps, store } = setup();
  const results = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => createPost(deps, CTX, post({ title: `Parallel ${i}` }))));
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 5);
  assert.equal(store.posts.size, 5);
  for (const r of results.filter((x) => x.status === "rejected")) {
    assert.match(String((r as PromiseRejectedResult).reason.message), /Daily limit/);
  }
});

test("duplicate titles and slugs are refused", async () => {
  const { deps, store } = setup();
  store.addStudioPost({ title: "Your Facebook page is not your website", slug: "your-facebook-page-is-not-your-website" });
  await refuses(() => createPost(deps, CTX, post({ title: "  your facebook  page is NOT your website " })), /already exists/);
  await refuses(() => createPost(deps, CTX, post({ title: "A new title", slug: "your-facebook-page-is-not-your-website" })), /slug .* already used/);
  // The slug made from a new title can still collide.
  store.addStudioPost({ title: "Different title", slug: "why-your-business-needs-a-website" });
  await refuses(() => createPost(deps, CTX, post()), /slug .* already used/);
  await createPost(deps, CTX, post({ slug: "why-you-need-a-website" }));
  await refuses(() => createPost(deps, CTX, post({ slug: "another-slug" })), /already exists/);
  assert.equal(normalizeTitle("It\u2019s  “fine”"), normalizeTitle("it's \"fine\""));
  await refuses(() => createPost(deps, CTX, post({ title: "Bad slug", slug: "Not a slug!" })), /slug/);
});

test("content must be Markdown: raw HTML and unsafe links are refused", async () => {
  const { deps, advance } = setup();
  const body = (content: string, title: string) => createPost(deps, CTX, post({ title, content }));
  await refuses(() => body("Hello <script>alert(1)</script>", "H1"), /raw HTML \(<script>\)/);
  await refuses(() => body("Text\n\n<div class=\"x\">box</div>", "H2"), /raw HTML/);
  await refuses(() => body('<img src="x" onerror="alert(1)">', "H3"), /raw HTML/);
  await refuses(() => body("[click](javascript:alert(1))", "L1"), /links to "javascript:alert\(1/);
  await refuses(() => body("[x](data:text/html;base64,PHNjcmlwdD4=)", "L2"), /links to "data:/);
  await refuses(() => body("[x](//evil.example/path)", "L3"), /links to/);
  await refuses(() => body("![x](vbscript:msgbox)", "L4"), /links to/);

  const fine = [
    "Use the `<div>` element.",
    "```html\n<div>code is fine</div>\n```",
    "~~~\n<script>also fine in a fence</script>\n~~~",
    "<!-- TODO-JOHNRY: add a real client example -->\nText",
    "See [the tester](/tools/regex-tester), [a section](#why), [mail](mailto:hi@example.com), [call](tel:+639000000000) and [docs](https://nextjs.org/docs).",
    "Comparison: 3 < 5 and 7 > 2.",
  ];
  for (const [i, content] of fine.entries()) {
    advance(DAY); // stays under the daily limit
    assert.ok((await body(content, `Fine ${i}`)).id, content);
  }
});

test("create_post warns about a leading # title, outside images and long SEO fields", async () => {
  const { deps } = setup();
  const out = await createPost(
    deps,
    CTX,
    post({
      content: "# Why your business needs a website\n\n![chart](https://imgur.example/chart.png)\n\nBody",
      seo_title: "x".repeat(70),
      seo_description: "Too short.",
    })
  );
  assert.equal(out.warnings.length, 4);
  assert.match(out.warnings.join("\n"), /starts with a # heading/);
  assert.match(out.warnings.join("\n"), /won't show these images.*imgur/);
  assert.match(out.warnings.join("\n"), /70 characters/);
  assert.match(out.warnings.join("\n"), /140 to 160/);
});

test("categories resolve by slug or name; unknown ones list the choices", async () => {
  const { deps, store } = setup();
  const out = await createPost(deps, CTX, post({ category: "strategy & seo" }));
  assert.equal(store.posts.get(out.id)!.category_id, "c4");
  await refuses(() => createPost(deps, CTX, post({ title: "Other", category: "recipes" })), /Unknown category "recipes".*ai-technology/);
});

test("cover_image_url must be Studio storage or a site path", async () => {
  const { deps } = setup();
  const good = `${STORAGE_ORIGIN}/storage/v1/object/public/heyjohnry/blog/2026/abc.webp`;
  assert.ok((await createPost(deps, CTX, post({ title: "C1", cover_image_url: good }))).id);
  assert.ok((await createPost(deps, CTX, post({ title: "C2", cover_image_url: "/blog/default.png" }))).id);
  await refuses(() => createPost(deps, CTX, post({ title: "C3", cover_image_url: "https://evil.example/x.png" })), /upload_cover_image/);
  await refuses(() => createPost(deps, CTX, post({ title: "C4", cover_image_url: "//evil.example/x.png" })), /upload_cover_image/);
  await refuses(() => createPost(deps, CTX, post({ title: "C5", cover_image_url: `${STORAGE_ORIGIN}/storage/v1/object/public/other-bucket/x.png` })), /upload_cover_image/);
  assert.ok(!checkCoverUrl(`${STORAGE_ORIGIN}/storage/v1/object/public/heyjohnry/../secret/x.png`, STORAGE_ORIGIN).ok);
});

test("a create that fails halfway leaves no unmarked post behind", async () => {
  const { deps, store } = setup();
  store.failNextSyncTags = true;
  await assert.rejects(() => createPost(deps, CTX, post({ tags: ["SEO"] })), /tag sync failed/);
  assert.equal(store.posts.size, 0);
});

// ---------------------------------------------------------------------------
// update_post
// ---------------------------------------------------------------------------
test("update_post changes only the fields given on the agent's own draft", async () => {
  const { deps, store, advance } = setup();
  const created = await createPost(deps, CTX, post({ tags: ["SEO"], seo_title: "Old SEO title", cover_image_url: "/blog/default.png" }));
  advance(60_000);
  const out = await updatePost(deps, CTX, { id: created.id, excerpt: "A better excerpt.", tags: ["Websites"], cover_image_url: null, seo_title: null });
  assert.deepEqual(out.updated.sort(), ["cover_image_url", "excerpt", "seo_title", "tags"]);
  const stored = store.posts.get(created.id)!;
  assert.equal(stored.excerpt, "A better excerpt.");
  assert.equal(stored.title, post().title, "untouched");
  assert.equal(stored.content, post().content, "untouched");
  assert.deepEqual(stored.tags, ["Websites"]);
  assert.equal(stored.cover_image_url, null);
  assert.equal(stored.seo_title, null);
  await refuses(() => updatePost(deps, CTX, { id: created.id }), /Nothing to change/);
  await refuses(() => updatePost(deps, CTX, { id: created.id, content: "<b>bold</b>" }), /raw HTML/);
  await refuses(() => updatePost(deps, CTX, { id: created.id, status: "published" }), /status/);
  await refuses(() => updatePost(deps, CTX, { id: created.id, published_at: iso(START) }), /published_at/);
});

test("update_post schedules, reschedules and unschedules within the window", async () => {
  const { deps, store } = setup();
  const { id } = await createPost(deps, CTX, post());
  await refuses(() => updatePost(deps, CTX, { id, status: "scheduled" }), /publish_at is required/);
  await refuses(() => updatePost(deps, CTX, { id, status: "scheduled", publish_at: iso(START + 30 * 60_000) }), /at least 1 hour/);
  await updatePost(deps, CTX, { id, status: "scheduled", publish_at: iso(START + DAY) });
  assert.deepEqual([store.posts.get(id)!.status, store.posts.get(id)!.published_at], ["published", iso(START + DAY)]);
  await updatePost(deps, CTX, { id, publish_at: iso(START + 2 * DAY) });
  assert.equal(store.posts.get(id)!.published_at, iso(START + 2 * DAY));
  await refuses(() => updatePost(deps, CTX, { id, publish_at: iso(START + 91 * DAY) }), /90 days/);
  await updatePost(deps, CTX, { id, status: "draft" });
  assert.deepEqual([store.posts.get(id)!.status, store.posts.get(id)!.published_at], ["draft", null]);
});

test("update_post refuses posts written in Studio, live posts and posts going live within the hour", async () => {
  const { deps, store, advance } = setup();
  const studio = store.addStudioPost({ title: "Studio draft", slug: "studio-draft", status: "draft", published_at: null });
  await refuses(() => updatePost(deps, CTX, { id: studio, excerpt: "x" }), /wasn't created through the connector/);

  const { id } = await createPost(deps, CTX, post({ status: "scheduled", publish_at: iso(START + 3 * HOUR) }));
  advance(2 * HOUR + 1000);
  await refuses(() => updatePost(deps, CTX, { id, excerpt: "x" }), /less than an hour/);
  assert.equal((await listPosts(deps, { created_by_agent: true })).posts[0]!.agent_can_edit, false);
  advance(HOUR);
  await refuses(() => updatePost(deps, CTX, { id, status: "draft" }), /live/);
  await refuses(() => updatePost(deps, CTX, { id: "00000000-0000-4000-8000-000000000000", excerpt: "x" }), /No post/);
  await refuses(() => updatePost(deps, CTX, { id: "not-a-uuid", excerpt: "x" }), /id/);
});

test("once a person saves an agent post in Studio, the agent can't change it", async () => {
  const { deps, store } = setup();
  const { id } = await createPost(deps, CTX, post());
  store.lockInStudio(id);
  await refuses(() => updatePost(deps, CTX, { id, excerpt: "x" }), /edited in Studio/);
  const listed = await listPosts(deps, { created_by_agent: true });
  assert.equal(listed.posts[0]!.agent_can_edit, false);
  assert.equal((await getPost(deps, { id })).locked_by_studio_edit, true);
});

test("update_post doesn't write if the post went live between the check and the save", async () => {
  const { deps, store } = setup();
  const { id } = await createPost(deps, CTX, post({ status: "scheduled", publish_at: iso(START + 2 * HOUR) }));
  const original = store.updatePostIfEditable.bind(store);
  store.updatePostIfEditable = async (postId, values, cutoff) => {
    store.posts.get(postId)!.published_at = iso(START + 30 * 60_000); // rescheduled in Studio meanwhile
    return original(postId, values, cutoff);
  };
  await refuses(() => updatePost(deps, CTX, { id, excerpt: "Changed" }), /changed state while saving/);
  assert.equal(store.posts.get(id)!.excerpt, post().excerpt);
});

test("update_post keeps titles and slugs unique", async () => {
  const { deps, store } = setup();
  store.addStudioPost({ title: "Taken title", slug: "taken-slug" });
  const { id } = await createPost(deps, CTX, post());
  await refuses(() => updatePost(deps, CTX, { id, title: "taken TITLE" }), /already exists/);
  await refuses(() => updatePost(deps, CTX, { id, slug: "taken-slug" }), /already used/);
  assert.ok(await updatePost(deps, CTX, { id, title: "WHY your business needs a website" }), "its own title in another case is fine");
});

// ---------------------------------------------------------------------------
// upload_cover_image
// ---------------------------------------------------------------------------
test("upload_cover_image stores PNG, JPEG and WebP from a URL or base64", async () => {
  const { deps, store } = setup();
  store.images.set("https://export.canva.example/design.png", pngBytes(1200, 630));
  const a = await uploadCoverImage(deps, CTX, { image_url: "https://export.canva.example/design.png" });
  assert.equal(a.url, `${STORAGE_ORIGIN}/storage/v1/object/public/heyjohnry/blog/2026/img-1.png`);
  assert.deepEqual([a.type, a.width, a.height, a.warnings], ["image/png", 1200, 630, []]);
  assert.equal(store.uploads.get("blog/2026/img-1.png")!.contentType, "image/png");

  const b = await uploadCoverImage(deps, CTX, { image_base64: Buffer.from(jpegBytes(1600, 900)).toString("base64") });
  assert.match(b.url, /\/blog\/2026\/img-2\.jpg$/);
  assert.deepEqual([b.type, b.width, b.height], ["image/jpeg", 1600, 900]);

  const c = await uploadCoverImage(deps, CTX, { image_base64: `data:image/webp;base64,${Buffer.from(webpBytes(800, 400)).toString("base64")}` });
  assert.deepEqual([c.type, c.width, c.height], ["image/webp", 800, 400]);
  assert.match(c.warnings[0]!, /800×400/);

  // The returned URL is accepted as a cover.
  assert.ok((await createPost(deps, CTX, post({ cover_image_url: a.url }))).id);
});

test("upload_cover_image refuses other file types, oversized files and bad input", async () => {
  const { deps, store } = setup();
  const gif = Buffer.from("GIF89a\x01\x00\x01\x00\x00\x00\x00;", "latin1");
  await refuses(() => uploadCoverImage(deps, CTX, { image_base64: gif.toString("base64") }), /isn't a PNG, JPEG or WebP/);
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  await refuses(() => uploadCoverImage(deps, CTX, { image_base64: svg.toString("base64") }), /isn't a PNG, JPEG or WebP/);
  await refuses(() => uploadCoverImage(deps, CTX, { image_base64: "data:image/png,rawdata" }), /base64-encoded/);
  await refuses(() => uploadCoverImage(deps, CTX, { image_base64: "not base64 at all!" }), /valid base64/);

  store.images.set("https://big.example/huge.png", pngBytes(4000, 4000, 5 * 1024 * 1024 + 1));
  await refuses(() => uploadCoverImage(deps, CTX, { image_url: "https://big.example/huge.png" }), /limit is 5 MB/);
  const tooLong = Buffer.from(pngBytes(10, 10, 3 * 1024 * 1024 + 100)).toString("base64");
  await refuses(() => uploadCoverImage(deps, CTX, { image_base64: tooLong }), /base64 images can be at most 3 MB|image_base64/);

  await refuses(() => uploadCoverImage(deps, CTX, { image_url: "https://missing.example/x.png" }), /couldn't be downloaded: the server answered HTTP 404/);
  await refuses(() => uploadCoverImage(deps, CTX, { image_url: "file:///etc/passwd" }), /http\(s\)/);
  await refuses(() => uploadCoverImage(deps, CTX, { image_url: "not a url" }), /valid URL/);
  await refuses(() => uploadCoverImage(deps, CTX, {}), /either image_url or image_base64/);
  await refuses(
    () => uploadCoverImage(deps, CTX, { image_url: "https://x.example/a.png", image_base64: "AAAA" }),
    /either image_url or image_base64/
  );
  assert.equal(store.uploads.size, 0);

  store.coverUploadsLeft = 0;
  store.images.set("https://ok.example/a.png", pngBytes(1200, 630));
  await refuses(() => uploadCoverImage(deps, CTX, { image_url: "https://ok.example/a.png" }), /Too many cover uploads/);
});

// ---------------------------------------------------------------------------
// Rules, directly
// ---------------------------------------------------------------------------
test("rules: HTML and link detection, publish window and image sniffing", () => {
  assert.equal(findRawHtml("a <br/> b"), "<br/>");
  assert.equal(findRawHtml("</p>"), "</p>");
  assert.equal(findRawHtml("x < y and y > z"), null);
  assert.equal(findRawHtml("`<b>`"), null);
  assert.equal(findUnsafeLink("[a](JavaScript:void(0))"), "JavaScript:void(0");
  assert.equal(findUnsafeLink("[a](other-post) [b](../x)"), null);
  assert.ok(checkPublishAt("2026-12-22T01:00:00Z", START).ok);
  assert.ok(!checkPublishAt("2026-12-22T00:59:59Z", START).ok);
  assert.deepEqual(checkPublishAt("2027-02-30T09:00:00+08:00", START), { ok: false, error: "publish_at isn't a real date and time." });
  assert.deepEqual(checkPublishAt("2026-12-31T24:00:00+08:00", START), { ok: false, error: "publish_at isn't a real date and time." });
  assert.ok(checkPublishAt("2027-02-28T23:59:00+08:00", START).ok);
  assert.ok(checkPublishAt("2026-12-31T09:00:00.5-05:00", START).ok);
  assert.deepEqual(sniffImage(pngBytes(1, 2)), { type: "png", width: 1, height: 2 });
  assert.deepEqual(sniffImage(jpegBytes(300, 200)), { type: "jpeg", width: 300, height: 200 });
  assert.deepEqual(sniffImage(webpBytes(1920, 1080)), { type: "webp", width: 1920, height: 1080 });
  assert.equal(sniffImage(new Uint8Array([1, 2, 3])), null);
  const decoded = decodeBase64Image(` ${Buffer.from("hello").toString("base64")}\n`, 100);
  assert.ok(decoded.ok && Buffer.from(decoded.bytes).toString() === "hello");
});
