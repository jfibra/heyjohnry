-- =============================================================================
-- HeyJohnry Studio — SEO Management: let admins ignore broken-link findings
--
-- The daily link scanner upserts public.broken_links on (source_path, url)
-- and sets resolved_at when a link works again. "Ignore" needs its own
-- column so the scanner's next run doesn't re-open an ignored finding.
-- Idempotent. RLS on broken_links (admins only) is defined in
-- 20261211100400_studio_monitoring.sql and applies to the new column.
-- =============================================================================

alter table public.broken_links
  add column if not exists ignored_at timestamptz;

create index if not exists broken_links_ignored_idx
  on public.broken_links (ignored_at)
  where ignored_at is not null;

-- Already enabled by the monitoring migration; repeated so this file is safe
-- to apply on its own.
alter table public.broken_links enable row level security;
