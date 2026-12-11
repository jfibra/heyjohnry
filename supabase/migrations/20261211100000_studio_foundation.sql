-- =============================================================================
-- HeyJohnry Studio — 1. Foundation
-- Admin accounts, authorization helpers, site settings, notifications,
-- activity log.
--
-- Security model
--   * Only rows in public.admin_profiles with is_active = true are admins.
--   * public.studio_is_admin() / public.studio_is_owner() are SECURITY DEFINER helpers used
--     by every RLS policy. Client-provided role claims are never trusted.
--   * The anon role gets no access to private tables at all (grants revoked),
--     RLS is enabled everywhere as a second layer.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- ---------------------------------------------------------------------------
create or replace function public.studio_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin profiles (the allowlist)
-- ---------------------------------------------------------------------------
create table if not exists public.admin_profiles (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  email              text not null,
  full_name          text,
  professional_title text,
  avatar_url         text,
  phone              text,
  role               text not null default 'admin' check (role in ('owner', 'admin')),
  is_active          boolean not null default true,
  preferences        jsonb not null default '{}'::jsonb,
  last_sign_in_at    timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create unique index if not exists admin_profiles_email_key on public.admin_profiles (lower(email));

drop trigger if exists admin_profiles_updated_at on public.admin_profiles;
create trigger admin_profiles_updated_at
  before update on public.admin_profiles
  for each row execute function public.studio_set_updated_at();

-- ---------------------------------------------------------------------------
-- Authorization helpers
-- ---------------------------------------------------------------------------
create or replace function public.studio_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_profiles ap
    where ap.user_id = (select auth.uid())
      and ap.is_active
  );
$$;

create or replace function public.studio_is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_profiles ap
    where ap.user_id = (select auth.uid())
      and ap.is_active
      and ap.role = 'owner'
  );
$$;

-- True when the current request is made with the service-role (secret) key.
create or replace function public.studio_is_service_role()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  ) = 'service_role';
$$;

revoke all on function public.studio_is_admin() from public, anon;
revoke all on function public.studio_is_owner() from public, anon;
revoke all on function public.studio_is_service_role() from public, anon;
grant execute on function public.studio_is_admin() to authenticated, service_role;
grant execute on function public.studio_is_owner() to authenticated, service_role;
grant execute on function public.studio_is_service_role() to authenticated, service_role;

alter table public.admin_profiles enable row level security;

drop policy if exists "admins read admin profiles" on public.admin_profiles;
create policy "admins read admin profiles"
  on public.admin_profiles for select
  to authenticated
  using ((select public.studio_is_admin()) or user_id = (select auth.uid()));

-- Admins may edit their own profile. Column grants below stop them from
-- touching role / is_active / email; those change only through the owner-only
-- server path (service role).
drop policy if exists "admins update own profile" on public.admin_profiles;
create policy "admins update own profile"
  on public.admin_profiles for update
  to authenticated
  using (user_id = (select auth.uid()) and (select public.studio_is_admin()))
  with check (user_id = (select auth.uid()));

revoke all on table public.admin_profiles from anon, authenticated;
grant select on table public.admin_profiles to authenticated;
grant update (full_name, professional_title, avatar_url, phone, preferences)
  on table public.admin_profiles to authenticated;
grant all on table public.admin_profiles to service_role;

-- ---------------------------------------------------------------------------
-- Admin activity log (append-only)
-- ---------------------------------------------------------------------------
create table if not exists public.admin_activity_logs (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references auth.users (id) on delete set null,
  actor_email text,
  action      text not null check (char_length(action) between 1 and 80),
  entity_type text,
  entity_id   text,
  summary     text,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists admin_activity_logs_created_idx on public.admin_activity_logs (created_at desc);
create index if not exists admin_activity_logs_entity_idx on public.admin_activity_logs (entity_type, entity_id);

alter table public.admin_activity_logs enable row level security;

drop policy if exists "admins read activity" on public.admin_activity_logs;
create policy "admins read activity"
  on public.admin_activity_logs for select
  to authenticated
  using ((select public.studio_is_admin()));

drop policy if exists "admins append own activity" on public.admin_activity_logs;
create policy "admins append own activity"
  on public.admin_activity_logs for insert
  to authenticated
  with check ((select public.studio_is_admin()) and actor_id = (select auth.uid()));

revoke all on table public.admin_activity_logs from anon, authenticated;
grant select, insert on table public.admin_activity_logs to authenticated;
grant all on table public.admin_activity_logs to service_role;

-- ---------------------------------------------------------------------------
-- Site settings (singleton documents keyed by name)
--   is_public = true  -> readable by the public website (no secrets!)
-- ---------------------------------------------------------------------------
create table if not exists public.site_settings (
  key        text primary key check (key ~ '^[a-z][a-z0-9_]{1,62}$'),
  value      jsonb not null default '{}'::jsonb,
  is_public  boolean not null default false,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists site_settings_updated_at on public.site_settings;
create trigger site_settings_updated_at
  before update on public.site_settings
  for each row execute function public.studio_set_updated_at();

alter table public.site_settings enable row level security;

-- Note: policies that apply to anon must not call studio_is_admin() (anon has no
-- EXECUTE on it); admin access comes from the separate policy below.
drop policy if exists "public reads public settings" on public.site_settings;
create policy "public reads public settings"
  on public.site_settings for select
  to anon, authenticated
  using (is_public);

drop policy if exists "admins manage settings" on public.site_settings;
create policy "admins manage settings"
  on public.site_settings for all
  to authenticated
  using ((select public.studio_is_admin()))
  with check ((select public.studio_is_admin()));

revoke all on table public.site_settings from anon, authenticated;
grant select on table public.site_settings to anon;
grant select, insert, update, delete on table public.site_settings to authenticated;
grant all on table public.site_settings to service_role;

-- ---------------------------------------------------------------------------
-- Admin notifications (one row per recipient)
-- ---------------------------------------------------------------------------
create table if not exists public.admin_notifications (
  id           uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users (id) on delete cascade,
  type         text not null check (char_length(type) between 1 and 60),
  title        text not null,
  body         text,
  link         text,
  severity     text not null default 'info' check (severity in ('info', 'success', 'warning', 'critical')),
  entity_type  text,
  entity_id    text,
  dedupe_key   text,
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);

create index if not exists admin_notifications_recipient_idx
  on public.admin_notifications (recipient_id, created_at desc);
create index if not exists admin_notifications_unread_idx
  on public.admin_notifications (recipient_id) where read_at is null;
create unique index if not exists admin_notifications_dedupe_key
  on public.admin_notifications (recipient_id, dedupe_key) where dedupe_key is not null;

alter table public.admin_notifications enable row level security;

drop policy if exists "admins read own notifications" on public.admin_notifications;
create policy "admins read own notifications"
  on public.admin_notifications for select
  to authenticated
  using (recipient_id = (select auth.uid()) and (select public.studio_is_admin()));

drop policy if exists "admins update own notifications" on public.admin_notifications;
create policy "admins update own notifications"
  on public.admin_notifications for update
  to authenticated
  using (recipient_id = (select auth.uid()) and (select public.studio_is_admin()))
  with check (recipient_id = (select auth.uid()));

drop policy if exists "admins delete own notifications" on public.admin_notifications;
create policy "admins delete own notifications"
  on public.admin_notifications for delete
  to authenticated
  using (recipient_id = (select auth.uid()) and (select public.studio_is_admin()));

revoke all on table public.admin_notifications from anon, authenticated;
grant select, delete on table public.admin_notifications to authenticated;
grant update (read_at) on table public.admin_notifications to authenticated;
grant all on table public.admin_notifications to service_role;

-- Fan a notification out to every active admin, honouring each admin's
-- preferences->'notifications'->>type = 'false' opt-out.
create or replace function public.notify_admins(
  p_type        text,
  p_title       text,
  p_body        text default null,
  p_link        text default null,
  p_severity    text default 'info',
  p_entity_type text default null,
  p_entity_id   text default null,
  p_dedupe_key  text default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.admin_notifications
    (recipient_id, type, title, body, link, severity, entity_type, entity_id, dedupe_key)
  select ap.user_id, p_type, left(p_title, 200), left(p_body, 1000), p_link,
         coalesce(p_severity, 'info'), p_entity_type, p_entity_id, p_dedupe_key
  from public.admin_profiles ap
  where ap.is_active
    and coalesce(ap.preferences -> 'notifications' ->> p_type, 'true') <> 'false'
  on conflict (recipient_id, dedupe_key) where dedupe_key is not null do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.notify_admins(text, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.notify_admins(text, text, text, text, text, text, text, text) to service_role;

-- Authenticated admins may raise notifications too (e.g. manual reminders),
-- through this checked wrapper.
create or replace function public.studio_notify(
  p_type text, p_title text, p_body text default null, p_link text default null,
  p_severity text default 'info', p_entity_type text default null,
  p_entity_id text default null, p_dedupe_key text default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.studio_is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return public.notify_admins(p_type, p_title, p_body, p_link, p_severity, p_entity_type, p_entity_id, p_dedupe_key);
end;
$$;

revoke all on function public.studio_notify(text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.studio_notify(text, text, text, text, text, text, text, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Default settings documents
-- ---------------------------------------------------------------------------
insert into public.site_settings (key, value, is_public) values
  ('analytics', jsonb_build_object(
     'enabled', true,
     'consent_mode', 'notice',          -- off | notice | opt_in
     'respect_gpc', true,               -- honour Global Privacy Control / DNT
     'raw_retention_days', 395,         -- raw sessions/pageviews/events
     'live_window_minutes', 5,
     'exclude_studio_browsers', true,   -- skip browsers that signed in to Studio
     'timezone', 'Asia/Manila'
   ), true),
  ('notifications', jsonb_build_object(
     'email_on_new_lead', true,
     'lead_email_recipient', 'build@heyjohnry.com',
     'deadline_days_ahead', 3,
     'follow_up_reminders', true,
     'analytics_milestones', true
   ), false),
  ('monitoring', jsonb_build_object(
     'uptime_enabled', true,
     'target_url', 'https://heyjohnry.com',
     'slow_response_ms', 2500,
     'alert_on_down', true
   ), false),
  ('integrations', jsonb_build_object(
     'search_console', jsonb_build_object('property', 'sc-domain:heyjohnry.com'),
     'email_provider', 'smtp'
   ), false)
on conflict (key) do nothing;
