-- Rate limits and leases shared by every server instance (src/lib/security/rate-limit.ts).
-- Until now each Vercel instance counted in its own memory, so a limit such
-- as "5 audits an hour" or "10 crawls of one site a day" could be exceeded by
-- landing on different instances. One row per bucket and window; buckets are
-- "scope:<salted digest>", never a raw IP address, email address or domain.
-- Service role only. Expired rows are pruned as the function runs.

create table if not exists public.rate_limits (
  bucket        text not null check (char_length(bucket) between 3 and 200),
  window_start  timestamptz not null,
  expires_at    timestamptz not null,
  hits          integer not null default 0 check (hits >= 0),
  primary key (bucket, window_start)
);

create index if not exists rate_limits_expires_idx on public.rate_limits (expires_at);

alter table public.rate_limits enable row level security;
revoke all on table public.rate_limits from public, anon, authenticated;
grant all on table public.rate_limits to service_role;

comment on table public.rate_limits is
  'Fixed-window rate limit counters for logins, forms and the free tools. Buckets are salted digests. Service role only; rows are pruned after they expire.';

-- Counts one hit in the bucket's current window (aligned to the clock: an
-- hour window runs from :00 to :00) and answers { ok, remaining, retry_after }.
-- The upsert is atomic, so concurrent requests can't both take the last slot.
create or replace function public.rate_limit_hit(p_bucket text, p_limit integer, p_window_seconds integer)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_window integer := greatest(1, least(coalesce(p_window_seconds, 60), 604800));
  v_start  timestamptz := to_timestamp(floor(extract(epoch from now()) / v_window) * v_window);
  v_end    timestamptz := v_start + make_interval(secs => v_window);
  v_hits   integer;
begin
  insert into public.rate_limits as r (bucket, window_start, expires_at, hits)
  values (p_bucket, v_start, v_end, 1)
  on conflict (bucket, window_start) do update set hits = r.hits + 1
  returning r.hits into v_hits;

  -- About one call in a hundred clears out windows that have ended.
  if random() < 0.01 then
    delete from public.rate_limits where expires_at < now() - interval '1 hour';
  end if;

  return jsonb_build_object(
    'ok', v_hits <= p_limit,
    'remaining', greatest(0, p_limit - v_hits),
    'retry_after', case when v_hits <= p_limit then 0
                        else greatest(1, ceil(extract(epoch from (v_end - now())))::integer) end
  );
end;
$$;

-- Takes a lease ("one crawl of this site at a time") for p_seconds, unless
-- someone holds an unexpired one. True when taken. Leases use window_start
-- 'epoch' and are released with rate_limit_reset, or simply expire.
create or replace function public.rate_limit_lease(p_bucket text, p_seconds integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_taken boolean;
begin
  insert into public.rate_limits as r (bucket, window_start, expires_at, hits)
  values (p_bucket, 'epoch'::timestamptz, now() + make_interval(secs => greatest(1, least(coalesce(p_seconds, 60), 3600))), 1)
  on conflict (bucket, window_start) do update
    set expires_at = excluded.expires_at, hits = 1
    where r.expires_at <= now()
  returning true into v_taken;
  return coalesce(v_taken, false);
end;
$$;

create or replace function public.rate_limit_reset(p_bucket text)
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.rate_limits where bucket = p_bucket;
$$;

revoke all on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.rate_limit_reset(text) from public, anon, authenticated;
revoke all on function public.rate_limit_lease(text, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;
grant execute on function public.rate_limit_reset(text) to service_role;
grant execute on function public.rate_limit_lease(text, integer) to service_role;
