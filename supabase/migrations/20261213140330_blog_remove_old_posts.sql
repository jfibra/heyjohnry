-- Remove the four posts deleted from content/blog on 2026-12-13 (three were
-- published; "how-much-does-it-cost-to-hire-a-web-developer" was a draft and
-- never reached the database) and send the published ones' addresses to the
-- closest pages with permanent redirects (Studio → SEO → Redirects), so
-- search results and links to them don't end on a 404. Their tags go with
-- them (blog_post_tags cascades); categories and tags themselves are kept.
-- The Markdown stays in git history. Safe to run more than once.

delete from public.blog_posts
where slug in (
  'architecting-high-performance-nextjs-web-apps-2026',
  'future-of-fullstack-ai-integrations',
  'why-clean-code-and-seo-driven-architecture-matters',
  'how-much-does-it-cost-to-hire-a-web-developer'
);

insert into public.redirects (source_path, destination, status_code, notes)
values
  ('/news/architecting-high-performance-nextjs-web-apps-2026', '/services/nextjs-development', 301, 'Blog post removed 2026-12-13'),
  ('/news/future-of-fullstack-ai-integrations', '/services', 301, 'Blog post removed 2026-12-13'),
  ('/news/why-clean-code-and-seo-driven-architecture-matters', '/services', 301, 'Blog post removed 2026-12-13')
on conflict (source_path) do update set
  destination = excluded.destination,
  status_code = excluded.status_code,
  is_active = true,
  notes = excluded.notes,
  updated_at = now();
