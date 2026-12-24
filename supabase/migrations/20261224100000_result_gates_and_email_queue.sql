-- Email-gated tool results, mail delivery queue, shareable tool reports,
-- per-tool gate settings, and short-link creator attribution.
--
-- Dry-run safe & idempotent (IF NOT EXISTS / DROP IF EXISTS).
-- Run in a transaction to dry-run before applying to production.

-- ---------------------------------------------------------------------------
-- 1. leads: tool gate metadata, consents with timestamps, unsubscribe & usage
-- ---------------------------------------------------------------------------
alter table public.leads drop constraint if exists leads_source_check;
alter table public.leads add constraint leads_source_check
  check (
    source in ('website_form', 'manual', 'referral', 'email', 'social', 'audit_tool', 'other')
    or source ~ '^tool:[a-z0-9-]+$'
  );

alter table public.leads add column if not exists consent_result boolean;
alter table public.leads add column if not exists consent_result_at timestamptz;
alter table public.leads add column if not exists consent_marketing boolean;
alter table public.leads add column if not exists consent_marketing_at timestamptz;
alter table public.leads add column if not exists tool_slug text;
alter table public.leads add column if not exists tool_name text;
alter table public.leads add column if not exists checked_url text;
alter table public.leads add column if not exists checked_domain text;
alter table public.leads add column if not exists result_score integer;
alter table public.leads add column if not exists result_grade text;
alter table public.leads add column if not exists unsubscribed_at timestamptz;
alter table public.leads add column if not exists unsubscribe_token text;
alter table public.leads add column if not exists last_tool_used_at timestamptz;
alter table public.leads add column if not exists tool_uses_count integer not null default 0;

create index if not exists leads_tool_slug_idx on public.leads (tool_slug, created_at desc) where tool_slug is not null;
create index if not exists leads_email_lower_idx on public.leads (lower(email));
create index if not exists leads_unsubscribed_idx on public.leads (unsubscribed_at) where unsubscribed_at is not null;

-- Notify Studio admins for every new tool-gated lead (source = 'tool:*')
create or replace function public.leads_tool_gate_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.notify_admins(
    'lead_new',
    'Tool lead (' || coalesce(new.tool_name, new.tool_slug, 'tool') || '): ' || new.full_name,
    coalesce(nullif(new.checked_domain, ''), new.email)
      || case when new.result_score is not null then ' · ' || new.result_score || '/100' else '' end
      || case when new.result_grade is not null then ' (' || new.result_grade || ')' else '' end
      || case when coalesce(new.consent_marketing, false) then ' · Marketing OK' else ' · Result only' end,
    '/studio/business/leads/' || new.id,
    'info', 'lead', new.id::text, 'lead_new:' || new.id
  );
  return new;
end;
$$;

revoke all on function public.leads_tool_gate_notify() from public, anon, authenticated;

drop trigger if exists leads_tool_gate_notify on public.leads;
create trigger leads_tool_gate_notify after insert on public.leads
  for each row when (new.source like 'tool:%')
  execute function public.leads_tool_gate_notify();

-- 12-month retention: anonymize tool leads without marketing consent
create or replace function public.leads_anonymize_expired_tool_leads()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  affected integer;
begin
  update public.leads
  set
    full_name = 'Anonymized Visitor',
    email = 'anonymized-' || id::text || '@redacted.invalid',
    phone = null,
    company = null,
    unsubscribe_token = null
  where (source like 'tool:%' or source = 'audit_tool')
    and coalesce(consent_marketing, false) = false
    and coalesce(follow_up_consent, false) = false
    and email not like 'anonymized-%@redacted.invalid'
    and coalesce(last_tool_used_at, created_at) < now() - interval '12 months';

  get diagnostics affected = row_count;
  return affected;
end;
$$;

revoke all on function public.leads_anonymize_expired_tool_leads() from public, anon, authenticated;
grant execute on function public.leads_anonymize_expired_tool_leads() to service_role;

-- ---------------------------------------------------------------------------
-- 2. developer_tools: per-tool email gate settings
-- ---------------------------------------------------------------------------
alter table public.developer_tools add column if not exists email_gate text not null default 'off'
  check (email_gate in ('off', 'optional', 'required'));
alter table public.developer_tools add column if not exists gate_heading text;
alter table public.developer_tools add column if not exists gate_button_text text;

-- Allow public readers to read gate configuration columns alongside existing tool columns
grant select (email_gate, gate_heading, gate_button_text) on public.developer_tools to anon, authenticated;

-- Ensure the remaining Group C developer utilities exist in developer_tools so Studio can manage their gates
insert into public.developer_tools (slug, name, description, category, icon_name, tags, status, display_order, email_gate)
values
  ('regex-tester', 'Regex Tester & Debugger', 'Test regular expressions with live match highlighting, capture groups, and common patterns.', 'Developer', 'Regex', array['Regex', 'Developer', 'Text'], 'published', 31, 'optional'),
  ('unix-timestamp-converter', 'Unix Timestamp Converter', 'Convert Unix epoch timestamps to human-readable UTC and local dates and back.', 'Developer', 'Clock', array['Timestamp', 'Epoch', 'Developer'], 'published', 32, 'optional'),
  ('uuid-generator', 'UUID Generator', 'Generate RFC 4122 v4 and v7 UUIDs in bulk with one-click copy.', 'Developer', 'Fingerprint', array['UUID', 'GUID', 'Developer'], 'published', 33, 'optional')
on conflict (slug) do nothing;

-- Seed per-group defaults (safe to re-run; only updates rows still at default 'off' except never-gated)
update public.developer_tools
set email_gate = 'required'
where slug in (
  -- Group A: URL checkers
  'website-audit', 'seo-checker', 'seo-audit-philippines', 'website-speed-test',
  'meta-tag-checker', 'broken-link-checker', 'http-header-checker', 'redirect-checker',
  'xml-sitemap-generator', 'robots-txt-generator',
  -- Group B: Generators
  'qr-code-generator', 'link-shortener', 'og-image-generator', 'favicon-generator',
  'color-palette-generator', 'utm-builder', 'schema-markup-generator',
  'image-compressor', 'image-resizer'
) and email_gate = 'off';

update public.developer_tools
set email_gate = 'optional'
where slug in (
  -- Group C: Text utilities
  'json-formatter', 'base64-encode-decode', 'url-encode-decode', 'regex-tester',
  'unix-timestamp-converter', 'uuid-generator', 'word-counter', 'serp-snippet-preview'
) and email_gate = 'off';

-- Security tools are never gated
update public.developer_tools
set email_gate = 'off'
where slug in ('password-generator', 'jwt-decoder', 'hash-generator');

-- ---------------------------------------------------------------------------
-- 3. tool_email_queue: delivery log, 10-min dedup & retry queue
-- ---------------------------------------------------------------------------
create table if not exists public.tool_email_queue (
  id             uuid primary key default gen_random_uuid(),
  lead_id        uuid references public.leads (id) on delete set null,
  to_email       text not null,
  tool_slug      text not null,
  dedupe_key     text not null,
  subject        text not null,
  text_body      text not null,
  html_body      text not null,
  attachments    jsonb not null default '[]'::jsonb,
  status         text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'suppressed')),
  attempts       integer not null default 0,
  last_error     text,
  next_retry_at  timestamptz,
  sent_at        timestamptz,
  created_at     timestamptz not null default now()
);

create index if not exists tool_email_queue_dedupe_idx on public.tool_email_queue (dedupe_key, created_at desc);
create index if not exists tool_email_queue_retry_idx on public.tool_email_queue (status, next_retry_at) where status = 'pending';
create index if not exists tool_email_queue_created_idx on public.tool_email_queue (created_at);

alter table public.tool_email_queue enable row level security;
revoke all on table public.tool_email_queue from public, anon, authenticated;
grant all on table public.tool_email_queue to service_role;

-- ---------------------------------------------------------------------------
-- 4. tool_result_reports: 30-day shareable noindex interactive reports (Group A)
-- ---------------------------------------------------------------------------
create table if not exists public.tool_result_reports (
  id          uuid primary key default gen_random_uuid(),
  tool_slug   text not null,
  tool_name   text not null,
  url         text not null,
  domain      text not null,
  headline    text not null,
  score       integer,
  grade       text,
  payload     jsonb not null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '30 days')
);

create index if not exists tool_result_reports_expires_idx on public.tool_result_reports (expires_at);
create index if not exists tool_result_reports_tool_idx on public.tool_result_reports (tool_slug, created_at desc);

alter table public.tool_result_reports enable row level security;
revoke all on table public.tool_result_reports from public, anon, authenticated;
grant all on table public.tool_result_reports to service_role;

-- ---------------------------------------------------------------------------
-- 5. short_links: creator lead attribution & source (link | qr | bulk)
-- ---------------------------------------------------------------------------
alter table public.short_links add column if not exists creator_lead_id uuid references public.leads (id) on delete set null;
alter table public.short_links add column if not exists creator_email text;
alter table public.short_links add column if not exists source text not null default 'link'
  check (source in ('link', 'qr', 'bulk'));

create index if not exists short_links_source_idx on public.short_links (source, created_at desc);
create index if not exists short_links_creator_idx on public.short_links (creator_lead_id) where creator_lead_id is not null;
