-- Free website audit: /tools/website-audit and its sibling pages.
--
-- 1. audits: one row per audit run. Holds the address, scores and the full
--    report for the 24-hour cache and the 30-day share link. No IP
--    addresses or visitor data. Only the service role can read or write it.
-- 2. leads: audit report requests (email / PDF) are stored as leads with
--    source 'audit_tool', a link to the audit and the follow-up consent.
--    Studio admins get a notification for each one.
-- 3. developer_tools: a new "SEO" category and the five audit pages.

-- ---------------------------------------------------------------------------
-- 1. audits
-- ---------------------------------------------------------------------------
create table if not exists public.audits (
  id          uuid primary key default gen_random_uuid(),
  url         text not null check (char_length(url) between 8 and 2048),
  final_url   text not null check (char_length(final_url) between 8 and 2048),
  domain      text not null check (char_length(domain) between 1 and 253),
  mode        text not null default 'full' check (mode in ('full', 'meta')),
  scores      jsonb not null,
  grade       text not null check (grade in ('A', 'B', 'C', 'D', 'F')),
  report      jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists audits_url_idx on public.audits (url, mode, created_at desc);
create index if not exists audits_domain_idx on public.audits (domain, created_at desc);
create index if not exists audits_created_idx on public.audits (created_at);

alter table public.audits enable row level security;
revoke all on table public.audits from public, anon, authenticated;
grant all on table public.audits to service_role;

comment on table public.audits is
  'Website audit results (free SEO audit tool). Service role only; rows older than 30 days are deleted by the daily cron.';

-- ---------------------------------------------------------------------------
-- 2. leads from the audit tool
-- ---------------------------------------------------------------------------
alter table public.leads drop constraint if exists leads_source_check;
alter table public.leads add constraint leads_source_check
  check (source in ('website_form', 'manual', 'referral', 'email', 'social', 'audit_tool', 'other'));

alter table public.leads add column if not exists audit_id uuid references public.audits (id) on delete set null;
alter table public.leads add column if not exists follow_up_consent boolean;

comment on column public.leads.follow_up_consent is
  'Audit tool only: true when the person ticked "you may contact me about these results". Null for other sources.';

create or replace function public.leads_audit_tool_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.notify_admins(
    'lead_new',
    'Website audit report: ' || new.full_name,
    coalesce(nullif(new.description, ''), 'Requested an audit report')
      || case when new.follow_up_consent then ' · OK to follow up' else ' · No follow-up consent' end,
    '/studio/business/leads/' || new.id,
    'info', 'lead', new.id::text, 'lead_new:' || new.id
  );
  return new;
end;
$$;

revoke all on function public.leads_audit_tool_notify() from public, anon, authenticated;

drop trigger if exists leads_audit_tool_notify on public.leads;
create trigger leads_audit_tool_notify after insert on public.leads
  for each row when (new.source = 'audit_tool')
  execute function public.leads_audit_tool_notify();

-- ---------------------------------------------------------------------------
-- 3. SEO tools category and the audit pages
-- ---------------------------------------------------------------------------
alter table public.developer_tools drop constraint if exists developer_tools_category_check;
alter table public.developer_tools add constraint developer_tools_category_check
  check (category in ('Developer', 'Design', 'Images', 'Marketing', 'Productivity', 'SEO', 'Web'));

insert into public.developer_tools (slug, name, description, category, icon_name, badge, tags, is_featured, is_new, status, display_order)
select x.slug, x.name, x.description, x.category, x.icon_name, x.badge, array(select jsonb_array_elements_text(x.tags)),
       x.is_featured, x.is_new, 'published', x.display_order
from jsonb_to_recordset($seed$[
  {"slug":"website-audit","name":"Free Website Audit","description":"Check any website's SEO, speed, mobile, security and lead-readiness in one free report: a 0–100 score, the top 3 fixes and plain-language steps for every issue. No sign-up.","category":"SEO","icon_name":"CheckCircle2","badge":"New","tags":["SEO Audit","Website Checker","Core Web Vitals","Security Headers"],"is_featured":true,"is_new":true,"display_order":5},
  {"slug":"seo-checker","name":"SEO Checker","description":"Check a page's title, meta description, headings, canonical, robots.txt, sitemap, structured data and broken links, with a plain-language fix for each problem.","category":"SEO","icon_name":"Search","badge":null,"tags":["SEO","Meta Tags","Sitemap","Schema"],"is_featured":false,"is_new":true,"display_order":110},
  {"slug":"seo-audit-philippines","name":"SEO Audit Philippines","description":"A free SEO audit for Philippine businesses: see how your site does on Google, on phones and on Messenger or Viber leads, with fixes you can do yourself.","category":"SEO","icon_name":"Compass","badge":null,"tags":["SEO Philippines","Local SEO","Website Audit"],"is_featured":false,"is_new":true,"display_order":120},
  {"slug":"website-speed-test","name":"Website Speed Test","description":"Test a page's speed with Google PageSpeed data: Core Web Vitals (LCP, INP, CLS), server response time, page weight, images and caching, with fixes.","category":"SEO","icon_name":"Gauge","badge":null,"tags":["Page Speed","Core Web Vitals","PageSpeed Insights"],"is_featured":false,"is_new":true,"display_order":130},
  {"slug":"meta-tag-checker","name":"Meta Tag Checker","description":"Check a page's title, meta description and Open Graph and X (Twitter) tags, and preview how the link looks on Google, Facebook, LinkedIn and X.","category":"SEO","icon_name":"FileCode","badge":null,"tags":["Meta Tags","Open Graph","Twitter Card","SERP Preview"],"is_featured":false,"is_new":true,"display_order":140}
]$seed$::jsonb) as x(
  slug text, name text, description text, category text, icon_name text, badge text, tags jsonb,
  is_featured boolean, is_new boolean, display_order integer
)
on conflict (slug) do nothing;
