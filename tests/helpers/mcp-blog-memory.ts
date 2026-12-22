/**
 * In-memory BlogStore for the connector's blog tool tests. Same rules as the
 * Supabase one: scheduled = published with a future date, the conditional
 * update only applies to drafts or posts going live after the cutoff, and
 * creates for one administrator run one at a time.
 */
import { randomUUID } from "node:crypto";
import { postState } from "../../src/components/studio/cms/blog/state.ts";
import type { AgentInfo, BlogStore, CategoryRow, FullPostRow, PostWrite, SitePage } from "../../src/lib/mcp/blog/service.ts";

export interface StoredPost extends PostWrite {
  id: string;
  tags: string[];
  author_name: string;
  is_featured: boolean;
  updated_at: string;
  agent: AgentInfo | null;
}

export interface MemoryBlogStore extends BlogStore {
  posts: Map<string, StoredPost>;
  uploads: Map<string, { bytes: Uint8Array; contentType: string }>;
  images: Map<string, Uint8Array>;
  coverUploadsLeft: number;
  /** What a Studio save does to an agent post. */
  lockInStudio(id: string): void;
  /** A post written in Studio (no agent origin). */
  addStudioPost(p: Partial<StoredPost> & { title: string; slug: string }): string;
  failNextSyncTags: boolean;
}

export const STORAGE_ORIGIN = "https://project.supabase.co";

export const CATEGORIES: CategoryRow[] = [
  { id: "c1", name: "AI & Technology", slug: "ai-technology", description: null, post_count: 0 },
  { id: "c2", name: "Business Growth", slug: "business-growth", description: null, post_count: 1 },
  { id: "c3", name: "Engineering", slug: "engineering", description: null, post_count: 0 },
  { id: "c4", name: "Strategy & SEO", slug: "strategy-seo", description: null, post_count: 0 },
];

export function memoryBlogStore(now: () => number): MemoryBlogStore {
  const posts = new Map<string, StoredPost>();
  const uploads = new Map<string, { bytes: Uint8Array; contentType: string }>();
  const images = new Map<string, Uint8Array>();
  let queue: Promise<unknown> = Promise.resolve();
  const iso = () => new Date(now()).toISOString();

  const row = (p: StoredPost): FullPostRow => {
    const category = CATEGORIES.find((c) => c.id === p.category_id);
    return {
      id: p.id,
      title: p.title,
      slug: p.slug,
      status: p.status,
      published_at: p.published_at,
      category: category ? { id: category.id, name: category.name, slug: category.slug } : null,
      tags: [...p.tags].sort(),
      cover_image_url: p.cover_image_url,
      updated_at: p.updated_at,
      agent: p.agent ? { ...p.agent } : null,
      excerpt: p.excerpt,
      content: p.content,
      seo_title: p.seo_title,
      seo_description: p.seo_description,
      author_name: p.author_name,
      reading_time_minutes: p.reading_time_minutes,
      is_featured: p.is_featured,
    };
  };

  const store: MemoryBlogStore = {
    posts,
    uploads,
    images,
    coverUploadsLeft: 20,
    failNextSyncTags: false,

    lockInStudio(id) {
      const p = posts.get(id);
      if (p?.agent && !p.agent.locked_at) p.agent.locked_at = iso();
    },

    addStudioPost(p) {
      const id = p.id ?? randomUUID();
      posts.set(id, {
        id,
        excerpt: "",
        content: "Body",
        category_id: "c2",
        seo_title: null,
        seo_description: null,
        cover_image_url: null,
        status: "published",
        published_at: new Date(now() - 86_400_000).toISOString(),
        reading_time_minutes: 1,
        tags: [],
        author_name: "Johnry Fibra",
        is_featured: false,
        updated_at: iso(),
        agent: null,
        ...p,
      });
      return id;
    },

    async listPosts({ state, categoryId, agentOnly, page, pageSize }) {
      const all = [...posts.values()]
        .filter((p) => state === "all" || postState(p.status, p.published_at, now()) === state)
        .filter((p) => !categoryId || p.category_id === categoryId)
        .filter((p) => !agentOnly || p.agent !== null)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      return { rows: all.slice((page - 1) * pageSize, page * pageSize).map(row), total: all.length };
    },

    async getPost(ref) {
      const p = "id" in ref ? posts.get(ref.id) : [...posts.values()].find((x) => x.slug === ref.slug);
      return p ? row(p) : null;
    },

    async listCategories() {
      return CATEGORIES.map((c) => ({ ...c }));
    },

    async listTags() {
      const counts = new Map<string, number>();
      for (const p of posts.values()) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
      return [...counts].map(([name, post_count]) => ({ name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), post_count }));
    },

    async slugTaken(slug, exceptId) {
      return [...posts.values()].some((p) => p.slug === slug && p.id !== exceptId);
    },

    async listTitles() {
      return [...posts.values()].map(({ id, title, slug }) => ({ id, title, slug }));
    },

    async agentCreatesSince(userId, sinceIso) {
      return [...posts.values()]
        .filter((p) => p.agent?.created_by === userId && p.agent.created_at >= sinceIso)
        .map((p) => p.agent!.created_at)
        .sort();
    },

    withCreateLock(_userId, fn) {
      const run = queue.then(fn, fn);
      queue = run.catch(() => undefined);
      return run;
    },

    async insertPost(values) {
      const id = randomUUID();
      posts.set(id, { ...values, id, tags: [], author_name: "Johnry Fibra", is_featured: false, updated_at: iso(), agent: null });
      return id;
    },

    async updatePostIfEditable(id, values, editableAfterIso) {
      const p = posts.get(id);
      if (!p) return false;
      const editable = p.status === "draft" || (p.published_at !== null && p.published_at > editableAfterIso);
      if (!editable) return false;
      Object.assign(p, values, { updated_at: iso() });
      return true;
    },

    async deletePost(id) {
      posts.delete(id);
    },

    async syncTags(postId, names) {
      if (store.failNextSyncTags) {
        store.failNextSyncTags = false;
        throw new Error("tag sync failed");
      }
      const p = posts.get(postId);
      if (p) p.tags = [...names];
    },

    async insertOrigin({ postId, userId, clientName }) {
      const p = posts.get(postId);
      if (p) p.agent = { created_by: userId, client_name: clientName, created_at: iso(), locked_at: null };
    },

    async sitePages(): Promise<SitePage[]> {
      return [
        { type: "tool", title: "Regex tester", path: "/tools/regex-tester", url: "https://heyjohnry.com/tools/regex-tester" },
        { type: "service", title: "Services", path: "/services", url: "https://heyjohnry.com/services" },
      ];
    },

    async fetchImage(url) {
      const bytes = images.get(url);
      return bytes ? { ok: true, bytes } : { ok: false, error: "the server answered HTTP 404." };
    },

    async uploadCover(path, bytes, contentType) {
      uploads.set(path, { bytes, contentType });
      return `${STORAGE_ORIGIN}/storage/v1/object/public/heyjohnry/${path}`;
    },

    async allowCoverUpload() {
      if (store.coverUploadsLeft <= 0) return false;
      store.coverUploadsLeft--;
      return true;
    },
  };
  return store;
}

// ---------------------------------------------------------------------------
// Image fixtures: just enough of each format for the sniffer.
// ---------------------------------------------------------------------------
export function pngBytes(width: number, height: number, padTo = 64): Uint8Array {
  const b = new Uint8Array(Math.max(33, padTo));
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(b.buffer).setUint32(16, width);
  new DataView(b.buffer).setUint32(20, height);
  return b;
}

export function jpegBytes(width: number, height: number): Uint8Array {
  const b = new Uint8Array(64);
  b.set([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]);
  b.set([0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff], 20);
  return b;
}

export function webpBytes(width: number, height: number): Uint8Array {
  const b = new Uint8Array(40);
  b.set([...Buffer.from("RIFF"), 32, 0, 0, 0, ...Buffer.from("WEBPVP8X"), 10, 0, 0, 0, 0, 0, 0, 0]);
  const w = width - 1;
  const h = height - 1;
  b.set([w & 0xff, (w >> 8) & 0xff, (w >> 16) & 0xff, h & 0xff, (h >> 8) & 0xff, (h >> 16) & 0xff], 24);
  return b;
}
