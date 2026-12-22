/**
 * The Studio blog MCP server: eight tools on the official SDK's McpServer,
 * built per request for one signed-in administrator (AgentContext). Every
 * call, allowed or refused, is written to the audit log
 * (admin_activity_logs): reads as mcp.read.<tool>, changes as mcp.<tool>.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  ToolError,
  createPost,
  createPostShape,
  getPost,
  getPostShape,
  listCategories,
  listPosts,
  listPostsShape,
  listSitePages,
  listTags,
  updatePost,
  updatePostShape,
  uploadCoverImage,
  uploadCoverShape,
  type AgentContext,
  type BlogDeps,
} from "./blog/service.ts";

export interface AuditEntry {
  action: string;
  ok: boolean;
  entityType?: string;
  entityId?: string;
  summary: string;
  metadata: Record<string, unknown>;
}

export type AuditLogger = (ctx: AgentContext, entry: AuditEntry) => Promise<void>;

/** JSON-RPC ids of the tool calls this request already logged (http.ts logs the rest). */
export interface CallTracker {
  audited: Set<string | number>;
}

export interface ServerDeps {
  blog: BlogDeps;
  audit: AuditLogger;
  onError?: (err: unknown) => void | Promise<void>;
}

export const SERVER_INSTRUCTIONS = `Tools for writing blog posts on heyjohnry.com, Johnry Fibra's web developer site in Cebu, Philippines, through HeyJohnry Studio.

Rules the server enforces:
- create_post saves a draft by default. status "scheduled" needs publish_at at least 1 hour and at most 90 days ahead (ISO 8601 with a time zone; Manila is +08:00). Nothing can be published immediately, unpublished or deleted: a person publishes from Studio.
- At most 5 new posts per 24 hours. update_post only changes posts created through this connector, while they are drafts or more than an hour from going live, and not after they have been edited in Studio.
- Titles and slugs must be unique.

Writing posts:
- content is Markdown: ## and ### headings, paragraphs, lists, quotes, fenced code, links. No raw HTML. Don't start with a # title; the page shows the title.
- Use list_categories for the category and reuse names from list_tags where they fit.
- Link to related pages with site paths from list_site_pages, e.g. [Regex tester](/tools/regex-tester).
- Never invent client names, results, statistics, prices, quotes or testimonials. Where a real figure or example is needed, leave a hidden note such as <!-- TODO-JOHNRY: add a real client example -->.
- For a cover image, call upload_cover_image first (it accepts a public image URL, such as a Canva export link, or base64) and pass the returned url as cover_image_url.
- Set seo_title (about 60 characters or fewer) and seo_description (140 to 160 characters).`;

/** Signed export links carry their token in the query string; the log keeps the host and path. */
function withoutQuery(value: string): string {
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname}`.slice(0, 200);
  } catch {
    return "(not a URL)";
  }
}

/** What gets logged about a call's arguments: never the post body, an image or a link's token. */
function describeArgs(args: Record<string, unknown> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(args ?? {})) {
    if (key === "content" && typeof value === "string") out.content_chars = value.length;
    else if (key === "image_base64" && typeof value === "string") out.image_base64_chars = value.length;
    else if (key === "excerpt" && typeof value === "string") out.excerpt_chars = value.length;
    else if (key === "image_url" && typeof value === "string") out.image_url = withoutQuery(value);
    else if (typeof value === "string") out[key] = value.length > 200 ? `${value.slice(0, 200)}…` : value;
    else out[key] = value;
  }
  return out;
}

type ToolOutcome = { result: unknown; summary: string; entityId?: string };

/** Tools that only read; their calls are logged as mcp.read.<tool>. */
export const READ_TOOLS: ReadonlySet<string> = new Set(["list_posts", "get_post", "list_categories", "list_tags", "list_site_pages"]);

export function createBlogMcpServer(ctx: AgentContext, deps: ServerDeps, tracker: CallTracker = { audited: new Set() }): McpServer {
  const server = new McpServer({ name: "heyjohnry-studio-blog", title: "HeyJohnry Studio blog", version: "1.0.0" }, { instructions: SERVER_INSTRUCTIONS });
  const { blog } = deps;

  const audit = async (entry: AuditEntry) => {
    try {
      await deps.audit(ctx, entry);
    } catch (err) {
      await deps.onError?.(err);
    }
  };

  const wrap =
    (name: string, kind: "read" | "write", run: (args: Record<string, unknown>) => Promise<ToolOutcome>) =>
    async (args: Record<string, unknown>, extra: { requestId: string | number }) => {
      tracker.audited.add(extra.requestId);
      const action = kind === "read" ? `mcp.read.${name}` : `mcp.${name}`;
      const metadata = { client: ctx.clientName, client_id: ctx.clientId, grant_id: ctx.grantId, args: describeArgs(args) };
      try {
        const out = await run(args);
        await audit({ action, ok: true, entityType: out.entityId ? "blog_post" : undefined, entityId: out.entityId, summary: out.summary, metadata });
        return { content: [{ type: "text" as const, text: JSON.stringify(out.result, null, 2) }] };
      } catch (err) {
        const refused = err instanceof ToolError;
        const message = refused ? err.message : "Something went wrong on the server. The error has been logged; try again in a minute.";
        if (!refused) await deps.onError?.(err);
        await audit({ action, ok: false, summary: `${name} ${refused ? "refused" : "failed"}: ${message}`.slice(0, 500), metadata: { ...metadata, error: message } });
        return { content: [{ type: "text" as const, text: message }], isError: true };
      }
    };

  const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

  server.registerTool(
    "list_posts",
    {
      title: "List blog posts",
      description: "Lists blog posts, newest first, with id, title, slug, status (draft, scheduled, published), category, tags, publish date, cover image and whether the agent may still edit it. Filter by status, category or created_by_agent; paginated.",
      inputSchema: z.strictObject(listPostsShape),
      annotations: readOnly,
    },
    wrap("list_posts", "read", async (args) => {
      const result = await listPosts(blog, args);
      return { result, summary: `Listed blog posts (${result.posts.length} of ${result.total})` };
    })
  );

  server.registerTool(
    "get_post",
    { title: "Get a blog post", description: "Gets one post by id or slug, including its Markdown content and SEO fields.", inputSchema: z.strictObject(getPostShape), annotations: readOnly },
    wrap("get_post", "read", async (args) => {
      const result = await getPost(blog, args);
      return { result, summary: `Read blog post “${result.title}”`, entityId: result.id };
    })
  );

  server.registerTool(
    "list_categories",
    { title: "List blog categories", description: "The blog's categories (name, slug, description, post count). create_post needs one of these.", inputSchema: z.strictObject({}), annotations: readOnly },
    wrap("list_categories", "read", async () => ({ result: await listCategories(blog), summary: "Listed blog categories" }))
  );

  server.registerTool(
    "list_tags",
    { title: "List blog tags", description: "Existing tags with post counts. Reuse these names where they fit.", inputSchema: z.strictObject({}), annotations: readOnly },
    wrap("list_tags", "read", async () => ({ result: await listTags(blog), summary: "Listed blog tags" }))
  );

  server.registerTool(
    "list_site_pages",
    {
      title: "List site pages",
      description: "Service pages, free tool pages (heyjohnry.com/tools/...) and published posts, with titles and URLs, for internal links.",
      inputSchema: z.strictObject({}),
      annotations: readOnly,
    },
    wrap("list_site_pages", "read", async () => {
      const result = await listSitePages(blog);
      return { result, summary: `Listed site pages (${result.pages.length})` };
    })
  );

  server.registerTool(
    "create_post",
    {
      title: "Create a blog post",
      description:
        "Creates a post as a draft, or scheduled with publish_at at least 1 hour ahead. It never publishes immediately. Content is Markdown. At most 5 new posts per 24 hours; titles and slugs must be unique.",
      inputSchema: z.strictObject(createPostShape),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    wrap("create_post", "write", async (args) => {
      const result = await createPost(blog, ctx, args);
      return {
        result,
        entityId: result.id,
        summary: `${ctx.clientName} ${result.status === "scheduled" ? `scheduled “${result.title}” for ${result.publish_at}` : `drafted “${result.title}”`} through the Studio connector`,
      };
    })
  );

  server.registerTool(
    "update_post",
    {
      title: "Update a blog post",
      description:
        "Changes a post this connector created, while it is a draft or more than an hour from going live and hasn't been edited in Studio. Only the fields you pass change. status can be draft or scheduled.",
      inputSchema: z.strictObject(updatePostShape),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    wrap("update_post", "write", async (args) => {
      const result = await updatePost(blog, ctx, args);
      const title = "title" in result ? result.title : String(args.id);
      return { result, entityId: String(args.id), summary: `${ctx.clientName} updated “${title}” (${result.updated.join(", ")}) through the Studio connector` };
    })
  );

  server.registerTool(
    "upload_cover_image",
    {
      title: "Upload a cover image",
      description:
        "Stores a PNG, JPEG or WebP (at most 5 MB) in Studio's media storage and returns its permanent URL for cover_image_url. Pass a public image_url (downloaded straight away, so expiring links such as Canva exports work) or image_base64.",
      inputSchema: z.strictObject(uploadCoverShape),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    wrap("upload_cover_image", "write", async (args) => {
      const result = await uploadCoverImage(blog, ctx, args);
      return { result, summary: `${ctx.clientName} uploaded a cover image (${result.type}, ${Math.round(result.bytes / 1024)} KB) through the Studio connector` };
    })
  );

  return server;
}
