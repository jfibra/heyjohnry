import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import { listBlogCategories } from "@/lib/studio/queries/cms-content";
import { PageHeader } from "@/components/studio/ui/primitives";
import { PostForm } from "@/components/studio/cms/blog/PostForm";
import { savePost } from "../actions";

export const metadata: Metadata = { title: "New post" };

export default async function NewPostPage() {
  const { supabase, profile } = await requireAdmin();
  const categories = await listBlogCategories(supabase);

  return (
    <>
      <PageHeader
        title="New post"
        description="Write in Markdown. Save a draft, publish now, or schedule it for later."
        breadcrumbs={[{ label: "Website" }, { label: "Blog", href: "/studio/website/blog" }, { label: "New post" }]}
      />
      <PostForm
        post={null}
        tags={[]}
        state="draft"
        autoReadingMinutes={null}
        categories={categories.map(({ id, name }) => ({ id, name }))}
        defaultAuthor={profile.full_name ?? ""}
        action={savePost}
      />
    </>
  );
}
