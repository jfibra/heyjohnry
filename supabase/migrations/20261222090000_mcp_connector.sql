-- =============================================================================
-- HeyJohnry Studio MCP connector (src/lib/mcp, /api/mcp, /api/oauth/*)
--
-- 1. blog_post_origins: one row for every post a Claude agent created through
--    the connector. Kept out of blog_posts on purpose: the public policy lets
--    anyone read published blog_posts rows, and which posts an agent wrote and
--    which account created them is Studio-only information. The row survives
--    the post (post_id is set to null when the post is deleted), so the daily
--    create limit counts creates, not posts that still exist. locked_at is set
--    when an administrator saves or unpublishes the post in Studio; from then
--    on the agent can't change it.
--
-- 2. OAuth 2.1 authorization server state for the connector: registered
--    clients (dynamic client registration), single-use authorization codes,
--    grants (one per connected app and administrator, revocable in
--    Studio -> Settings -> Connected apps) and access/refresh tokens. Codes and
--    tokens are stored only as SHA-256 digests. Service role only, except
--    that administrators can list clients and grants and revoke grants.
--
-- The server-side code checks admin_profiles.is_active on every request, so
-- deactivating an administrator also cuts off their connected apps.
-- Idempotent.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Agent-created posts
-- ---------------------------------------------------------------------------
create table if not exists public.blog_post_origins (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid unique references public.blog_posts (id) on delete set null,
  source      text not null default 'claude-agent' check (source in ('claude-agent')),
  created_by  uuid references auth.users (id) on delete set null,
  client_id   text,
  client_name text check (client_name is null or char_length(client_name) <= 200),
  created_at  timestamptz not null default now(),
  locked_at   timestamptz
);

create index if not exists blog_post_origins_creator_idx on public.blog_post_origins (created_by, created_at desc);

alter table public.blog_post_origins enable row level security;
revoke all on table public.blog_post_origins from public, anon, authenticated;
grant select on table public.blog_post_origins to authenticated;
grant update (locked_at) on table public.blog_post_origins to authenticated;
grant all on table public.blog_post_origins to service_role;

drop policy if exists "admins read blog_post_origins" on public.blog_post_origins;
create policy "admins read blog_post_origins" on public.blog_post_origins
  for select to authenticated using ((select public.studio_is_admin()));

drop policy if exists "admins lock blog_post_origins" on public.blog_post_origins;
create policy "admins lock blog_post_origins" on public.blog_post_origins
  for update to authenticated
  using ((select public.studio_is_admin()))
  with check ((select public.studio_is_admin()));

comment on table public.blog_post_origins is
  'Posts created by a Claude agent through the Studio MCP connector. locked_at: an administrator saved the post in Studio, so the agent can no longer edit it.';

-- ---------------------------------------------------------------------------
-- 2. OAuth clients, codes, grants and tokens
-- ---------------------------------------------------------------------------
create table if not exists public.mcp_oauth_clients (
  client_id        text primary key check (char_length(client_id) between 8 and 100),
  client_name      text not null check (char_length(client_name) between 1 and 200),
  redirect_uris    text[] not null check (cardinality(redirect_uris) between 1 and 10),
  client_uri       text check (client_uri is null or char_length(client_uri) <= 500),
  software_id      text check (software_id is null or char_length(software_id) <= 200),
  software_version text check (software_version is null or char_length(software_version) <= 100),
  created_at       timestamptz not null default now(),
  last_used_at     timestamptz
);

create table if not exists public.mcp_oauth_grants (
  id           uuid primary key default gen_random_uuid(),
  client_id    text not null references public.mcp_oauth_clients (client_id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  scope        text not null check (char_length(scope) between 1 and 200),
  resource     text not null check (char_length(resource) between 8 and 500),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz,
  revoked_by   uuid references auth.users (id) on delete set null
);

create index if not exists mcp_oauth_grants_user_idx on public.mcp_oauth_grants (user_id, client_id) where revoked_at is null;

create table if not exists public.mcp_oauth_codes (
  code_hash      text primary key check (char_length(code_hash) = 64),
  client_id      text not null references public.mcp_oauth_clients (client_id) on delete cascade,
  user_id        uuid not null references auth.users (id) on delete cascade,
  redirect_uri   text not null,
  code_challenge text not null check (char_length(code_challenge) between 43 and 128),
  scope          text not null,
  resource       text not null,
  expires_at     timestamptz not null,
  used_at        timestamptz,
  created_at     timestamptz not null default now()
);

create index if not exists mcp_oauth_codes_expires_idx on public.mcp_oauth_codes (expires_at);

create table if not exists public.mcp_oauth_tokens (
  token_hash text primary key check (char_length(token_hash) = 64),
  grant_id   uuid not null references public.mcp_oauth_grants (id) on delete cascade,
  kind       text not null check (kind in ('access', 'refresh')),
  expires_at timestamptz not null,
  used_at    timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mcp_oauth_tokens_grant_idx on public.mcp_oauth_tokens (grant_id, expires_at);

alter table public.mcp_oauth_clients enable row level security;
alter table public.mcp_oauth_grants enable row level security;
alter table public.mcp_oauth_codes enable row level security;
alter table public.mcp_oauth_tokens enable row level security;

revoke all on table public.mcp_oauth_clients, public.mcp_oauth_grants, public.mcp_oauth_codes, public.mcp_oauth_tokens
  from public, anon, authenticated;
grant all on table public.mcp_oauth_clients, public.mcp_oauth_grants, public.mcp_oauth_codes, public.mcp_oauth_tokens
  to service_role;

-- Studio -> Settings -> Connected apps lists clients and grants and revokes grants.
grant select on table public.mcp_oauth_clients, public.mcp_oauth_grants to authenticated;
grant update (revoked_at, revoked_by) on table public.mcp_oauth_grants to authenticated;

drop policy if exists "admins read mcp_oauth_clients" on public.mcp_oauth_clients;
create policy "admins read mcp_oauth_clients" on public.mcp_oauth_clients
  for select to authenticated using ((select public.studio_is_admin()));

drop policy if exists "admins read mcp_oauth_grants" on public.mcp_oauth_grants;
create policy "admins read mcp_oauth_grants" on public.mcp_oauth_grants
  for select to authenticated using ((select public.studio_is_admin()));

drop policy if exists "admins revoke mcp_oauth_grants" on public.mcp_oauth_grants;
create policy "admins revoke mcp_oauth_grants" on public.mcp_oauth_grants
  for update to authenticated
  using ((select public.studio_is_admin()))
  with check ((select public.studio_is_admin()));

comment on table public.mcp_oauth_clients is 'OAuth clients registered through dynamic client registration for the Studio MCP connector.';
comment on table public.mcp_oauth_grants is 'One connected app per client and administrator. revoked_at cuts off every token of the grant.';
comment on table public.mcp_oauth_codes is 'Single-use authorization codes (SHA-256 digests), valid for five minutes.';
comment on table public.mcp_oauth_tokens is 'Access (1 hour) and refresh (30 days, rotated on use) tokens, stored as SHA-256 digests.';
