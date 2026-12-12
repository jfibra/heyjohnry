-- book_call ("Book a free 30-min call" clicks, src/components/conversion/
-- BookCallButton.tsx and BookCallCard.tsx) counts as a conversion, like
-- contact_submit, email_click, phone_click and hire_me_click. Keep this list in
-- sync with CONVERSION_EVENTS in src/lib/studio/format.ts.
--
-- 1. analytics_ingest: unchanged from 20261211100100_studio_analytics.sql
--    except for 'book_call' in the conversion list.
-- 2. Backfill: sessions that already have a book_call event become converted
--    (and therefore engaged), and any day already rolled up into
--    analytics_daily_summaries is rolled up again so its totals match.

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
          if item ->> 'name' in ('contact_submit', 'email_click', 'phone_click', 'hire_me_click', 'book_call') then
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

do $$
declare
  v_tz   text;
  v_days date[];
  v_day  date;
begin
  -- The day boundaries Studio reports in (Settings → Analytics → time zone).
  select nullif(value ->> 'timezone', '') into v_tz from public.site_settings where key = 'analytics';
  v_tz := coalesce(v_tz, 'Asia/Manila');
  if not exists (select 1 from pg_timezone_names where name = v_tz) then
    v_tz := 'Asia/Manila';
  end if;

  with converted as (
    update public.analytics_sessions s
       set has_conversion = true,
           is_engaged = true
     where not s.has_conversion
       and exists (select 1 from public.analytics_events e where e.session_id = s.id and e.name = 'book_call')
    returning s.started_at
  )
  select coalesce(array_agg(distinct (started_at at time zone v_tz)::date), '{}')
    into v_days
    from converted;

  -- analytics_rollup_day only runs for an admin or the service role; this
  -- setting lasts until the end of this migration's transaction.
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  foreach v_day in array v_days loop
    if exists (select 1 from public.analytics_daily_summaries where day = v_day and dimension = 'total') then
      perform public.analytics_rollup_day(v_day, v_tz);
    end if;
  end loop;
end $$;
