/** Publication state of a blog post (client + server safe). */
export type PostState = "draft" | "scheduled" | "published";

export const POST_STATE_LABELS: Record<PostState, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  published: "Published",
};

/**
 * The public site shows a post only when status = 'published' and
 * published_at <= now() (RLS), so a future date means "scheduled".
 */
export function postState(status: string, publishedAt: string | null, now: number): PostState {
  if (status !== "published" || !publishedAt) return "draft";
  return new Date(publishedAt).getTime() > now ? "scheduled" : "published";
}
