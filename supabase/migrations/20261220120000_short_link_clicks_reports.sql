-- Short links, phase 2: per-click details and visitors' reports.
--
-- link_clicks   one row per counted visit to /s/<name>: when, link or QR
--               (?src=qr), the referring site's host name, the country from
--               the hosting network and the device type. No IP addresses or
--               user agents. The daily cron (/api/cron/daily) deletes rows
--               older than 90 days; short_links.click_count keeps the total.
-- link_reports  anonymous reports: the reason and the date. The 3rd report
--               turns the link off pending review and notifies admins.
--
-- The server writes through the functions below (service role only);
-- admins can read both tables from Studio. Safe to run more than once.

create table if not exists public.link_clicks (
  id            bigint generated always as identity primary key,
  link_id       uuid not null references public.short_links (id) on delete cascade,
  clicked_at    timestamptz not null default now(),
  source        text not null default 'link' check (source in ('link', 'qr')),
  referrer_host text check (referrer_host is null or char_length(referrer_host) between 1 and 255),
  country       text check (country is null or country ~ '^[A-Z]{2}$'),
  device_type   text not null default 'other' check (device_type in ('mobile', 'tablet', 'desktop', 'other'))
);
create index if not exists link_clicks_link_time_idx on public.link_clicks (link_id, clicked_at desc);
create index if not exists link_clicks_time_idx on public.link_clicks (clicked_at);

create table if not exists public.link_reports (
  id         bigint generated always as identity primary key,
  link_id    uuid not null references public.short_links (id) on delete cascade,
  reason     text not null check (reason in ('phishing', 'malware', 'spam', 'offensive', 'other')),
  created_at timestamptz not null default now()
);
create index if not exists link_reports_link_idx on public.link_reports (link_id, created_at desc);

alter table public.link_clicks enable row level security;
alter table public.link_reports enable row level security;
revoke all on table public.link_clicks, public.link_reports from anon, authenticated;
grant select on table public.link_clicks, public.link_reports to authenticated;
grant all on table public.link_clicks, public.link_reports to service_role;

drop policy if exists "admins read link_clicks" on public.link_clicks;
create policy "admins read link_clicks" on public.link_clicks
  for select to authenticated using ((select public.studio_is_admin()));
drop policy if exists "admins read link_reports" on public.link_reports;
create policy "admins read link_reports" on public.link_reports
  for select to authenticated using ((select public.studio_is_admin()));

-- Counts a visit and keeps its details, in one step. Only live links count.
create or replace function public.record_short_link_click(
  p_link_id       uuid,
  p_source        text,
  p_referrer_host text,
  p_country       text,
  p_device_type   text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.short_links set click_count = click_count + 1 where id = p_link_id and active;
  if not found then
    return;
  end if;
  insert into public.link_clicks (link_id, source, referrer_host, country, device_type)
  values (
    p_link_id,
    case when p_source = 'qr' then 'qr' else 'link' end,
    nullif(left(lower(coalesce(p_referrer_host, '')), 255), ''),
    case when p_country ~ '^[A-Z]{2}$' then p_country end,
    case when p_device_type in ('mobile', 'tablet', 'desktop') then p_device_type else 'other' end
  );
end;
$$;

-- Stores a report; the p_threshold-th one turns a live link off and tells admins.
create or replace function public.record_short_link_report(
  p_link_id   uuid,
  p_reason    text,
  p_threshold integer default 3
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count       integer;
  v_active      boolean;
  v_slug        text;
  v_destination text;
  v_off         boolean := false;
begin
  insert into public.link_reports (link_id, reason) values (p_link_id, p_reason);

  update public.short_links as l
     set report_count = coalesce(l.report_count, 0) + 1
   where l.id = p_link_id
  returning l.report_count, l.active, l.slug, l.destination_url
       into v_count, v_active, v_slug, v_destination;

  if v_active and v_count >= greatest(coalesce(p_threshold, 3), 1) then
    update public.short_links
       set active = false,
           deactivated_reason = 'reported ' || v_count || ' times, pending review'
     where id = p_link_id;
    v_off := true;
    perform public.notify_admins(
      'short_link_flagged',
      'Short link /s/' || v_slug || ' turned off after ' || v_count || ' reports',
      'It pointed to ' || coalesce(substring(v_destination from '^[A-Za-z][A-Za-z0-9+.-]*://([^/?#]*)'), v_destination)
        || '. If the reports were wrong, set it back to active in the short_links table.',
      null,
      'warning',
      'short_link',
      p_link_id::text,
      'short_link_reported:' || p_link_id::text || ':' || v_count
    );
  end if;

  return jsonb_build_object('report_count', v_count, 'deactivated', v_off);
end;
$$;

-- Grouped counts for a link's private stats page (days are UTC dates).
create or replace function public.short_link_click_summary(p_link_id uuid, p_since timestamptz)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with c as (
    select clicked_at, source, country, device_type, referrer_host
    from public.link_clicks
    where link_id = p_link_id and clicked_at >= p_since
  )
  select jsonb_build_object(
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('day', d, 'n', n) order by d)
      from (select to_char(clicked_at at time zone 'UTC', 'YYYY-MM-DD') as d, count(*) as n from c group by 1) x
    ), '[]'::jsonb),
    'sources', coalesce((
      select jsonb_agg(jsonb_build_object('source', source, 'n', n) order by n desc, source)
      from (select source, count(*) as n from c group by 1) x
    ), '[]'::jsonb),
    'countries', coalesce((
      select jsonb_agg(jsonb_build_object('country', country, 'n', n) order by n desc, country)
      from (select country, count(*) as n from c group by 1 order by 2 desc, 1 limit 10) x
    ), '[]'::jsonb),
    'devices', coalesce((
      select jsonb_agg(jsonb_build_object('device_type', device_type, 'n', n) order by n desc, device_type)
      from (select device_type, count(*) as n from c group by 1) x
    ), '[]'::jsonb),
    'referrers', coalesce((
      select jsonb_agg(jsonb_build_object('referrer_host', referrer_host, 'n', n) order by n desc, referrer_host)
      from (select referrer_host, count(*) as n from c group by 1 order by 2 desc, 1 limit 10) x
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.record_short_link_click(uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.record_short_link_report(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.short_link_click_summary(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.record_short_link_click(uuid, text, text, text, text) to service_role;
grant execute on function public.record_short_link_report(uuid, text, integer) to service_role;
grant execute on function public.short_link_click_summary(uuid, timestamptz) to service_role;
