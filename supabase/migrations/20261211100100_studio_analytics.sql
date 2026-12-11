-- =============================================================================
-- HeyJohnry Studio — 2. First-party analytics
--
-- Privacy
--   * Visitors are random client-generated UUIDs (no fingerprinting).
--   * No IP addresses are stored. Country/region come from edge headers.
--   * No form contents, tool inputs or other personal data are collected.
--   * Raw rows are purged after site_settings.analytics.raw_retention_days;
--     daily aggregates in analytics_daily_summaries are kept.
--
-- Access
--   * Writes happen only through public.analytics_ingest(), executable by the
--     service role (our /api/collect route handler) — never by anon.
--   * Reads happen only through studio_* report functions that assert
--     public.studio_is_admin(), plus admin-only SELECT policies.
-- =============================================================================

create table if not exists public.analytics_visitors (
  id                    uuid primary key,
  first_seen_at         timestamptz not null default now(),
  last_seen_at          timestamptz not null default now(),
  session_count         integer not null default 0,
  pageview_count        integer not null default 0,
  first_channel         text,
  first_referrer_domain text,
  country               text,
  device_type           text
);

create index if not exists analytics_visitors_last_seen_idx on public.analytics_visitors (last_seen_at);

create table if not exists public.analytics_sessions (
  id               uuid primary key,
  visitor_id       uuid not null references public.analytics_visitors (id) on delete cascade,
  started_at       timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  ended_at         timestamptz,
  is_returning     boolean not null default false,
  landing_path     text,
  landing_title    text,
  exit_path        text,
  current_path     text,
  current_title    text,
  referrer         text,
  referrer_domain  text,
  channel          text not null default 'direct'
                   check (channel in ('direct', 'organic_search', 'social', 'referral', 'campaign', 'email', 'internal')),
  utm_source       text,
  utm_medium       text,
  utm_campaign     text,
  utm_term         text,
  utm_content      text,
  country          text,
  region           text,
  device_type      text,
  browser          text,
  os               text,
  screen_width     integer,
  screen_height    integer,
  language         text,
  pageview_count   integer not null default 0,
  event_count      integer not null default 0,
  engaged_ms       bigint not null default 0,
  is_engaged       boolean not null default false,
  has_conversion   boolean not null default false
);

create index if not exists analytics_sessions_started_idx on public.analytics_sessions (started_at desc);
create index if not exists analytics_sessions_activity_idx on public.analytics_sessions (last_activity_at desc);
create index if not exists analytics_sessions_visitor_idx on public.analytics_sessions (visitor_id, started_at);
create index if not exists analytics_sessions_channel_idx on public.analytics_sessions (channel, started_at);

create table if not exists public.analytics_pageviews (
  id             uuid primary key,
  session_id     uuid not null references public.analytics_sessions (id) on delete cascade,
  visitor_id     uuid not null,
  path           text not null,
  title          text,
  content_type   text check (content_type in ('home', 'project', 'post', 'tool', 'service', 'page')),
  content_slug   text,
  viewed_at      timestamptz not null default now(),
  duration_ms    integer,
  max_scroll_pct smallint
);

create index if not exists analytics_pageviews_viewed_idx on public.analytics_pageviews (viewed_at desc);
create index if not exists analytics_pageviews_session_idx on public.analytics_pageviews (session_id, viewed_at);
create index if not exists analytics_pageviews_path_idx on public.analytics_pageviews (path, viewed_at);
create index if not exists analytics_pageviews_content_idx
  on public.analytics_pageviews (content_type, content_slug, viewed_at) where content_type is not null;

create table if not exists public.analytics_events (
  id          uuid primary key,
  session_id  uuid not null references public.analytics_sessions (id) on delete cascade,
  visitor_id  uuid not null,
  pageview_id uuid,
  name        text not null check (name ~ '^[a-z][a-z0-9_]{1,47}$'),
  category    text,
  label       text,
  path        text,
  value       numeric,
  props       jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);

create index if not exists analytics_events_occurred_idx on public.analytics_events (occurred_at desc);
create index if not exists analytics_events_name_idx on public.analytics_events (name, occurred_at);
create index if not exists analytics_events_session_idx on public.analytics_events (session_id, occurred_at);

create table if not exists public.analytics_daily_summaries (
  day              date not null,
  dimension        text not null check (dimension in ('total', 'path', 'channel', 'country', 'device', 'event')),
  key              text not null default '',
  pageviews        integer not null default 0,
  visitors         integer not null default 0,
  sessions         integer not null default 0,
  new_visitors     integer not null default 0,
  engaged_sessions integer not null default 0,
  conversions      integer not null default 0,
  events           integer not null default 0,
  engaged_ms       bigint not null default 0,
  computed_at      timestamptz not null default now(),
  primary key (day, dimension, key)
);

-- RLS: admins may read; nobody writes directly (ingest function only)
do $$
declare t text;
begin
  foreach t in array array['analytics_visitors', 'analytics_sessions', 'analytics_pageviews',
                           'analytics_events', 'analytics_daily_summaries']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "admins read %s" on public.%I', t, t);
    execute format('create policy "admins read %s" on public.%I for select to authenticated using ((select public.studio_is_admin()))', t, t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select on table public.%I to authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Shared guard for report functions
-- ---------------------------------------------------------------------------
create or replace function public.studio_assert_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.studio_is_admin() or public.studio_is_service_role()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.studio_assert_admin() from public, anon;
grant execute on function public.studio_assert_admin() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Ingestion (service role only). The /api/collect route validates, filters
-- bots, rate-limits and derives geo/device/channel before calling this.
-- ---------------------------------------------------------------------------
create or replace function public.analytics_ingest(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s              jsonb := p -> 'session';
  v_visitor      uuid := (p ->> 'visitor_id')::uuid;
  v_session      uuid := (s ->> 'id')::uuid;
  v_now          timestamptz := now();
  v_owner        uuid;
  v_prior        integer;
  v_rows         integer;
  v_new_session  boolean := false;
  v_pv           integer := 0;
  v_ev           integer := 0;
  v_conv         boolean := false;
  v_final        boolean := false;
  v_at           timestamptz;
  item           jsonb;
begin
  if v_visitor is null or v_session is null then
    raise exception 'invalid payload' using errcode = '22023';
  end if;

  insert into public.analytics_visitors (id, first_seen_at, last_seen_at, first_channel, first_referrer_domain, country, device_type)
  values (v_visitor, v_now, v_now, s ->> 'channel', s ->> 'referrer_domain', s ->> 'country', s ->> 'device_type')
  on conflict (id) do nothing;

  select visitor_id into v_owner from public.analytics_sessions where id = v_session;

  if v_owner is null then
    select session_count into v_prior from public.analytics_visitors where id = v_visitor for update;

    insert into public.analytics_sessions (
      id, visitor_id, started_at, last_activity_at, is_returning,
      referrer, referrer_domain, channel,
      utm_source, utm_medium, utm_campaign, utm_term, utm_content,
      country, region, device_type, browser, os,
      screen_width, screen_height, language
    ) values (
      v_session, v_visitor, v_now, v_now, coalesce(v_prior, 0) > 0,
      left(s ->> 'referrer', 500), left(s ->> 'referrer_domain', 255),
      coalesce(nullif(s ->> 'channel', ''), 'direct'),
      left(s ->> 'utm_source', 120), left(s ->> 'utm_medium', 120), left(s ->> 'utm_campaign', 160),
      left(s ->> 'utm_term', 160), left(s ->> 'utm_content', 160),
      left(s ->> 'country', 2), left(s ->> 'region', 80),
      left(s ->> 'device_type', 20), left(s ->> 'browser', 40), left(s ->> 'os', 40),
      nullif(s ->> 'screen_width', '')::integer, nullif(s ->> 'screen_height', '')::integer,
      left(s ->> 'language', 16)
    )
    on conflict (id) do nothing;

    get diagnostics v_rows = row_count;
    if v_rows > 0 then
      v_new_session := true;
      update public.analytics_visitors
         set session_count = session_count + 1,
             last_seen_at = v_now
       where id = v_visitor;
    end if;
  elsif v_owner <> v_visitor then
    -- A session id can only ever belong to the visitor that created it.
    return jsonb_build_object('ok', false, 'reason', 'session_mismatch');
  end if;

  for item in
    select value from jsonb_array_elements(coalesce(p -> 'items', '[]'::jsonb)) with ordinality as e(value, ord)
    order by ord
    limit 60
  loop
    v_at := coalesce(nullif(item ->> 'at', '')::timestamptz, v_now);
    v_at := least(greatest(v_at, v_now - interval '2 hours'), v_now);

    case item ->> 't'
      when 'pv' then
        insert into public.analytics_pageviews (id, session_id, visitor_id, path, title, content_type, content_slug, viewed_at)
        values (
          (item ->> 'id')::uuid, v_session, v_visitor,
          left(item ->> 'path', 512), left(item ->> 'title', 300),
          nullif(item ->> 'content_type', ''), left(nullif(item ->> 'content_slug', ''), 160), v_at
        )
        on conflict (id) do nothing;

        get diagnostics v_rows = row_count;
        if v_rows > 0 then
          v_pv := v_pv + 1;
          update public.analytics_sessions
             set pageview_count = pageview_count + 1,
                 landing_path   = coalesce(landing_path, left(item ->> 'path', 512)),
                 landing_title  = coalesce(landing_title, left(item ->> 'title', 300)),
                 exit_path      = left(item ->> 'path', 512),
                 current_path   = left(item ->> 'path', 512),
                 current_title  = left(item ->> 'title', 300),
                 ended_at       = null
           where id = v_session;
        end if;

      when 'leave' then
        update public.analytics_pageviews
           set duration_ms    = least(greatest(coalesce(duration_ms, 0), coalesce((item ->> 'duration_ms')::integer, 0)), 1800000),
               max_scroll_pct = least(greatest(coalesce(max_scroll_pct, 0), coalesce((item ->> 'scroll')::integer, 0)), 100)
         where id = (item ->> 'pageview_id')::uuid
           and session_id = v_session;
        if coalesce((item ->> 'final')::boolean, false) then
          v_final := true;
        end if;

      when 'ev' then
        insert into public.analytics_events (id, session_id, visitor_id, pageview_id, name, category, label, path, value, props, occurred_at)
        values (
          (item ->> 'id')::uuid, v_session, v_visitor, nullif(item ->> 'pageview_id', '')::uuid,
          item ->> 'name', left(item ->> 'category', 60), left(item ->> 'label', 200),
          left(item ->> 'path', 512), nullif(item ->> 'value', '')::numeric,
          coalesce(item -> 'props', '{}'::jsonb), v_at
        )
        on conflict (id) do nothing;

        get diagnostics v_rows = row_count;
        if v_rows > 0 then
          v_ev := v_ev + 1;
          if item ->> 'name' in ('contact_submit', 'email_click', 'phone_click', 'hire_me_click') then
            v_conv := true;
          end if;
        end if;

      else
        -- 'ping' and unknown item types only refresh activity
        null;
    end case;
  end loop;

  update public.analytics_sessions ss
     set last_activity_at = greatest(ss.last_activity_at, v_now),
         -- a 'final' leave (pagehide) ends the session; any other batch means
         -- the visitor is still around (e.g. restored from the bfcache)
         ended_at         = case when v_final then v_now else null end,
         event_count      = ss.event_count + v_ev,
         has_conversion   = ss.has_conversion or v_conv,
         engaged_ms       = (select coalesce(sum(pv.duration_ms), 0) from public.analytics_pageviews pv where pv.session_id = v_session)
   where ss.id = v_session;

  update public.analytics_sessions
     set is_engaged = engaged_ms >= 10000 or pageview_count >= 2 or has_conversion
   where id = v_session;

  update public.analytics_visitors
     set last_seen_at = v_now,
         pageview_count = pageview_count + v_pv
   where id = v_visitor;

  return jsonb_build_object('ok', true, 'new_session', v_new_session, 'pageviews', v_pv, 'events', v_ev);
end;
$$;

revoke all on function public.analytics_ingest(jsonb) from public, anon, authenticated;
grant execute on function public.analytics_ingest(jsonb) to service_role;

-- Server-side conversion (e.g. a contact form lead) attached to an existing
-- anonymous session. Silently ignored when the session is unknown.
create or replace function public.analytics_record_server_event(
  p_session_id uuid,
  p_name text,
  p_label text default null,
  p_path text default null,
  p_props jsonb default '{}'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_visitor uuid;
begin
  select visitor_id into v_visitor from public.analytics_sessions where id = p_session_id;
  if v_visitor is null then
    return false;
  end if;

  insert into public.analytics_events (id, session_id, visitor_id, name, category, label, path, props)
  values (gen_random_uuid(), p_session_id, v_visitor, p_name, 'conversion', left(p_label, 200), left(p_path, 512), coalesce(p_props, '{}'::jsonb));

  update public.analytics_sessions
     set event_count = event_count + 1,
         has_conversion = true,
         is_engaged = true,
         last_activity_at = greatest(last_activity_at, now())
   where id = p_session_id;

  return true;
end;
$$;

revoke all on function public.analytics_record_server_event(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.analytics_record_server_event(uuid, text, text, text, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- Reports (admins only)
-- ---------------------------------------------------------------------------
create or replace function public.studio_analytics_summary(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r jsonb;
begin
  perform public.studio_assert_admin();

  select jsonb_build_object(
    'sessions', count(*),
    'visitors', count(distinct visitor_id),
    'new_visitors', count(distinct visitor_id) filter (where not is_returning),
    'returning_sessions', count(*) filter (where is_returning),
    'engaged_sessions', count(*) filter (where is_engaged),
    'converted_sessions', count(*) filter (where has_conversion),
    'avg_session_seconds', coalesce(round(avg(extract(epoch from (last_activity_at - started_at)))::numeric, 1), 0),
    'avg_engaged_seconds', coalesce(round((avg(engaged_ms) / 1000)::numeric, 1), 0),
    'pages_per_session', coalesce(round(avg(pageview_count)::numeric, 2), 0)
  )
  into r
  from public.analytics_sessions
  where started_at >= p_from and started_at < p_to;

  return r || jsonb_build_object(
    'pageviews', (select count(*) from public.analytics_pageviews where viewed_at >= p_from and viewed_at < p_to),
    'events', (select count(*) from public.analytics_events where occurred_at >= p_from and occurred_at < p_to)
  );
end;
$$;

create or replace function public.studio_analytics_timeseries(
  p_from timestamptz,
  p_to timestamptz,
  p_bucket text default 'day',
  p_tz text default 'Asia/Manila'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_step interval;
  r jsonb;
begin
  perform public.studio_assert_admin();
  if p_bucket not in ('hour', 'day', 'week', 'month') then
    raise exception 'invalid bucket' using errcode = '22023';
  end if;
  v_step := ('1 ' || p_bucket)::interval;

  with b as (
    select generate_series(
      date_trunc(p_bucket, p_from at time zone p_tz),
      date_trunc(p_bucket, (p_to - interval '1 microsecond') at time zone p_tz),
      v_step
    ) as bucket
  ),
  pv as (
    select date_trunc(p_bucket, viewed_at at time zone p_tz) as bucket, count(*) as pageviews
    from public.analytics_pageviews
    where viewed_at >= p_from and viewed_at < p_to
    group by 1
  ),
  ss as (
    select date_trunc(p_bucket, started_at at time zone p_tz) as bucket,
           count(*) as sessions,
           count(distinct visitor_id) as visitors,
           count(distinct visitor_id) filter (where not is_returning) as new_visitors,
           count(*) filter (where is_engaged) as engaged_sessions,
           count(*) filter (where has_conversion) as conversions
    from public.analytics_sessions
    where started_at >= p_from and started_at < p_to
    group by 1
  ),
  sm as (
    -- Aggregates kept after raw rows were purged (day buckets only)
    select day::timestamp as bucket, pageviews, visitors, sessions, new_visitors, engaged_sessions, conversions
    from public.analytics_daily_summaries
    where p_bucket = 'day' and dimension = 'total' and key = ''
      and day >= (p_from at time zone p_tz)::date and day <= (p_to at time zone p_tz)::date
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'bucket', to_char(b.bucket, 'YYYY-MM-DD"T"HH24:MI:SS'),
           'pageviews', coalesce(pv.pageviews, sm.pageviews, 0),
           'sessions', coalesce(ss.sessions, sm.sessions, 0),
           'visitors', coalesce(ss.visitors, sm.visitors, 0),
           'new_visitors', coalesce(ss.new_visitors, sm.new_visitors, 0),
           'returning_visitors', greatest(coalesce(ss.visitors, sm.visitors, 0) - coalesce(ss.new_visitors, sm.new_visitors, 0), 0),
           'engaged_sessions', coalesce(ss.engaged_sessions, sm.engaged_sessions, 0),
           'conversions', coalesce(ss.conversions, sm.conversions, 0)
         ) order by b.bucket), '[]'::jsonb)
  into r
  from b
  left join pv on pv.bucket = b.bucket
  left join ss on ss.bucket = b.bucket
  left join sm on sm.bucket = b.bucket and pv.bucket is null and ss.bucket is null;

  return r;
end;
$$;

create or replace function public.studio_analytics_breakdown(
  p_from timestamptz,
  p_to timestamptz,
  p_dimension text,
  p_limit integer default 10
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_expr text;
  v_filter text := '';
  r jsonb;
begin
  perform public.studio_assert_admin();

  v_expr := case p_dimension
    when 'channel'      then 'channel'
    when 'referrer'     then 'coalesce(referrer_domain, ''(direct)'')'
    when 'utm_source'   then 'utm_source'
    when 'utm_medium'   then 'utm_medium'
    when 'utm_campaign' then 'utm_campaign'
    when 'country'      then 'coalesce(country, ''??'')'
    when 'region'       then 'coalesce(country, ''??'') || '' · '' || coalesce(region, ''Unknown'')'
    when 'device'       then 'coalesce(device_type, ''unknown'')'
    when 'browser'      then 'coalesce(browser, ''Unknown'')'
    when 'os'           then 'coalesce(os, ''Unknown'')'
    when 'language'     then 'coalesce(language, ''Unknown'')'
    when 'landing_path' then 'coalesce(landing_path, ''(unknown)'')'
    when 'exit_path'    then 'coalesce(exit_path, ''(unknown)'')'
    when 'screen'       then 'case when screen_width is null then ''Unknown''
                                   when screen_width < 640 then ''< 640px''
                                   when screen_width < 1024 then ''640–1023px''
                                   when screen_width < 1440 then ''1024–1439px''
                                   else ''1440px +'' end'
    else null
  end;

  if v_expr is null then
    raise exception 'invalid dimension' using errcode = '22023';
  end if;

  if p_dimension like 'utm\_%' then
    v_filter := format(' and %s is not null', v_expr);
  end if;

  execute format($q$
    select coalesce(jsonb_agg(to_jsonb(t) order by t.sessions desc, t.key), '[]'::jsonb)
    from (
      select %s as key,
             count(*) as sessions,
             count(distinct visitor_id) as visitors,
             coalesce(sum(pageview_count), 0) as pageviews,
             count(*) filter (where is_engaged) as engaged_sessions,
             count(*) filter (where has_conversion) as conversions
      from public.analytics_sessions
      where started_at >= $1 and started_at < $2 %s
      group by 1
      order by 2 desc
      limit $3
    ) t
  $q$, v_expr, v_filter)
  into r
  using p_from, p_to, least(greatest(coalesce(p_limit, 10), 1), 250);

  return r;
end;
$$;

create or replace function public.studio_analytics_pages(
  p_from timestamptz,
  p_to timestamptz,
  p_limit integer default 20,
  p_content_type text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r jsonb;
begin
  perform public.studio_assert_admin();

  with pv as (
    select *
    from public.analytics_pageviews
    where viewed_at >= p_from and viewed_at < p_to
      and (p_content_type is null or content_type = p_content_type)
  ),
  agg as (
    select path,
           max(title) as title,
           max(content_type) as content_type,
           max(content_slug) as content_slug,
           count(*) as pageviews,
           count(distinct visitor_id) as visitors,
           count(distinct session_id) as sessions,
           round((avg(duration_ms) filter (where duration_ms is not null) / 1000)::numeric, 1) as avg_seconds,
           round(avg(max_scroll_pct) filter (where max_scroll_pct is not null)) as avg_scroll,
           max(viewed_at) as last_viewed_at
    from pv
    group by path
  ),
  ent as (
    select landing_path as path, count(*) as entrances
    from public.analytics_sessions
    where started_at >= p_from and started_at < p_to
    group by 1
  ),
  ex as (
    select exit_path as path, count(*) as exits
    from public.analytics_sessions
    where started_at >= p_from and started_at < p_to
    group by 1
  )
  select coalesce(jsonb_agg(to_jsonb(t) order by t.pageviews desc, t.path), '[]'::jsonb)
  into r
  from (
    select agg.*, coalesce(ent.entrances, 0) as entrances, coalesce(ex.exits, 0) as exits
    from agg
    left join ent on ent.path = agg.path
    left join ex on ex.path = agg.path
    order by agg.pageviews desc
    limit least(greatest(coalesce(p_limit, 20), 1), 500)
  ) t;

  return r;
end;
$$;

create or replace function public.studio_analytics_events(
  p_from timestamptz,
  p_to timestamptz,
  p_limit integer default 50
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r jsonb;
begin
  perform public.studio_assert_admin();

  select coalesce(jsonb_agg(to_jsonb(t) order by t.count desc, t.name), '[]'::jsonb)
  into r
  from (
    select name,
           max(category) as category,
           count(*) as count,
           count(distinct session_id) as sessions,
           count(distinct visitor_id) as visitors,
           max(occurred_at) as last_at
    from public.analytics_events
    where occurred_at >= p_from and occurred_at < p_to
    group by name
    order by count(*) desc
    limit least(greatest(coalesce(p_limit, 50), 1), 200)
  ) t;

  return r;
end;
$$;

create or replace function public.studio_analytics_event_detail(
  p_from timestamptz,
  p_to timestamptz,
  p_name text,
  p_limit integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r jsonb;
begin
  perform public.studio_assert_admin();

  select jsonb_build_object(
    'by_label', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.count desc)
      from (
        select coalesce(label, '(none)') as key, count(*) as count, count(distinct visitor_id) as visitors
        from public.analytics_events
        where occurred_at >= p_from and occurred_at < p_to and name = p_name
        group by 1 order by 2 desc limit p_limit
      ) t), '[]'::jsonb),
    'by_path', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.count desc)
      from (
        select coalesce(path, '(unknown)') as key, count(*) as count, count(distinct visitor_id) as visitors
        from public.analytics_events
        where occurred_at >= p_from and occurred_at < p_to and name = p_name
        group by 1 order by 2 desc limit p_limit
      ) t), '[]'::jsonb)
  ) into r;

  return r;
end;
$$;

create or replace function public.studio_analytics_live(p_minutes integer default 5)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_since timestamptz := now() - make_interval(mins => least(greatest(coalesce(p_minutes, 5), 1), 60));
  r jsonb;
begin
  perform public.studio_assert_admin();

  with active as (
    select id, visitor_id, started_at, last_activity_at, current_path, current_title,
           landing_path, pageview_count, event_count, country, region, device_type,
           browser, os, channel, referrer_domain, is_returning, has_conversion
    from public.analytics_sessions
    where last_activity_at >= v_since
      and ended_at is null
  )
  select jsonb_build_object(
    'generated_at', now(),
    'window_minutes', least(greatest(coalesce(p_minutes, 5), 1), 60),
    'active_sessions', (select count(*) from active),
    'active_visitors', (select count(distinct visitor_id) from active),
    'sessions', coalesce((select jsonb_agg(to_jsonb(a) order by a.last_activity_at desc)
                          from (select * from active order by last_activity_at desc limit 100) a), '[]'::jsonb),
    'pages', coalesce((select jsonb_agg(to_jsonb(p) order by p.sessions desc)
                       from (select current_path as path, max(current_title) as title, count(*) as sessions
                             from active group by current_path order by 3 desc limit 10) p), '[]'::jsonb),
    'last_30_minutes', coalesce((
      select jsonb_agg(jsonb_build_object('minute', to_char(m.minute, 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'pageviews', coalesce(c.n, 0)) order by m.minute)
      from generate_series(date_trunc('minute', now() - interval '29 minutes'), date_trunc('minute', now()), interval '1 minute') as m(minute)
      left join (
        select date_trunc('minute', viewed_at) as minute, count(*) as n
        from public.analytics_pageviews
        where viewed_at >= now() - interval '30 minutes'
        group by 1
      ) c on c.minute = m.minute
    ), '[]'::jsonb)
  ) into r;

  return r;
end;
$$;

create or replace function public.studio_analytics_sessions(
  p_from timestamptz,
  p_to timestamptz,
  p_limit integer default 25,
  p_offset integer default 0,
  p_converted_only boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r jsonb;
begin
  perform public.studio_assert_admin();

  select jsonb_build_object(
    'total', (select count(*) from public.analytics_sessions
              where started_at >= p_from and started_at < p_to
                and (not p_converted_only or has_conversion)),
    'rows', coalesce(jsonb_agg(to_jsonb(t) order by t.started_at desc), '[]'::jsonb)
  )
  into r
  from (
    select id, visitor_id, started_at, last_activity_at, landing_path, exit_path,
           pageview_count, event_count, engaged_ms, is_returning, has_conversion,
           channel, referrer_domain, utm_campaign, country, region, device_type, browser, os
    from public.analytics_sessions
    where started_at >= p_from and started_at < p_to
      and (not p_converted_only or has_conversion)
    order by started_at desc
    limit least(greatest(coalesce(p_limit, 25), 1), 100)
    offset greatest(coalesce(p_offset, 0), 0)
  ) t;

  return r;
end;
$$;

create or replace function public.studio_analytics_journey(p_session_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r jsonb;
begin
  perform public.studio_assert_admin();

  select jsonb_build_object(
    'session', to_jsonb(s),
    'visitor', (select to_jsonb(v) from public.analytics_visitors v where v.id = s.visitor_id),
    'timeline', coalesce((
      select jsonb_agg(x.item order by x.at, x.kind_order)
      from (
        select pv.viewed_at as at, 0 as kind_order,
               jsonb_build_object('kind', 'pageview', 'at', pv.viewed_at, 'path', pv.path, 'title', pv.title,
                                  'content_type', pv.content_type, 'duration_ms', pv.duration_ms,
                                  'scroll', pv.max_scroll_pct) as item
        from public.analytics_pageviews pv
        where pv.session_id = s.id
        union all
        select e.occurred_at, 1,
               jsonb_build_object('kind', 'event', 'at', e.occurred_at, 'name', e.name, 'label', e.label,
                                  'category', e.category, 'path', e.path)
        from public.analytics_events e
        where e.session_id = s.id
      ) x
    ), '[]'::jsonb),
    'other_sessions', coalesce((
      select jsonb_agg(jsonb_build_object('id', o.id, 'started_at', o.started_at, 'pageview_count', o.pageview_count,
                                          'landing_path', o.landing_path) order by o.started_at desc)
      from (select * from public.analytics_sessions o2
            where o2.visitor_id = s.visitor_id and o2.id <> s.id
            order by o2.started_at desc limit 10) o
    ), '[]'::jsonb)
  )
  into r
  from public.analytics_sessions s
  where s.id = p_session_id;

  return r;
end;
$$;

-- Developer tools performance: views come from tool pageviews, launches from
-- 'tool_launch' events (label = tool slug). No tool inputs are ever recorded.
create or replace function public.studio_tools_performance(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r jsonb;
begin
  perform public.studio_assert_admin();

  with views as (
    select content_slug as slug, count(*) as views, count(distinct visitor_id) as viewers,
           count(distinct session_id) as view_sessions,
           round((avg(duration_ms) filter (where duration_ms is not null) / 1000)::numeric, 1) as avg_seconds
    from public.analytics_pageviews
    where content_type = 'tool' and content_slug is not null
      and viewed_at >= p_from and viewed_at < p_to
    group by 1
  ),
  launches as (
    select label as slug, count(*) as launches, count(distinct session_id) as launch_sessions,
           count(distinct visitor_id) as launch_visitors
    from public.analytics_events
    where name = 'tool_launch' and label is not null
      and occurred_at >= p_from and occurred_at < p_to
    group by 1
  ),
  returning_users as (
    select label as slug, count(*) as returning_users
    from (
      select label, visitor_id
      from public.analytics_events
      where name = 'tool_launch' and label is not null and occurred_at < p_to
      group by label, visitor_id
      having count(distinct session_id) >= 2
         and max(occurred_at) >= p_from
    ) x
    group by 1
  ),
  ctas as (
    select split_part(substr(path, 8), '/', 1) as slug, count(*) as cta_clicks
    from public.analytics_events
    where path like '/tools/%'
      and name in ('cta_click', 'hire_me_click', 'email_click', 'phone_click', 'outbound_click')
      and occurred_at >= p_from and occurred_at < p_to
    group by 1
  ),
  channels as (
    select pv.content_slug as slug, s.channel, count(*) as n,
           row_number() over (partition by pv.content_slug order by count(*) desc) as rn
    from public.analytics_pageviews pv
    join public.analytics_sessions s on s.id = pv.session_id
    where pv.content_type = 'tool' and pv.content_slug is not null
      and pv.viewed_at >= p_from and pv.viewed_at < p_to
    group by 1, 2
  ),
  slugs as (
    select slug from views union select slug from launches
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'slug', slugs.slug,
           'views', coalesce(v.views, 0),
           'viewers', coalesce(v.viewers, 0),
           'avg_seconds', v.avg_seconds,
           'launches', coalesce(l.launches, 0),
           'launch_sessions', coalesce(l.launch_sessions, 0),
           'launch_visitors', coalesce(l.launch_visitors, 0),
           'launch_rate', case when coalesce(v.view_sessions, 0) > 0
                               then round(coalesce(l.launch_sessions, 0)::numeric / v.view_sessions, 3) else null end,
           'returning_users', coalesce(ru.returning_users, 0),
           'cta_clicks', coalesce(c.cta_clicks, 0),
           'top_channel', ch.channel
         ) order by coalesce(v.views, 0) desc), '[]'::jsonb)
  into r
  from slugs
  left join views v on v.slug = slugs.slug
  left join launches l on l.slug = slugs.slug
  left join returning_users ru on ru.slug = slugs.slug
  left join ctas c on c.slug = slugs.slug
  left join channels ch on ch.slug = slugs.slug and ch.rn = 1;

  return r;
end;
$$;

-- Latest activity feed for the dashboard
create or replace function public.studio_analytics_recent(p_limit integer default 15)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r jsonb;
begin
  perform public.studio_assert_admin();

  select coalesce(jsonb_agg(x.item order by x.at desc), '[]'::jsonb)
  into r
  from (
    (select pv.viewed_at as at,
            jsonb_build_object('kind', 'pageview', 'at', pv.viewed_at, 'path', pv.path, 'title', pv.title,
                               'session_id', pv.session_id, 'country', s.country, 'device_type', s.device_type) as item
     from public.analytics_pageviews pv
     join public.analytics_sessions s on s.id = pv.session_id
     order by pv.viewed_at desc
     limit least(greatest(coalesce(p_limit, 15), 1), 50))
    union all
    (select e.occurred_at,
            jsonb_build_object('kind', 'event', 'at', e.occurred_at, 'name', e.name, 'label', e.label, 'path', e.path,
                               'session_id', e.session_id, 'country', s.country, 'device_type', s.device_type)
     from public.analytics_events e
     join public.analytics_sessions s on s.id = e.session_id
     where e.name not in ('scroll_depth', 'web_vital')
     order by e.occurred_at desc
     limit least(greatest(coalesce(p_limit, 15), 1), 50))
  ) x
  limit least(greatest(coalesce(p_limit, 15), 1), 50);

  return r;
end;
$$;

-- Core Web Vitals from real visits ('web_vital' events: label = metric name,
-- value = measurement). p75 per metric.
create or replace function public.studio_web_vitals(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r jsonb;
begin
  perform public.studio_assert_admin();

  select coalesce(jsonb_agg(to_jsonb(t) order by t.metric), '[]'::jsonb)
  into r
  from (
    select label as metric,
           count(*) as samples,
           round(percentile_cont(0.75) within group (order by value)::numeric, 3) as p75,
           count(*) filter (where props ->> 'rating' = 'good') as good,
           count(*) filter (where props ->> 'rating' = 'needs-improvement') as needs_improvement,
           count(*) filter (where props ->> 'rating' = 'poor') as poor
    from public.analytics_events
    where name = 'web_vital' and value is not null and label is not null
      and occurred_at >= p_from and occurred_at < p_to
    group by label
  ) t;

  return r;
end;
$$;

-- ---------------------------------------------------------------------------
-- Aggregation & retention
-- ---------------------------------------------------------------------------
create or replace function public.analytics_rollup_day(p_day date, p_tz text default 'Asia/Manila')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_from timestamptz := (p_day::timestamp) at time zone p_tz;
  v_to   timestamptz := ((p_day + 1)::timestamp) at time zone p_tz;
begin
  perform public.studio_assert_admin();

  delete from public.analytics_daily_summaries where day = p_day;

  insert into public.analytics_daily_summaries
    (day, dimension, key, pageviews, visitors, sessions, new_visitors, engaged_sessions, conversions, events, engaged_ms)
  select p_day, 'total', '',
         (select count(*) from public.analytics_pageviews where viewed_at >= v_from and viewed_at < v_to),
         count(distinct visitor_id), count(*),
         count(distinct visitor_id) filter (where not is_returning),
         count(*) filter (where is_engaged), count(*) filter (where has_conversion),
         (select count(*) from public.analytics_events where occurred_at >= v_from and occurred_at < v_to),
         coalesce(sum(engaged_ms), 0)
  from public.analytics_sessions
  where started_at >= v_from and started_at < v_to;

  insert into public.analytics_daily_summaries (day, dimension, key, pageviews, visitors, sessions, engaged_ms)
  select p_day, 'path', left(path, 400), count(*), count(distinct visitor_id), count(distinct session_id), coalesce(sum(duration_ms), 0)
  from public.analytics_pageviews
  where viewed_at >= v_from and viewed_at < v_to
  group by left(path, 400);

  insert into public.analytics_daily_summaries
    (day, dimension, key, pageviews, visitors, sessions, new_visitors, engaged_sessions, conversions)
  select p_day, 'channel', channel, coalesce(sum(pageview_count), 0), count(distinct visitor_id), count(*),
         count(distinct visitor_id) filter (where not is_returning),
         count(*) filter (where is_engaged), count(*) filter (where has_conversion)
  from public.analytics_sessions
  where started_at >= v_from and started_at < v_to
  group by channel;

  insert into public.analytics_daily_summaries (day, dimension, key, pageviews, visitors, sessions)
  select p_day, 'country', coalesce(country, '??'), coalesce(sum(pageview_count), 0), count(distinct visitor_id), count(*)
  from public.analytics_sessions
  where started_at >= v_from and started_at < v_to
  group by coalesce(country, '??');

  insert into public.analytics_daily_summaries (day, dimension, key, pageviews, visitors, sessions)
  select p_day, 'device', coalesce(device_type, 'unknown'), coalesce(sum(pageview_count), 0), count(distinct visitor_id), count(*)
  from public.analytics_sessions
  where started_at >= v_from and started_at < v_to
  group by coalesce(device_type, 'unknown');

  insert into public.analytics_daily_summaries (day, dimension, key, events, visitors, sessions)
  select p_day, 'event', name, count(*), count(distinct visitor_id), count(distinct session_id)
  from public.analytics_events
  where occurred_at >= v_from and occurred_at < v_to
  group by name;
end;
$$;

-- Roll up any un-summarised days that are about to be purged, then delete raw
-- rows older than the retention window. Returns the number of rows removed.
create or replace function public.analytics_apply_retention(p_raw_days integer, p_tz text default 'Asia/Manila')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days    integer := greatest(coalesce(p_raw_days, 395), 30);
  v_cutoff  timestamptz := now() - make_interval(days => v_days);
  v_day     date;
  v_sessions integer;
  v_visitors integer;
begin
  perform public.studio_assert_admin();

  for v_day in
    select distinct (started_at at time zone p_tz)::date
    from public.analytics_sessions
    where started_at < v_cutoff
      and (started_at at time zone p_tz)::date not in (
        select day from public.analytics_daily_summaries where dimension = 'total'
      )
  loop
    perform public.analytics_rollup_day(v_day, p_tz);
  end loop;

  -- pageviews and events cascade from sessions
  delete from public.analytics_sessions where started_at < v_cutoff;
  get diagnostics v_sessions = row_count;

  delete from public.analytics_visitors v
  where v.last_seen_at < v_cutoff
    and not exists (select 1 from public.analytics_sessions s where s.visitor_id = v.id);
  get diagnostics v_visitors = row_count;

  return jsonb_build_object('cutoff', v_cutoff, 'sessions_deleted', v_sessions, 'visitors_deleted', v_visitors);
end;
$$;

-- Grants for report & maintenance functions: admins (checked inside) and the
-- service role (cron). Never anon.
do $$
declare f text;
begin
  foreach f in array array[
    'public.studio_analytics_summary(timestamptz, timestamptz)',
    'public.studio_analytics_timeseries(timestamptz, timestamptz, text, text)',
    'public.studio_analytics_breakdown(timestamptz, timestamptz, text, integer)',
    'public.studio_analytics_pages(timestamptz, timestamptz, integer, text)',
    'public.studio_analytics_events(timestamptz, timestamptz, integer)',
    'public.studio_analytics_event_detail(timestamptz, timestamptz, text, integer)',
    'public.studio_analytics_live(integer)',
    'public.studio_analytics_sessions(timestamptz, timestamptz, integer, integer, boolean)',
    'public.studio_analytics_journey(uuid)',
    'public.studio_tools_performance(timestamptz, timestamptz)',
    'public.studio_analytics_recent(integer)',
    'public.studio_web_vitals(timestamptz, timestamptz)',
    'public.analytics_rollup_day(date, text)',
    'public.analytics_apply_retention(integer, text)'
  ]
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
