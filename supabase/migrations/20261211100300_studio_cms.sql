-- =============================================================================
-- HeyJohnry Studio — 4. Website CMS, SEO, redirects, media storage
--
-- Public website reads only published rows through narrow anon SELECT
-- policies. All writes require an active admin.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Legacy tables from supabase/schema.sql (if they were ever applied here)
-- ---------------------------------------------------------------------------
do $$
begin
  -- Old portfolio table used a TEXT id and no status column: keep it, but out
  -- of the way, so the new CMS table can take the name.
  if to_regclass('public.projects') is not null
     and not exists (select 1 from information_schema.columns
                     where table_schema = 'public' and table_name = 'projects' and column_name = 'status') then
    execute 'alter table public.projects rename to projects_legacy';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Portfolio projects
-- ---------------------------------------------------------------------------
create table if not exists public.projects (
  id               uuid primary key default gen_random_uuid(),
  legacy_id        text unique,
  slug             text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title            text not null check (char_length(title) between 1 and 200),
  tagline          text not null default '',
  description      text not null default '',
  long_description text,
  case_study       text,
  category         text not null default 'General',
  tags             text[] not null default '{}',
  thumbnail_url    text,
  live_url         text,
  github_url       text,
  client_name      text,
  client_location  text,
  badge            text,
  metrics          text[] not null default '{}',
  challenges       text,
  solutions        text,
  is_featured      boolean not null default false,
  status           text not null default 'draft' check (status in ('draft', 'published')),
  display_order    integer not null default 0,
  seo_title        text,
  seo_description  text,
  og_image_url     text,
  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists projects_public_idx on public.projects (status, display_order);

create table if not exists public.project_images (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects (id) on delete cascade,
  url           text not null,
  alt           text,
  caption       text,
  display_order integer not null default 0,
  created_at    timestamptz not null default now()
);

create index if not exists project_images_project_idx on public.project_images (project_id, display_order);

-- ---------------------------------------------------------------------------
-- Services
-- ---------------------------------------------------------------------------
create table if not exists public.services (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title         text not null check (char_length(title) between 1 and 200),
  summary       text,
  description   text not null default '',
  icon          text not null default 'LayoutDashboard',
  badge         text,
  outcomes      text[] not null default '{}',
  price_label   text,
  show_pricing  boolean not null default false,
  is_featured   boolean not null default false,
  cta_label     text,
  cta_href      text,
  status        text not null default 'draft' check (status in ('draft', 'published')),
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists services_public_idx on public.services (status, display_order);

-- ---------------------------------------------------------------------------
-- Blog
-- ---------------------------------------------------------------------------
create table if not exists public.blog_categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (char_length(name) between 1 and 80),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.blog_tags (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique check (char_length(name) between 1 and 60),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  created_at timestamptz not null default now()
);

create table if not exists public.blog_posts (
  id                   uuid primary key default gen_random_uuid(),
  legacy_id            text unique,
  slug                 text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title                text not null check (char_length(title) between 1 and 220),
  excerpt              text not null default '',
  content              text not null default '',
  cover_image_url      text,
  category_id          uuid references public.blog_categories (id) on delete set null,
  author_name          text not null default 'Johnry Fibra',
  status               text not null default 'draft' check (status in ('draft', 'published')),
  published_at         timestamptz,
  reading_time_minutes integer check (reading_time_minutes is null or reading_time_minutes between 1 and 240),
  is_featured          boolean not null default false,
  seo_title            text,
  seo_description      text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index if not exists blog_posts_public_idx on public.blog_posts (status, published_at desc);

create table if not exists public.blog_post_tags (
  post_id uuid not null references public.blog_posts (id) on delete cascade,
  tag_id  uuid not null references public.blog_tags (id) on delete cascade,
  primary key (post_id, tag_id)
);

create index if not exists blog_post_tags_tag_idx on public.blog_post_tags (tag_id);

-- ---------------------------------------------------------------------------
-- Skills & experience
-- ---------------------------------------------------------------------------
create table if not exists public.skill_categories (
  id            uuid primary key default gen_random_uuid(),
  name          text not null unique check (char_length(name) between 1 and 120),
  description   text,
  color         text,
  placement     text not null default 'about' check (placement in ('about', 'homepage', 'both')),
  is_visible    boolean not null default true,
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.skills (
  id               uuid primary key default gen_random_uuid(),
  category_id      uuid not null references public.skill_categories (id) on delete cascade,
  name             text not null check (char_length(name) between 1 and 120),
  level            text not null default 'Proficient' check (level in ('Intermediate', 'Proficient', 'Advanced', 'Specialized')),
  icon             text,
  proficiency      smallint check (proficiency is null or proficiency between 0 and 100),
  years_experience numeric(4, 1) check (years_experience is null or years_experience >= 0),
  is_highlighted   boolean not null default false,
  is_visible       boolean not null default true,
  display_order    integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists skills_category_idx on public.skills (category_id, display_order);

create table if not exists public.experiences (
  id              uuid primary key default gen_random_uuid(),
  legacy_id       text unique,
  role            text not null check (char_length(role) between 1 and 160),
  organization    text not null,
  period          text not null,
  location        text,
  description     text,
  achievements    text[] not null default '{}',
  skills          text[] not null default '{}',
  employment_type text not null default 'Full-time',
  is_visible      boolean not null default true,
  display_order   integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Testimonials, FAQs, developer tools
-- ---------------------------------------------------------------------------
create table if not exists public.testimonials (
  id            uuid primary key default gen_random_uuid(),
  client_name   text not null check (char_length(client_name) between 1 and 160),
  client_title  text,
  company       text,
  content       text not null check (char_length(content) between 1 and 4000),
  avatar_url    text,
  rating        smallint check (rating is null or rating between 1 and 5),
  project_id    uuid references public.projects (id) on delete set null,
  is_featured   boolean not null default false,
  status        text not null default 'draft' check (status in ('draft', 'published')),
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.faqs (
  id            uuid primary key default gen_random_uuid(),
  question      text not null check (char_length(question) between 1 and 500),
  answer        text not null check (char_length(answer) between 1 and 5000),
  placement     text not null default 'homepage',
  status        text not null default 'published' check (status in ('draft', 'published')),
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists faqs_public_idx on public.faqs (placement, status, display_order);

create table if not exists public.developer_tools (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name          text not null check (char_length(name) between 1 and 120),
  description   text not null default '',
  category      text not null default 'Developer'
                check (category in ('Developer', 'Design', 'Images', 'Marketing', 'Productivity', 'Web')),
  icon_name     text not null default 'Wrench',
  badge         text,
  tags          text[] not null default '{}',
  url           text,
  is_featured   boolean not null default false,
  is_new        boolean not null default false,
  status        text not null default 'published' check (status in ('draft', 'published')),
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- SEO overrides, redirects, broken links
-- ---------------------------------------------------------------------------
create table if not exists public.seo_pages (
  id                 uuid primary key default gen_random_uuid(),
  path               text not null unique check (path ~ '^/'),
  title              text,
  description        text,
  og_title           text,
  og_description     text,
  og_image_url       text,
  canonical_url      text,
  robots_index       boolean not null default true,
  robots_follow      boolean not null default true,
  include_in_sitemap boolean not null default true,
  sitemap_priority   numeric(2, 1) check (sitemap_priority is null or sitemap_priority between 0 and 1),
  change_frequency   text check (change_frequency is null or change_frequency in ('always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never')),
  notes              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table if not exists public.redirects (
  id          uuid primary key default gen_random_uuid(),
  source_path text not null unique check (source_path ~ '^/[^?#]*$' and source_path !~ '^/(studio|api|_next)(/|$)'),
  destination text not null check (char_length(destination) between 1 and 2048),
  status_code smallint not null default 308 check (status_code in (301, 302, 307, 308)),
  is_active   boolean not null default true,
  hit_count   integer not null default 0,
  last_hit_at timestamptz,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Link shortener (existing public tool)
-- ---------------------------------------------------------------------------
create table if not exists public.short_links (
  id              uuid primary key default gen_random_uuid(),
  slug            text unique not null,
  destination_url text not null,
  click_count     integer not null default 0,
  active          boolean not null default true,
  expires_at      timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create or replace function public.increment_short_link_click(link_slug text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.short_links set click_count = click_count + 1 where slug = link_slug and active;
$$;

revoke all on function public.increment_short_link_click(text) from public, anon, authenticated;
grant execute on function public.increment_short_link_click(text) to service_role;

-- Redirect hit counter (called by the proxy through the server, service role)
create or replace function public.record_redirect_hit(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.redirects set hit_count = hit_count + 1, last_hit_at = now() where id = p_id;
$$;

revoke all on function public.record_redirect_hit(uuid) from public, anon, authenticated;
grant execute on function public.record_redirect_hit(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['projects', 'services', 'blog_categories', 'blog_posts', 'skill_categories', 'skills',
                           'experiences', 'testimonials', 'faqs', 'developer_tools', 'seo_pages', 'redirects', 'short_links']
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.studio_set_updated_at()',
                   t || '_updated_at', t);
  end loop;
end $$;

-- Keep published_at meaningful for portfolio projects
create or replace function public.projects_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists projects_published_at on public.projects;
create trigger projects_published_at before insert or update on public.projects
  for each row execute function public.projects_published_at();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
-- Admin full access on every CMS table
do $$
declare t text;
begin
  foreach t in array array['projects', 'project_images', 'services', 'blog_categories', 'blog_tags', 'blog_posts',
                           'blog_post_tags', 'skill_categories', 'skills', 'experiences', 'testimonials', 'faqs',
                           'developer_tools', 'seo_pages', 'redirects', 'short_links']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "admins manage %s" on public.%I', t, t);
    execute format('create policy "admins manage %s" on public.%I for all to authenticated using ((select public.studio_is_admin())) with check ((select public.studio_is_admin()))', t, t);
    execute format('drop policy if exists "public reads %s" on public.%I', t, t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select on table public.%I to anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
end $$;

-- Narrow public read policies (published content only)
create policy "public reads projects" on public.projects
  for select to anon, authenticated using (status = 'published');

create policy "public reads project_images" on public.project_images
  for select to anon, authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.status = 'published'));

create policy "public reads services" on public.services
  for select to anon, authenticated using (status = 'published');

create policy "public reads blog_categories" on public.blog_categories
  for select to anon, authenticated using (true);

create policy "public reads blog_tags" on public.blog_tags
  for select to anon, authenticated using (true);

create policy "public reads blog_posts" on public.blog_posts
  for select to anon, authenticated using (status = 'published' and published_at is not null and published_at <= now());

create policy "public reads blog_post_tags" on public.blog_post_tags
  for select to anon, authenticated
  using (exists (select 1 from public.blog_posts p
                 where p.id = post_id and p.status = 'published' and p.published_at is not null and p.published_at <= now()));

create policy "public reads skill_categories" on public.skill_categories
  for select to anon, authenticated using (is_visible);

create policy "public reads skills" on public.skills
  for select to anon, authenticated using (is_visible);

create policy "public reads experiences" on public.experiences
  for select to anon, authenticated using (is_visible);

create policy "public reads testimonials" on public.testimonials
  for select to anon, authenticated using (status = 'published');

create policy "public reads faqs" on public.faqs
  for select to anon, authenticated using (status = 'published');

create policy "public reads developer_tools" on public.developer_tools
  for select to anon, authenticated using (status = 'published');

create policy "public reads seo_pages" on public.seo_pages
  for select to anon, authenticated using (true);

create policy "public reads redirects" on public.redirects
  for select to anon, authenticated using (is_active);

create policy "public reads short_links" on public.short_links
  for select to anon, authenticated
  using (active and (expires_at is null or expires_at > now()));

-- The old schema let anyone insert short links and inquiries with the public
-- key. Inserts now go through server routes using the service role.
do $$
begin
  if to_regclass('public.short_links') is not null then
    execute 'drop policy if exists "Allow public insert on short_links" on public.short_links';
  end if;
  if to_regclass('public.inquiries') is not null then
    execute 'drop policy if exists "Allow public insert into inquiries" on public.inquiries';
    execute 'revoke insert on table public.inquiries from anon';

    -- Preserve any historical inquiries as CRM leads (once), without firing
    -- "new lead" notifications for old submissions.
    execute 'alter table public.leads disable trigger leads_audit_insert';
    insert into public.leads (full_name, email, phone, company, project_type, description, budget_range,
                              timeline, reference_url, status, source, created_at, notification_status)
    select i.name, lower(i.email), i.phone, i.company, i.project_type, coalesce(i.message, ''), i.budget,
           i.timeline, i.reference_url,
           case i.status when 'replied' then 'contacted' when 'archived' then 'archived' else 'new' end,
           'website_form', coalesce(i.created_at, now()), 'skipped'
    from public.inquiries i
    where not exists (
      select 1 from public.leads l
      where lower(l.email) = lower(i.email) and l.created_at = coalesce(i.created_at, now())
    );
    execute 'alter table public.leads enable trigger leads_audit_insert';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Media storage bucket (public read, admin-only write)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('studio-media', 'studio-media', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins read studio media" on storage.objects;
create policy "admins read studio media" on storage.objects
  for select to authenticated
  using (bucket_id = 'studio-media' and (select public.studio_is_admin()));

drop policy if exists "admins upload studio media" on storage.objects;
create policy "admins upload studio media" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'studio-media' and (select public.studio_is_admin()));

drop policy if exists "admins update studio media" on storage.objects;
create policy "admins update studio media" on storage.objects
  for update to authenticated
  using (bucket_id = 'studio-media' and (select public.studio_is_admin()))
  with check (bucket_id = 'studio-media' and (select public.studio_is_admin()));

drop policy if exists "admins delete studio media" on storage.objects;
create policy "admins delete studio media" on storage.objects
  for delete to authenticated
  using (bucket_id = 'studio-media' and (select public.studio_is_admin()));

revoke all on function public.projects_published_at() from public, anon, authenticated;
