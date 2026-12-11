-- =============================================================================
-- HeyJohnry Studio — keep internal columns out of the public API
--
-- RLS decides which ROWS the public key can read; it cannot hide COLUMNS.
-- These tables are publicly readable but carry admin-only fields:
--   seo_pages.notes                         internal notes
--   redirects.notes / hit_count / last_hit_at internal notes and stats
--   site_settings.updated_by                 admin user id
--   services.price_label                     must stay private while
--                                            show_pricing is off
-- anon now gets column-level SELECT on the public fields only, and a generated
-- services.public_price_label exposes the price only when pricing is shown.
-- New columns added later are NOT readable by anon until granted here.
--
-- The "public reads" policies on these four tables are narrowed to anon:
-- the project's auth users are shared with another app, and its signed-in
-- users have no reason to read these rows. Studio admins keep full access
-- through the existing "admins manage …" policies (authenticated role).
-- Idempotent.
-- =============================================================================

-- services ------------------------------------------------------------------
alter table public.services
  add column if not exists public_price_label text
  generated always as (case when show_pricing then price_label end) stored;

revoke select on table public.services from anon;
grant select (id, slug, title, summary, description, icon, badge, outcomes, public_price_label, show_pricing,
              is_featured, cta_label, cta_href, status, display_order, created_at, updated_at)
  on table public.services to anon;

drop policy if exists "public reads services" on public.services;
create policy "public reads services" on public.services
  for select to anon using (status = 'published');

-- seo_pages -----------------------------------------------------------------
revoke select on table public.seo_pages from anon;
grant select (id, path, title, description, og_title, og_description, og_image_url, canonical_url, robots_index,
              robots_follow, include_in_sitemap, sitemap_priority, change_frequency, created_at, updated_at)
  on table public.seo_pages to anon;

drop policy if exists "public reads seo_pages" on public.seo_pages;
create policy "public reads seo_pages" on public.seo_pages
  for select to anon using (true);

-- redirects -----------------------------------------------------------------
revoke select on table public.redirects from anon;
grant select (id, source_path, destination, status_code, is_active)
  on table public.redirects to anon;

drop policy if exists "public reads redirects" on public.redirects;
create policy "public reads redirects" on public.redirects
  for select to anon using (is_active);

-- site_settings ---------------------------------------------------------------
revoke select on table public.site_settings from anon;
grant select (key, value, is_public, created_at, updated_at)
  on table public.site_settings to anon;

drop policy if exists "public reads public settings" on public.site_settings;
create policy "public reads public settings" on public.site_settings
  for select to anon using (is_public);
