import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/studio/auth";
import { param, type StudioPageProps } from "@/lib/studio/page";
import { formatDateTime } from "@/lib/studio/format";
import { getBlogPost, listBlogCategories, zId } from "@/lib/studio/queries/cms-content";
import { readingMinutes } from "@/components/content/Markdown";
import { StudioIcon } from "@/components/studio/icons";
import { ButtonLink, Notice, PageHeader } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { PostForm } from "@/components/studio/cms/blog/PostForm";
import { POST_STATE_LABELS } from "@/components/studio/cms/blog/state";
import { deletePost, savePost } from "../actions";

export const metadata: Metadata = { title: "Edit post" };

export default async function EditPostPage({ params, searchParams }: StudioPageProps<{ id: string }>) {
  const { supabase, profile } = await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!zId.safeParse(id).success) notFound();

  const [record, categories] = await Promise.all([getBlogPost(supabase, id), listBlogCategories(supabase)]);
  if (!record) notFound();
  const { post, tags, state, agent } = record;

  return (
    <>
      <PageHeader
        title={post.title}
        description={`${POST_STATE_LABELS[state]} · last updated ${formatDateTime(post.updated_at)}`}
        breadcrumbs={[{ label: "Website" }, { label: "Blog", href: "/studio/website/blog" }, { label: post.title }]}
        actions={
          <>
            {state === "published" && (
              <ButtonLink href={`/news/${post.slug}`} target="_blank" rel="noopener noreferrer" size="sm">
                <StudioIcon name="ExternalLink" className="h-4 w-4" /> View on site
              </ButtonLink>
            )}
            <ActionButton
              action={deletePost.bind(null, post.id)}
              confirm={`Delete “${post.title}”? This cannot be undone.`}
              variant="ghost"
              size="sm"
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <StudioIcon name="Trash2" className="h-4 w-4" /> Delete
            </ActionButton>
          </>
        }
      />

      {param(sp, "created") === "1" && (
        <Notice tone="success" title="Post created" className="mb-6">
          {state === "published" ? "It is live on the blog." : state === "scheduled" ? "It will go live at the scheduled time." : "It is saved as a draft."}
        </Notice>
      )}

      {agent && (
        <Notice tone="info" title="AI draft" className="mb-6">
          Created by {agent.client_name ?? "a Claude agent"} through the Studio connector on {formatDateTime(agent.created_at)}.{" "}
          {agent.locked_at
            ? "It has been saved in Studio, so the agent can no longer change it."
            : "Saving it here locks it, so the agent can no longer change it."}
        </Notice>
      )}

      <PostForm
        post={post}
        tags={tags}
        state={state}
        autoReadingMinutes={readingMinutes(post.content)}
        categories={categories.map(({ id: categoryId, name }) => ({ id: categoryId, name }))}
        defaultAuthor={profile.full_name ?? ""}
        action={savePost}
      />
    </>
  );
}
