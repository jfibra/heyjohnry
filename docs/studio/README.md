# HeyJohnry Studio

A private command centre at **`/studio`** for heyjohnry.com. It covers first-party
analytics, the leads CRM, clients and projects, the website CMS, SEO, site
health and error logs. It runs inside the same Next.js app as the public site
and uses Supabase for authentication, data and file storage.

- Code conventions: [`CONVENTIONS.md`](./CONVENTIONS.md)
- Security and RLS audit: [`SECURITY.md`](./SECURITY.md)

## 1. Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public | Publishable (anon) key. All access through it is governed by RLS. |
| `SUPABASE_SECRET_KEY` | **server only** | Secret (service-role) key, used for lead intake, analytics ingestion, admin invites and cron jobs. Never prefix with `NEXT_PUBLIC_`. |
| `DATABASE_URL` (or `DATABASEURL`) | local only | Direct Postgres connection (IPv6-only host). Only the migration and admin scripts use it. |
| `DATABASE_POOLER_URL` | local only | IPv4 session-pooler connection. Preferred by `scripts/studio/apply-migrations.mjs` when set. |
| `NEXT_PUBLIC_SITE_URL` | server | Canonical origin for links in auth emails (defaults to `https://heyjohnry.com`). |
| `CRON_SECRET` | **server only** | Bearer token that scheduled jobs must send to `/api/cron/*`. |
| `RATE_LIMIT_SALT` | server (optional) | Salt for hashing client addresses in the in-memory rate limiter. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `MAIL_FROM`, `MAIL_FROM_NAME` | **server only** | Outgoing mail for new-lead notifications. If `SMTP_PASSWORD` is unset, leads are still saved and marked "notification skipped". |
| `MYDAILYKIT_*` | server | Existing SEO metadata service (unchanged). |

Studio image uploads go to the **`heyjohnry`** storage bucket
(`src/lib/studio/storage.ts`) through the Supabase client. The bucket is public
to read, and only Studio admins can upload, replace or delete through the API.
The `S3_*` and `NEXT_PUBLIC_STORAGE_URL` values point at the same bucket but
the app code does not use them. S3 access keys bypass storage policies, so keep
them server-side only. **Rotate the S3 access key
that used to be hard-coded in `src/lib/s3.ts`** (old project): it is still in
git history.

## 2. Database

Migrations live in `supabase/migrations/` and are idempotent:

| File | Contents |
| --- | --- |
| `…100000_studio_foundation.sql` | Admin allowlist (`admin_profiles`), helper functions (`studio_is_admin`, `studio_is_owner`), activity log, site settings, notifications |
| `…100100_studio_analytics.sql` | Visitors, sessions, page views, events, daily rollups, ingestion and report functions, retention |
| `…100200_studio_crm_business.sql` | Leads, notes, activity timeline, clients, projects, milestones, payments, opportunities, proposals, follow-ups, financial view, reminders |
| `…100300_studio_cms.sql` | Portfolio, gallery, services, blog, skills, experience, testimonials, FAQs, developer tools, SEO pages, redirects, short links, the original `studio-media` bucket (retired by `105300`); migrates the legacy `inquiries` into `leads` |
| `…100400_studio_monitoring.sql` | Website checks, broken links, grouped application errors |
| `…100500_studio_seed_content.sql` | The site's existing content (generated from `src/data/*.ts`) |
| `…105000_studio_broken_link_ignore.sql` | `broken_links.ignored_at`, so an ignored finding stays ignored across scans |
| `…105100_studio_services_cta_default.sql` | Clears the seeded service button text so `/services` keeps its original "Inquire About Service" buttons |
| `…105200_studio_public_column_privileges.sql` | Column-level grants that keep internal fields (SEO/redirect notes, hidden prices, redirect stats) out of the public API; adds `services.public_price_label` |
| `…105300_studio_media_heyjohnry_bucket.sql` | Studio uploads move to the `heyjohnry` bucket (admin-only write policies); the `studio-media` policies are dropped. The empty `studio-media` bucket was deleted through the Storage API, because Supabase blocks deleting buckets from SQL. |

> **Public API rule:** `anon` reads `services`, `seo_pages`, `redirects` and
> `site_settings` through column grants. A new column on those tables is
> private until a migration grants it, and public loaders must list their
> columns instead of `select("*")`. See [`SECURITY.md`](./SECURITY.md#3-row-level-security).

Apply them with either:

```bash
node --env-file=.env.local scripts/studio/apply-migrations.mjs --status   # see what is pending
node --env-file=.env.local scripts/studio/apply-migrations.mjs            # apply
# or, with the Supabase CLI linked to the project:
supabase db push
```

Both record versions in `supabase_migrations.schema_migrations`, so they never
apply a file twice. To regenerate the content seed after editing `src/data/*`:
`node scripts/studio/generate-content-seed.mjs`.

Until the migrations are applied, the public site serves its bundled content
and the contact form emails inquiries directly. Nothing breaks.

## 3. Authentication setup (once)

> **Shared Supabase project.** The project `huudxkjqeisywmqurmco` also hosts
> another app (SkillForge). Its users, Site URL, sign-up setting and email
> templates are shared, so **do not** disable sign-ups, change the Site URL or
> edit the auth email templates for Studio. Studio's own objects are
> namespaced: helpers are `studio_is_admin()`, `studio_is_owner()`,
> `studio_is_service_role()` and `studio_set_updated_at()`. The other app's
> `is_admin()`, `set_updated_at()`, `profiles` and auth triggers are never
> touched. The migration test harness checks this.

1. Studio access is enforced by the `admin_profiles` allowlist on the server.
   An account from the other app cannot reach Studio unless it is explicitly
   added as an administrator.
2. **Authentication → URL configuration → Redirect URLs**: add
   `https://heyjohnry.com/studio/auth/confirm` and
   `http://localhost:3000/studio/auth/confirm`. This is additive and does not
   affect the other app.
3. Password-reset and invite emails use the default templates. They redirect to
   `/studio/auth/confirm` with a one-time code (PKCE), so open the link **in
   the same browser** that requested it.
4. Creating a Studio account adds a row to `auth.users`. The other app's
   `on_auth_user_created` trigger will also give that account a (learner) row in
   its own `profiles` table. That's expected and harmless.
5. Create the first owner account (you'll be prompted for the password; it
   is never echoed):
   ```bash
   node --env-file=.env.local scripts/studio-create-admin.mjs --email you@example.com --name "Your Name"
   ```
   Options: `--role admin` (default `owner`), `--set-password` (reset the
   password of an existing account), `--invite` (create the account without a
   password; the person sets one with "Forgot password").
6. Sign in at `/studio/login`. Invite more administrators from
   **Settings → Administrators** (owner only).

### Connecting to the database from this machine

The direct host `db.<ref>.supabase.co` is IPv6-only. On networks without IPv6,
scripts use `DATABASE_POOLER_URL`, the IPv4 session pooler
(`aws-1-ap-southeast-2.pooler.supabase.com:5432`, user `postgres.<ref>`), which
supports DDL. Supabase pooler hostnames can change; copy the current one from
**Connect → Session pooler** in the dashboard if it stops resolving.

## 4. Analytics and privacy

- The tracker (`src/lib/analytics/tracker.ts`) loads after the page is idle on
  public pages only. It never loads in Studio.
- It stores a random visitor ID and session ID (30 minutes of inactivity ends a
  session) in `localStorage`. It sets no cookies and does no fingerprinting.
- Data is batched to `/api/collect`. The collector drops bots, rate-limits by a
  salted hash of the client address and reduces the request to coarse
  dimensions: country and region from the hosting edge, device, browser and OS
  class. It strips query strings and never stores IP addresses or raw user
  agents.
- Never collected: form contents, tool inputs or outputs, generated passwords,
  uploaded files.
- The contact form attaches only the anonymous visit IDs. The server looks up
  the attribution itself.
- Consent modes (**Settings → Analytics**): `off` (no banner), `notice`
  (tracking with an opt-out notice; the default) and `opt_in` (no tracking until
  accepted). Global Privacy Control and Do Not Track are honoured when enabled.
  Visitors can change their choice at `/privacy`.
- Retention: raw sessions, page views and events are deleted after
  `raw_retention_days` (default 395) by the daily job. Daily rollups are kept.
- Browsers used to sign in to Studio are excluded from analytics when
  "Exclude Studio browsers" is on.

## 5. Scheduled jobs

| Route | Schedule | Work |
| --- | --- | --- |
| `GET /api/cron/health` | every 10 minutes (`*/10 * * * *`, needs Vercel Pro) | Uptime, API and database checks, "site down" / "recovered" alerts |
| `GET /api/cron/daily` | daily, 02:00 Manila | Analytics rollup and retention, deadline, follow-up and overdue-payment reminders, monitoring retention, broken-link scan |

Both require `Authorization: Bearer $CRON_SECRET` (Vercel sends it
automatically when `CRON_SECRET` is set in the project). Without the variable
both routes answer 503. To trigger one by hand:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://heyjohnry.com/api/cron/health
```

The project is on Vercel Pro. On the Hobby plan a schedule that runs more
than once a day makes the deployment fail: change the health job to a daily
schedule there, and use an external pinger for uptime.

## 6. Public website integration

Published CMS content is read with the publishable key through
`src/lib/content/public.ts`. That code is cached with tags and falls back to
`src/data/*` if the database is unreachable. Studio edits call `updateTag()`,
so changes go live straight away. Scheduled blog posts appear within about five
minutes of their publish time. Redirects managed in **SEO → Redirects** are
applied by `src/proxy.ts`, which caches them for 60 seconds and fails open.
