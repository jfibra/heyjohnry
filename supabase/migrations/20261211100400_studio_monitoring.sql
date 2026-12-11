-- =============================================================================
-- HeyJohnry Studio — 5. Website health & error monitoring
-- =============================================================================

create table if not exists public.website_checks (
  id          uuid primary key default gen_random_uuid(),
  check_type  text not null check (check_type in ('uptime', 'database', 'api', 'links')),
  target      text not null,
  status      text not null check (status in ('up', 'degraded', 'down')),
  http_status integer,
  response_ms integer,
  details     jsonb not null default '{}'::jsonb,
  checked_at  timestamptz not null default now()
);

create index if not exists website_checks_type_idx on public.website_checks (check_type, checked_at desc);

create table if not exists public.broken_links (
  id              uuid primary key default gen_random_uuid(),
  source_path     text not null,
  url             text not null,
  status_code     integer,
  error           text,
  is_internal     boolean not null default true,
  first_seen_at   timestamptz not null default now(),
  last_checked_at timestamptz not null default now(),
  resolved_at     timestamptz,
  unique (source_path, url)
);

create index if not exists broken_links_open_idx on public.broken_links (last_checked_at desc) where resolved_at is null;

-- Errors are grouped by fingerprint (type + normalised message + route) so a
-- recurring error increments occurrence_count instead of flooding the table.
-- Callers must scrub secrets/PII before logging (see src/lib/monitoring).
create table if not exists public.application_errors (
  id               uuid primary key default gen_random_uuid(),
  fingerprint      text not null unique,
  error_type       text not null,
  message          text not null,
  route            text,
  method           text,
  source           text not null default 'server' check (source in ('server', 'client', 'api', 'cron')),
  environment      text not null default 'production',
  occurrence_count integer not null default 1,
  first_seen_at    timestamptz not null default now(),
  last_seen_at     timestamptz not null default now(),
  resolved_at      timestamptz,
  sample           jsonb not null default '{}'::jsonb
);

create index if not exists application_errors_last_seen_idx on public.application_errors (last_seen_at desc);

do $$
declare t text;
begin
  foreach t in array array['website_checks', 'broken_links', 'application_errors']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "admins manage %s" on public.%I', t, t);
    execute format('create policy "admins manage %s" on public.%I for all to authenticated using ((select public.studio_is_admin())) with check ((select public.studio_is_admin()))', t, t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
end $$;

create or replace function public.log_application_error(
  p_fingerprint text,
  p_error_type  text,
  p_message     text,
  p_route       text default null,
  p_method      text default null,
  p_source      text default 'server',
  p_environment text default 'production',
  p_sample      jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted boolean;
begin
  insert into public.application_errors as e
    (fingerprint, error_type, message, route, method, source, environment, sample)
  values (
    left(p_fingerprint, 128), left(coalesce(p_error_type, 'Error'), 120), left(coalesce(p_message, ''), 2000),
    left(p_route, 512), left(p_method, 10),
    case when p_source in ('server', 'client', 'api', 'cron') then p_source else 'server' end,
    left(coalesce(p_environment, 'production'), 40), coalesce(p_sample, '{}'::jsonb)
  )
  on conflict (fingerprint) do update
    set occurrence_count = e.occurrence_count + 1,
        last_seen_at = now(),
        resolved_at = null,
        sample = excluded.sample
  returning (xmax = 0) into v_inserted;

  -- Alert once per new error group
  if v_inserted then
    perform public.notify_admins(
      'app_error', 'New application error: ' || left(coalesce(p_error_type, 'Error'), 60),
      left(coalesce(p_message, ''), 200), '/studio/developer/errors', 'critical',
      'application_error', left(p_fingerprint, 128), 'app_error:' || left(p_fingerprint, 128)
    );
  end if;
end;
$$;

revoke all on function public.log_application_error(text, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.log_application_error(text, text, text, text, text, text, text, jsonb) to service_role;

-- Cheap round-trip used by the health check to prove database connectivity.
create or replace function public.studio_health_ping()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('ok', true, 'time', now(), 'version', current_setting('server_version'));
$$;

revoke all on function public.studio_health_ping() from public, anon;
grant execute on function public.studio_health_ping() to authenticated, service_role;

-- Keep monitoring tables small: checks 90 days, resolved errors 180 days.
create or replace function public.monitoring_apply_retention()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_checks integer;
  v_errors integer;
begin
  perform public.studio_assert_admin();
  delete from public.website_checks where checked_at < now() - interval '90 days';
  get diagnostics v_checks = row_count;
  delete from public.application_errors where resolved_at is not null and resolved_at < now() - interval '180 days';
  get diagnostics v_errors = row_count;
  return jsonb_build_object('checks_deleted', v_checks, 'errors_deleted', v_errors);
end;
$$;

revoke all on function public.monitoring_apply_retention() from public, anon;
grant execute on function public.monitoring_apply_retention() to authenticated, service_role;
