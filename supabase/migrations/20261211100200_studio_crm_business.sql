-- =============================================================================
-- HeyJohnry Studio — 3. Leads CRM & freelance business management
-- All tables are private: admins only (RLS + no anon grants). Public lead
-- submissions are written by the server (/api/contact) with the service role.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Clients
-- ---------------------------------------------------------------------------
create table if not exists public.clients (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (char_length(name) between 1 and 160),
  company        text,
  email          text,
  phone          text,
  country        text,
  website        text,
  status         text not null default 'active' check (status in ('prospect', 'active', 'inactive', 'archived')),
  notes          text,
  source_lead_id uuid,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists clients_status_idx on public.clients (status, created_at desc);
create index if not exists clients_email_idx on public.clients (lower(email));

-- ---------------------------------------------------------------------------
-- Leads
-- ---------------------------------------------------------------------------
create table if not exists public.leads (
  id                   uuid primary key default gen_random_uuid(),
  full_name            text not null check (char_length(full_name) between 1 and 160),
  email                text not null check (char_length(email) between 3 and 254),
  phone                text,
  company              text,
  project_type         text,
  description          text not null default '',
  budget_range         text,
  budget_amount        numeric(12, 2) check (budget_amount is null or budget_amount >= 0),
  currency             text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  timeline             text,
  reference_url        text,
  status               text not null default 'new'
                       check (status in ('new', 'contacted', 'qualified', 'proposal_sent', 'negotiation', 'won', 'lost', 'archived')),
  is_priority          boolean not null default false,
  source               text not null default 'website_form'
                       check (source in ('website_form', 'manual', 'referral', 'email', 'social', 'other')),
  landing_page         text,
  referrer             text,
  utm_source           text,
  utm_medium           text,
  utm_campaign         text,
  visitor_id           uuid,
  session_id           uuid,
  client_id            uuid references public.clients (id) on delete set null,
  follow_up_at         timestamptz,
  last_contacted_at    timestamptz,
  notification_status  text not null default 'pending' check (notification_status in ('pending', 'sent', 'failed', 'skipped')),
  submission_fingerprint text,
  archived_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index if not exists leads_status_created_idx on public.leads (status, created_at desc);
create index if not exists leads_created_idx on public.leads (created_at desc);
create index if not exists leads_email_idx on public.leads (lower(email));
create index if not exists leads_follow_up_idx on public.leads (follow_up_at) where follow_up_at is not null;
create index if not exists leads_fingerprint_idx on public.leads (submission_fingerprint, created_at desc);

alter table public.clients
  drop constraint if exists clients_source_lead_id_fkey;
alter table public.clients
  add constraint clients_source_lead_id_fkey foreign key (source_lead_id) references public.leads (id) on delete set null;

create table if not exists public.lead_notes (
  id         uuid primary key default gen_random_uuid(),
  lead_id    uuid not null references public.leads (id) on delete cascade,
  author_id  uuid references auth.users (id) on delete set null,
  body       text not null check (char_length(body) between 1 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lead_notes_lead_idx on public.lead_notes (lead_id, created_at desc);

create table if not exists public.lead_activities (
  id         uuid primary key default gen_random_uuid(),
  lead_id    uuid not null references public.leads (id) on delete cascade,
  actor_id   uuid references auth.users (id) on delete set null,
  type       text not null,
  detail     jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists lead_activities_lead_idx on public.lead_activities (lead_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Client projects, milestones, payments
-- ---------------------------------------------------------------------------
create table if not exists public.client_projects (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid references public.clients (id) on delete set null,
  name            text not null check (char_length(name) between 1 and 200),
  description     text,
  category        text,
  status          text not null default 'planning'
                  check (status in ('planning', 'in_progress', 'on_hold', 'completed', 'cancelled')),
  start_date      date,
  deadline        date,
  completed_at    timestamptz,
  budget          numeric(12, 2) check (budget is null or budget >= 0),
  currency        text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  payment_status  text not null default 'unpaid'
                  check (payment_status in ('unpaid', 'partially_paid', 'paid', 'overdue', 'not_applicable')),
  technologies    text[] not null default '{}',
  repository_url  text,
  production_url  text,
  internal_notes  text,
  board_order     integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists client_projects_status_idx on public.client_projects (status, board_order);
create index if not exists client_projects_deadline_idx on public.client_projects (deadline) where deadline is not null;
create index if not exists client_projects_client_idx on public.client_projects (client_id);

create table if not exists public.project_milestones (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.client_projects (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 200),
  due_date      date,
  completed_at  timestamptz,
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists project_milestones_project_idx on public.project_milestones (project_id, display_order);

create table if not exists public.project_payments (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.client_projects (id) on delete cascade,
  amount     numeric(12, 2) not null check (amount > 0),
  currency   text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  status     text not null default 'pending' check (status in ('pending', 'paid', 'overdue', 'cancelled')),
  due_date   date,
  paid_at    timestamptz,
  method     text,
  reference  text,
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists project_payments_project_idx on public.project_payments (project_id);
create index if not exists project_payments_status_idx on public.project_payments (status, due_date);

-- ---------------------------------------------------------------------------
-- Opportunities & proposals
-- ---------------------------------------------------------------------------
create table if not exists public.opportunities (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null check (char_length(title) between 1 and 200),
  lead_id             uuid references public.leads (id) on delete set null,
  client_id           uuid references public.clients (id) on delete set null,
  requirements        text,
  estimated_value     numeric(12, 2) check (estimated_value is null or estimated_value >= 0),
  currency            text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  probability         smallint not null default 20 check (probability between 0 and 100),
  stage               text not null default 'new'
                      check (stage in ('new', 'discovery', 'proposal', 'negotiation', 'won', 'lost')),
  expected_close_date date,
  follow_up_at        timestamptz,
  notes               text,
  lost_reason         text,
  closed_at           timestamptz,
  board_order         integer not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists opportunities_stage_idx on public.opportunities (stage, board_order);
create index if not exists opportunities_close_idx on public.opportunities (expected_close_date);

create table if not exists public.proposals (
  id             uuid primary key default gen_random_uuid(),
  opportunity_id uuid references public.opportunities (id) on delete set null,
  client_id      uuid references public.clients (id) on delete set null,
  lead_id        uuid references public.leads (id) on delete set null,
  title          text not null check (char_length(title) between 1 and 200),
  summary        text,
  amount         numeric(12, 2) check (amount is null or amount >= 0),
  currency       text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  status         text not null default 'draft'
                 check (status in ('draft', 'sent', 'viewed', 'accepted', 'declined', 'expired')),
  sent_at        timestamptz,
  valid_until    date,
  document_url   text,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists proposals_status_idx on public.proposals (status, created_at desc);
create index if not exists proposals_opportunity_idx on public.proposals (opportunity_id);

-- ---------------------------------------------------------------------------
-- Follow-ups (linkable to a lead, client, opportunity or project)
-- ---------------------------------------------------------------------------
create table if not exists public.follow_ups (
  id             uuid primary key default gen_random_uuid(),
  title          text not null check (char_length(title) between 1 and 200),
  notes          text,
  due_at         timestamptz not null,
  completed_at   timestamptz,
  priority       text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  lead_id        uuid references public.leads (id) on delete cascade,
  client_id      uuid references public.clients (id) on delete cascade,
  opportunity_id uuid references public.opportunities (id) on delete cascade,
  project_id     uuid references public.client_projects (id) on delete cascade,
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists follow_ups_open_idx on public.follow_ups (due_at) where completed_at is null;
create index if not exists follow_ups_lead_idx on public.follow_ups (lead_id);

-- ---------------------------------------------------------------------------
-- Financial view (respects the caller's RLS)
-- ---------------------------------------------------------------------------
create or replace view public.client_project_financials
with (security_invoker = true) as
select
  p.id as project_id,
  p.client_id,
  p.name,
  p.status,
  p.currency,
  coalesce(p.budget, 0) as budget,
  coalesce(sum(pay.amount) filter (where pay.status = 'paid'), 0) as paid_total,
  coalesce(sum(pay.amount) filter (where pay.status in ('pending', 'overdue')), 0) as scheduled_total,
  coalesce(sum(pay.amount) filter (where pay.status = 'overdue'), 0) as overdue_total,
  greatest(coalesce(p.budget, 0) - coalesce(sum(pay.amount) filter (where pay.status = 'paid'), 0), 0) as outstanding
from public.client_projects p
left join public.project_payments pay on pay.project_id = p.id
group by p.id;

-- ---------------------------------------------------------------------------
-- updated_at triggers + RLS (admins only) for every table in this module
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['clients', 'leads', 'lead_notes', 'client_projects', 'project_milestones',
                           'project_payments', 'opportunities', 'proposals', 'follow_ups']
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.studio_set_updated_at()',
                   t || '_updated_at', t);
  end loop;

  foreach t in array array['clients', 'leads', 'lead_notes', 'lead_activities', 'client_projects', 'project_milestones',
                           'project_payments', 'opportunities', 'proposals', 'follow_ups']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "admins manage %s" on public.%I', t, t);
    execute format('create policy "admins manage %s" on public.%I for all to authenticated using ((select public.studio_is_admin())) with check ((select public.studio_is_admin()))', t, t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
end $$;

revoke all on table public.client_project_financials from anon, authenticated;
grant select on table public.client_project_financials to authenticated, service_role;

-- lead_activities is an audit trail: no edits, only inserts (by triggers or admins)
revoke update on table public.lead_activities from authenticated;

-- ---------------------------------------------------------------------------
-- Lead timeline + notifications (triggers)
-- ---------------------------------------------------------------------------
create or replace function public.leads_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    insert into public.lead_activities (lead_id, actor_id, type, detail)
    values (new.id, v_actor, 'created', jsonb_build_object('source', new.source, 'status', new.status));

    if new.source = 'website_form' then
      perform public.notify_admins(
        'lead_new',
        'New inquiry from ' || new.full_name,
        coalesce(new.project_type, 'Project inquiry') || coalesce(' · ' || new.budget_range, ''),
        '/studio/business/leads/' || new.id,
        'info', 'lead', new.id::text, 'lead_new:' || new.id
      );
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.lead_activities (lead_id, actor_id, type, detail)
    values (new.id, v_actor, 'status_changed', jsonb_build_object('from', old.status, 'to', new.status));

    if new.status = 'qualified' then
      perform public.notify_admins(
        'lead_qualified', new.full_name || ' is now a qualified lead', new.project_type,
        '/studio/business/leads/' || new.id, 'success', 'lead', new.id::text, 'lead_qualified:' || new.id
      );
    end if;
  end if;

  if new.is_priority is distinct from old.is_priority then
    insert into public.lead_activities (lead_id, actor_id, type, detail)
    values (new.id, v_actor, 'priority_changed', jsonb_build_object('priority', new.is_priority));
  end if;

  if new.follow_up_at is distinct from old.follow_up_at then
    insert into public.lead_activities (lead_id, actor_id, type, detail)
    values (new.id, v_actor, 'follow_up_set', jsonb_build_object('follow_up_at', new.follow_up_at));
  end if;

  if new.budget_amount is distinct from old.budget_amount or new.budget_range is distinct from old.budget_range then
    insert into public.lead_activities (lead_id, actor_id, type, detail)
    values (new.id, v_actor, 'budget_updated',
            jsonb_build_object('budget_range', new.budget_range, 'budget_amount', new.budget_amount, 'currency', new.currency));
  end if;

  if new.client_id is distinct from old.client_id and new.client_id is not null then
    insert into public.lead_activities (lead_id, actor_id, type, detail)
    values (new.id, v_actor, 'converted', jsonb_build_object('client_id', new.client_id));
  end if;

  if new.notification_status is distinct from old.notification_status and new.notification_status in ('sent', 'failed') then
    insert into public.lead_activities (lead_id, actor_id, type, detail)
    values (new.id, v_actor, 'notification_' || new.notification_status, '{}'::jsonb);
  end if;

  return new;
end;
$$;

drop trigger if exists leads_audit_insert on public.leads;
create trigger leads_audit_insert after insert on public.leads
  for each row execute function public.leads_audit();

drop trigger if exists leads_audit_update on public.leads;
create trigger leads_audit_update after update on public.leads
  for each row execute function public.leads_audit();

create or replace function public.lead_notes_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.lead_activities (lead_id, actor_id, type, detail)
  values (new.lead_id, new.author_id, 'note_added', jsonb_build_object('note_id', new.id, 'preview', left(new.body, 140)));
  return new;
end;
$$;

drop trigger if exists lead_notes_audit on public.lead_notes;
create trigger lead_notes_audit after insert on public.lead_notes
  for each row execute function public.lead_notes_audit();

create or replace function public.client_projects_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'completed' and new.completed_at is null then
      new.completed_at := now();
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists client_projects_completed on public.client_projects;
create trigger client_projects_completed before update on public.client_projects
  for each row execute function public.client_projects_notify();

create or replace function public.client_projects_status_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    perform public.notify_admins(
      'project_status',
      new.name || ': ' || replace(old.status, '_', ' ') || ' → ' || replace(new.status, '_', ' '),
      null,
      '/studio/business/projects/' || new.id,
      case when new.status = 'completed' then 'success' when new.status in ('on_hold', 'cancelled') then 'warning' else 'info' end,
      'client_project', new.id::text, null
    );
  end if;
  return new;
end;
$$;

drop trigger if exists client_projects_status_notify on public.client_projects;
create trigger client_projects_status_notify after update on public.client_projects
  for each row execute function public.client_projects_status_notify();

-- Opportunity closing bookkeeping
create or replace function public.opportunities_close()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.stage in ('won', 'lost') and (tg_op = 'INSERT' or old.stage is distinct from new.stage) then
    new.closed_at := coalesce(new.closed_at, now());
    if new.stage = 'won' then new.probability := 100; else new.probability := 0; end if;
  elsif new.stage not in ('won', 'lost') then
    new.closed_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists opportunities_close on public.opportunities;
create trigger opportunities_close before insert or update on public.opportunities
  for each row execute function public.opportunities_close();

-- ---------------------------------------------------------------------------
-- Reminders: called daily by the cron route (service role) — creates
-- deduplicated notifications for upcoming deadlines and due follow-ups.
-- ---------------------------------------------------------------------------
create or replace function public.studio_generate_reminders(p_days_ahead integer default 3)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deadlines integer := 0;
  v_followups integer := 0;
  v_overdue integer := 0;
  rec record;
begin
  perform public.studio_assert_admin();

  for rec in
    select id, name, deadline from public.client_projects
    where status in ('planning', 'in_progress', 'on_hold')
      and deadline is not null
      and deadline <= (now() at time zone 'Asia/Manila')::date + greatest(p_days_ahead, 0)
  loop
    v_deadlines := v_deadlines + public.notify_admins(
      'project_deadline',
      rec.name || case when rec.deadline < (now() at time zone 'Asia/Manila')::date then ' is past its deadline' else ' is due ' || to_char(rec.deadline, 'Mon DD') end,
      null, '/studio/business/projects/' || rec.id,
      case when rec.deadline < (now() at time zone 'Asia/Manila')::date then 'critical' else 'warning' end,
      'client_project', rec.id::text, 'deadline:' || rec.id || ':' || rec.deadline
    );
  end loop;

  for rec in
    select id, title, due_at from public.follow_ups
    where completed_at is null and due_at <= now() + interval '1 day'
  loop
    v_followups := v_followups + public.notify_admins(
      'follow_up_due', 'Follow-up: ' || rec.title, to_char(rec.due_at at time zone 'Asia/Manila', 'Mon DD, HH24:MI'),
      '/studio/business/follow-ups', 'warning', 'follow_up', rec.id::text, 'follow_up:' || rec.id || ':' || rec.due_at::date
    );
  end loop;

  for rec in
    select id, full_name, follow_up_at from public.leads
    where follow_up_at is not null and follow_up_at <= now() + interval '1 day'
      and status not in ('won', 'lost', 'archived')
  loop
    v_followups := v_followups + public.notify_admins(
      'follow_up_due', 'Follow up with ' || rec.full_name, null,
      '/studio/business/leads/' || rec.id, 'warning', 'lead', rec.id::text, 'lead_follow_up:' || rec.id || ':' || rec.follow_up_at::date
    );
  end loop;

  for rec in
    select pay.id, pay.amount, pay.currency, pay.due_date, p.name, p.id as project_id
    from public.project_payments pay
    join public.client_projects p on p.id = pay.project_id
    where pay.status = 'pending' and pay.due_date is not null
      and pay.due_date < (now() at time zone 'Asia/Manila')::date
  loop
    update public.project_payments set status = 'overdue' where id = rec.id;
    v_overdue := v_overdue + public.notify_admins(
      'payment_overdue', 'Payment overdue: ' || rec.name, rec.currency || ' ' || rec.amount,
      '/studio/business/projects/' || rec.project_id, 'critical', 'project_payment', rec.id::text, 'payment_overdue:' || rec.id
    );
  end loop;

  return jsonb_build_object('deadlines', v_deadlines, 'follow_ups', v_followups, 'overdue_payments', v_overdue);
end;
$$;

revoke all on function public.studio_generate_reminders(integer) from public, anon;
grant execute on function public.studio_generate_reminders(integer) to authenticated, service_role;

-- Trigger functions are not meant to be called directly
revoke all on function public.leads_audit() from public, anon, authenticated;
revoke all on function public.lead_notes_audit() from public, anon, authenticated;
revoke all on function public.client_projects_notify() from public, anon, authenticated;
revoke all on function public.client_projects_status_notify() from public, anon, authenticated;
revoke all on function public.opportunities_close() from public, anon, authenticated;
