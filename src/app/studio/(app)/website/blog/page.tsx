import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { oneOf, param, type StudioPageProps } from "@/lib/studio/page";
import { formatDate, formatDateTime, timeAgo } from "@/lib/studio/format";
import { cn } from "@/lib/studio/cn";
import { listBlogCategories, listBlogPosts, POST_TABS, type PostTab } from "@/lib/studio/queries/cms-content";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, ButtonLink, Card, EmptyState, Notice, PageHeader, StatusBadge, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { FilterSelect, SearchInput } from "@/components/studio/ui/filters";
import { Pagination, pageFromParams } from "@/components/studio/ui/pagination";
import { PostTabs } from "@/components/studio/cms/blog/PostTabs";
import { POST_STATE_LABELS } from "@/components/studio/cms/blog/state";
import { togglePostFeatured, unpublishPost } from "./actions";

export const metadata: Metadata = { title: "Blog" };

const PAGE_SIZE = 25;
const BASE = "/studio/website/blog";
const TAB_LABELS: Record<PostTab, string> = { all: "All", published: "Published", scheduled: "Scheduled", drafts: "Drafts" };

export default async function BlogListPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const tab = oneOf(sp, "tab", POST_TABS, "all")!;
  const q = param(sp, "q")?.trim() ?? "";
  const categoryParam = param(sp, "category") ?? "";
  const page = pageFromParams(sp);

  const categories = await listBlogCategories(supabase);
  const category = categoryParam === "none" || categories.some((c) => c.id === categoryParam) ? categoryParam : "";
  const { rows, total, counts } = await listBlogPosts(supabase, { tab, q, category, page, pageSize: PAGE_SIZE });

  const tabHref = (t: PostTab) => {
    const next = new URLSearchParams();
    if (t !== "all") next.set("tab", t);
    if (q) next.set("q", q);
    if (category) next.set("category", category);
    const qs = next.toString();
    return qs ? `${BASE}?${qs}` : BASE;
  };
  const filtered = Boolean(q || category);

  return (
    <>
      <PageHeader
        title="Blog"
        description="Articles on /news. Scheduled posts go live automatically at their publish time."
        breadcrumbs={[{ label: "Website" }, { label: "Blog" }]}
        actions={
          <>
            <ButtonLink href={`${BASE}/taxonomy`} size="sm">
              <StudioIcon name="Tag" className="h-4 w-4" /> Categories & tags
            </ButtonLink>
            <ButtonLink href={`${BASE}/new`} variant="primary" size="sm">
              <StudioIcon name="Plus" className="h-4 w-4" /> New post
            </ButtonLink>
          </>
        }
      >
        <PostTabs tabs={POST_TABS.map((t) => ({ label: TAB_LABELS[t], href: tabHref(t), count: counts[t], active: t === tab }))} />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput placeholder="Search posts…" />
          <FilterSelect
            param="category"
            label="Filter by category"
            allLabel="All categories"
            options={[...categories.map((c) => ({ value: c.id, label: c.name })), { value: "none", label: "No category" }]}
          />
        </div>
      </PageHeader>

      {param(sp, "deleted") === "1" && (
        <Notice tone="success" className="mb-4">
          Post deleted.
        </Notice>
      )}

      <Card>
        {rows.length === 0 ? (
          <EmptyState
            icon="PenSquare"
            title={filtered || tab !== "all" ? "No posts here" : "No blog posts yet"}
            description={
              filtered || tab !== "all"
                ? "Try another tab, search or category."
                : "Write your first article. Until then the public blog shows the bundled default articles."
            }
            action={
              <ButtonLink href={`${BASE}/new`} variant="primary" size="sm">
                <StudioIcon name="Plus" className="h-4 w-4" /> New post
              </ButtonLink>
            }
          />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>Post</TH>
                  <TH className="hidden md:table-cell">Category</TH>
                  <TH>Status</TH>
                  <TH align="center">Featured</TH>
                  <TH className="hidden sm:table-cell">Publish date</TH>
                  <TH className="hidden lg:table-cell" align="right">
                    Read
                  </TH>
                  <TH className="hidden xl:table-cell">Updated</TH>
                  <TH align="right">
                    <span className="sr-only">Actions</span>
                  </TH>
                </tr>
              </THead>
              <TBody>
                {rows.map((post) => (
                  <TR key={post.id}>
                    <TD>
                      <div className="min-w-[180px] max-w-md">
                        <Link href={`${BASE}/${post.id}`} className="line-clamp-2 font-medium text-zinc-900 hover:text-studio">
                          {post.title}
                        </Link>
                        <p className="truncate font-mono text-[11px] text-zinc-500">/news/{post.slug}</p>
                      </div>
                    </TD>
                    <TD className="hidden md:table-cell">{post.category_name ?? <span className="text-zinc-400">—</span>}</TD>
                    <TD>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={post.state} label={POST_STATE_LABELS[post.state]} />
                        {post.agent && (
                          <span
                            title={`Created by ${post.agent.client_name ?? "a Claude agent"} through the Studio connector${post.agent.locked_at ? "; edited in Studio, so the agent can't change it" : ""}`}
                          >
                            <Badge tone="violet">{post.state === "published" ? "AI-written" : "AI draft"}</Badge>
                          </span>
                        )}
                      </div>
                    </TD>
                    <TD align="center">
                      <ActionButton
                        action={togglePostFeatured.bind(null, post.id)}
                        variant="ghost"
                        size="icon"
                        className={cn("h-8 w-8", post.is_featured ? "text-amber-500 hover:text-amber-600" : "text-zinc-300 hover:text-zinc-500")}
                        title={post.is_featured ? `Remove ${post.title} from featured` : `Mark ${post.title} as featured`}
                      >
                        <StudioIcon name="Star" className="h-4 w-4" fill={post.is_featured ? "currentColor" : "none"} />
                      </ActionButton>
                    </TD>
                    <TD className="hidden whitespace-nowrap text-xs sm:table-cell">
                      {post.published_at && post.state !== "draft" ? (
                        <time dateTime={post.published_at} title={formatDateTime(post.published_at)} className={post.state === "scheduled" ? "text-blue-700" : undefined}>
                          {post.state === "scheduled" ? formatDateTime(post.published_at) : formatDate(post.published_at)}
                        </time>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </TD>
                    <TD className="hidden text-xs lg:table-cell" align="right">
                      {post.reading_time_minutes ? `${post.reading_time_minutes} min` : "—"}
                    </TD>
                    <TD className="hidden whitespace-nowrap text-xs text-zinc-500 xl:table-cell">
                      <time dateTime={post.updated_at} title={formatDateTime(post.updated_at)}>
                        {timeAgo(post.updated_at)}
                      </time>
                    </TD>
                    <TD align="right">
                      <div className="flex items-center justify-end gap-1">
                        {post.state !== "draft" && (
                          <ActionButton
                            action={unpublishPost.bind(null, post.id)}
                            confirm={`Move “${post.title}” back to drafts? It will disappear from the blog.`}
                            size="sm"
                            variant="ghost"
                          >
                            Unpublish
                          </ActionButton>
                        )}
                        {post.state === "published" && (
                          <Link
                            href={`/news/${post.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                            title="View on site"
                            aria-label={`View ${post.title} on the site`}
                          >
                            <StudioIcon name="ExternalLink" className="h-4 w-4" />
                          </Link>
                        )}
                        <Link
                          href={`${BASE}/${post.id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                          title="Edit"
                          aria-label={`Edit ${post.title}`}
                        >
                          <StudioIcon name="Pencil" className="h-4 w-4" />
                        </Link>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} basePath={BASE} searchParams={sp} />
          </>
        )}
      </Card>
    </>
  );
}
