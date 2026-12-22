/**
 * Field limits for blog posts, shared by Studio's editor (savePost) and the
 * MCP connector's create_post / update_post, so both refuse the same input.
 */
export const POST_LIMITS = {
  title: 220,
  slug: 120,
  excerpt: 600,
  content: 200_000,
  seoTitle: 120,
  seoDescription: 320,
  author: 120,
  tags: 20,
  tagLength: 60,
} as const;
