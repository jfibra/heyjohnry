-- Link shortener safety (see src/lib/shortlinks/rules.ts).
--
-- 1. Columns for the safety check, private stats and reports.
-- 2. Names are unique regardless of case.
-- 3. The table is no longer readable with the public key: the site reads it on
--    the server, so destinations and stats keys can't be listed by anyone.
-- 4. Older links that break the new rules are turned off. Each one keeps the
--    reason in deactivated_reason; only the totals are printed.
--
-- The lists below are copies of src/config/link-shortener.ts
-- (tests/shortlinks.test.ts checks that they match).

alter table public.short_links
  add column if not exists last_checked_at timestamptz,
  add column if not exists risk_status text not null default 'unchecked',
  add column if not exists stats_key text,
  add column if not exists report_count integer not null default 0,
  add column if not exists deactivated_reason text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'short_links_risk_status_check') then
    alter table public.short_links
      add constraint short_links_risk_status_check check (risk_status in ('safe', 'unsafe', 'unchecked'));
  end if;
end $$;

create unique index if not exists short_links_stats_key_key on public.short_links (stats_key) where stats_key is not null;

do $$
begin
  if exists (select 1 from public.short_links group by lower(slug) having count(*) > 1) then
    raise notice 'short_links: some names differ only by case, so the case-insensitive index was not created';
  else
    create unique index if not exists short_links_slug_lower_key on public.short_links (lower(slug));
  end if;
end $$;

drop policy if exists "public reads short_links" on public.short_links;

with parsed as (
  select
    id,
    slug,
    lower(substring(destination_url from '^([A-Za-z][A-Za-z0-9+.-]*):')) as scheme,
    destination_url ~ '^[A-Za-z][A-Za-z0-9+.-]*://[^/?#]*@' as has_credentials,
    rtrim(lower(substring(destination_url from '^[A-Za-z][A-Za-z0-9+.-]*://(?:[^@/?#]*@)?(\[[^]]*\]|[^/:?#]*)')), '.') as host,
    coalesce(substring(destination_url from '^[A-Za-z][A-Za-z0-9+.-]*://[^/?#]*(/[^?#]*)'), '') as path
  from public.short_links
  where active
),
reasons as (
  select id, case
    when scheme is null or scheme not in ('http', 'https') then 'not an http(s) link'
    when has_credentials then 'user name or password in the link'
    when host is null or host = '' then 'no website address'
    when host ~ '^\[.*\]$' or host ~ '^[0-9.]+$' then 'IP address instead of a domain'
    when host !~ '\.' or host ~ '(^|\.)(localhost|local|internal|intranet|lan|home\.arpa|corp)$' then 'local network address'
    -- SITE_HOSTS
    when host = any (array['heyjohnry.com', 'www.heyjohnry.com']) and path ~* '^/s(/|$)' then 'points to another heyjohnry.com short link'
    -- SHORTENER_HOSTS
    when regexp_replace(host, '^www\.', '') = any (array['bit.ly', 'bitly.com', 'j.mp', 'tinyurl.com', 't.co', 'is.gd', 'v.gd', 'cutt.ly', 'rebrand.ly', 'ow.ly', 'buff.ly', 'goo.su', 'goo.gl', 'shorturl.at', 'rb.gy', 'tiny.cc', 't.ly', 's.id', 'shorte.st', 'adf.ly', 'bl.ink', 'short.io', 'lnkd.in', 'x.co', 'tr.ee', 'qrco.de', 'shorturl.asia', 'clck.ru', 'u.to', 'urlz.fr']) then 'points to another link shortener'
    -- RESERVED_SLUGS
    when lower(slug) = any (array['admin', 'api', 's', 'q', 'go', 'r', 'tools', 'login', 'logout', 'signup', 'dashboard', 'account', 'settings', 'help', 'support', 'about', 'contact', 'blog', 'news', 'static', 'assets', '_next', 'favicon', 'robots', 'sitemap', 'www', 'mail', 'null', 'undefined', 'services', 'projects', 'privacy', 'studio', 'links', 'web-developer-cebu', 'hire-filipino-web-developer', 'indexnow-key', 'llms', 'manifest', 'icon', 'apple-icon', 'stats', 'heyjohnry', 'johnry', 'johnry-fibra', 'official', 'security', 'verify', 'billing', 'payment', 'password']) then 'reserved name'
    -- BLOCKED_SLUG_WORDS
    when exists (
      select 1 from regexp_split_to_table(lower(slug), '[-_]+') as part
      where part = any (array['fuck', 'fucker', 'fucking', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'slut', 'whore', 'nigger', 'nigga', 'faggot', 'fag', 'retard', 'porn', 'xxx', 'sex', 'nude', 'nudes', 'putangina', 'tangina', 'puta', 'gago', 'gaga', 'bobo', 'tanga', 'ulol', 'tarantado', 'kupal', 'pokpok', 'kantot', 'jakol', 'titi', 'puke', 'pekpek'])
    ) or regexp_replace(lower(slug), '[-_]+', '', 'g') = any (array['fuck', 'fucker', 'fucking', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'slut', 'whore', 'nigger', 'nigga', 'faggot', 'fag', 'retard', 'porn', 'xxx', 'sex', 'nude', 'nudes', 'putangina', 'tangina', 'puta', 'gago', 'gaga', 'bobo', 'tanga', 'ulol', 'tarantado', 'kupal', 'pokpok', 'kantot', 'jakol', 'titi', 'puke', 'pekpek']) then 'blocked word in the name'
  end as reason
  from parsed
)
update public.short_links as l
set active = false, deactivated_reason = r.reason
from reasons as r
where r.id = l.id and r.reason is not null;

do $$
declare r record;
begin
  for r in
    select deactivated_reason, count(*) as n from public.short_links
    where deactivated_reason is not null group by deactivated_reason order by deactivated_reason
  loop
    raise notice 'short_links turned off (%): %', r.deactivated_reason, r.n;
  end loop;
end $$;
