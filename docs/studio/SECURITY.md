# HeyJohnry Studio: security and RLS audit

Audited on 2026-12-11 against Supabase project `huudxkjqeisywmqurmco`, with all
ten migrations applied. Each claim below was checked in one of three ways:

- **Harness:** the PGlite test harness, which runs every migration twice and then
  tries reads and writes as `anon`, as a signed-in non-admin and as an admin.
- **Live REST:** requests made with the publishable key against the live project.
- **Code:** read directly in this repository.

## 1. Trust boundaries

| Actor | Key / role | Can do |
| --- | --- | --- |
| Visitor | publishable key → `anon` | Read **published** CMS rows (only the public columns, see §3). Post to `/api/collect` and `/api/contact`, which write through the server. |
| Signed-in user of the other app (SkillForge) | user JWT → `authenticated` | Nothing in Studio. Not on the admin allowlist, so every Studio policy and function refuses them. They can't read the four tables in §3 either. |
| Studio admin | user JWT → `authenticated` with an active `admin_profiles` row | Full access to Studio tables through `studio_is_admin()` policies. |
| Studio owner | as admin, `role = 'owner'` | In addition, manages administrators and owner-only settings. |
| Server routes / cron | secret key → `service_role` | Lead intake, analytics ingestion, invites, cron jobs. Never sent to the browser. |

## 2. Authentication and authorization

- **No public registration in Studio.** Access needs an active row in
  `admin_profiles`. The first owner is created with
  `scripts/studio-create-admin.mjs`, later admins by invite from the owner.
- **Checked on the server, at every layer:**
  - `src/proxy.ts` sends signed-out requests for `/studio/*` to the login page
    and adds `noindex`, `X-Frame-Options: DENY` and `Cache-Control: private, no-store`.
  - The `(app)` layout and every page call `requireAdmin()`. Owner-only screens
    call `requireOwner()`.
  - Every server action goes through `withAdmin()`, which checks the session
    again (`getClaims`) and re-reads `admin_profiles`. Owner-only actions pass
    `{ owner: true }`.
  - RLS policies and `security definer` functions call `studio_is_admin()`
    themselves, so a forged request to the database is refused too.
- **The client's claimed role is never trusted.** Role and active status are
  always read from `admin_profiles`. An admin can't change their own `role` or
  `is_active` (tested in the harness). The last active owner can't be
  deactivated or demoted.
- **Sign-in:**
  - Rate-limited per IP (10 per 15 minutes) and per email (5 per 15 minutes).
  - A wrong password and a non-admin account get the same error message.
  - A non-admin or deactivated account is signed out immediately.
- **Password reset:**
  - The reset form always gives the same answer, and sends mail only to active admins.
  - The emailed link is a single-use PKCE or `token_hash` link to `/studio/auth/confirm`.
  - Passwords must be at least 12 characters with letters and a number.
- **Changing a password** re-checks the current password on a separate client
  that doesn't keep a session. You can sign out of every other device at the same time.
- **Cron routes** (`/api/cron/*`) need `Authorization: Bearer $CRON_SECRET`,
  compared in constant time. They answer 503 if the secret isn't set and 401 if
  it's wrong.

## 3. Row-level security

Every table in `public` has RLS enabled (checked live: no table without it).

| Group | Tables | anon | Non-admin user | Admin |
| --- | --- | --- | --- | --- |
| Admin & system | `admin_profiles`, `admin_activity_logs`, `admin_notifications` | no access | no access | read. Activity log is append-only: update and delete are denied even for admins. Profile changes go through owner-only actions. |
| Analytics | `analytics_*` | no access | no access | read only through `studio_analytics_*` functions, which check admin |
| CRM / business | `leads`, `lead_notes`, `lead_activities`, `clients`, `client_projects`, `project_milestones`, `project_payments`, `opportunities`, `proposals`, `follow_ups` | no access | no access | full |
| Monitoring | `website_checks`, `broken_links`, `application_errors` | no access | no access | full |
| Public CMS | `projects`, `project_images`, `blog_*`, `services`, `skills`, `skill_categories`, `experiences`, `testimonials`, `faqs`, `developer_tools` | read rows that are published or visible | read the same rows (except `services`, see below) | full |
| Public config | `seo_pages`, `redirects`, `site_settings` (rows where `is_public`), `services` | read, **public columns only** | **no rows** | full |
| Short links | `short_links` | read active, unexpired links | same | full |

**Public columns only** (migration `105200`): RLS can hide rows but not columns,
so `anon` gets column-level `SELECT` grants that leave these out:
- `seo_pages.notes`
- `redirects.notes`, `hit_count` and `last_hit_at`
- `site_settings.updated_by`
- `services.price_label`

The public site reads the generated `services.public_price_label`, which holds
the price only while "show pricing" is on. Live REST checks: `select=*` and each
of the hidden columns return 401 (42501), and the public columns return 200.

> When you add a column to one of those four tables, `anon` cannot read it
> until it is granted in a migration. Public loaders must name their columns
> (`select("a, b")`, never `select("*")`).

**Inserts from the public site** never use the public key:
- **Contact form:** `/api/contact` validates the input (zod), rate-limits it,
  checks a honeypot and timing, and drops duplicates, then inserts with the
  service role.
- **Analytics:** `/api/collect` validates the payload and calls
  `analytics_ingest()`, which only `service_role` can execute.
- The old policies that let anyone insert into `inquiries` and `short_links`
  are removed.

**Functions** (35 in Studio):
- Every `security definer` function sets `search_path = ''`.
- `EXECUTE` is revoked from `public`. Ingestion and counter functions are
  granted to `service_role` only.
- Functions a signed-in user can call (reports, reminders, retention, notify)
  check `studio_assert_admin()` / `studio_is_admin()` internally (checked live).
- One exception: `studio_health_ping()` returns only `{ok, time, server_version}`
  to any signed-in user. Accepted: it contains no data.
- `anon` can execute only the trigger function `studio_set_updated_at`, which
  can't be called directly.

**Storage:** Studio uploads go to the `heyjohnry` bucket. It is public to read,
because the images are used on the site. Listing, upload, update and delete
through the API need `studio_is_admin()`. Tested in the harness: anon and a
signed-in non-admin are refused, an admin can upload. Tested live: an upload
with the publishable key is refused.

The bucket has no server-side size or type limit, because it is also used over
S3. The Studio uploader accepts only JPEG, PNG, WebP, GIF and AVIF images up to
5 MB. S3 access keys bypass storage policies, so treat them like the secret key.

**Shared project:** the other app's `is_admin()`, `set_updated_at()`,
`profiles`, its policies and its `handle_new_user` trigger are untouched. The
harness recreates them and checks they're unchanged after all migrations.

## 4. Secrets

- The secret key (`SUPABASE_SECRET_KEY`) is used only in server modules:
  - API routes: `api/contact`, `api/collect`, `api/cron/*`
  - Studio: the Integrations page, the administrator actions, the auth actions
  - `src/proxy.ts`
  - `lib/monitoring`, `lib/security/rate-limit`, `lib/settings/server`,
    `lib/shortLinks`, `lib/studio/queries/system`
  - The Claude connector: `api/mcp`, `api/oauth/*` and `lib/mcp`. Its access
    is limited to the blog tables, its own `mcp_oauth_*` tables and the activity
    log; a test checks the table list.
- No `"use client"` file imports a server-only module (checked). The production
  build would also fail if one did.
- Only four `NEXT_PUBLIC_*` variables are referenced, none of them secret:
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_STORAGE_URL`.
- `.env*` is git-ignored. The Integrations page shows secrets only as
  "configured" or "missing".
- **Action needed:** an S3 access key was hard-coded in `src/lib/s3.ts` in
  earlier commits, and git history still has it. Rotate it in the old project.

## 5. Privacy (analytics and logs)

- **No cookies and no fingerprinting.** A random visitor ID and session ID live
  in `localStorage`.
- **Stored:**
  - IP addresses are never stored. Rate limiting uses a salted hash, held in memory only.
  - Raw user agents are reduced to browser, OS and device class.
  - Query strings are dropped from URLs.
- **Never collected:** form contents, tool inputs or outputs, generated
  passwords, uploaded files. Tool events carry only fixed verb labels.
- **Visitors are anonymous** unless they submit the contact form. Even then the
  form attaches only the anonymous IDs, and the server looks up the
  attribution itself.
- **Consent:** the modes are off, notice (default) and opt-in. Global Privacy
  Control and Do Not Track are honoured, and `/privacy` has an opt-out switch.
- **Retention:** raw rows are deleted after `raw_retention_days` (default 395)
  by the daily job.
- **Error logs** scrub JWTs, Supabase keys, bearer tokens, password- and
  secret-like values, database URLs, emails, IPs, phone-like numbers and long
  hex strings from messages, stacks, routes and context. They keep only the
  first 8 stack lines.

## 6. Input and output handling

- All server actions and API routes validate input with zod.
- Markdown (blog, case studies, notes) is rendered by a React renderer with no
  raw HTML. Links and images pass `safeUrl` (http(s), mailto, tel and relative only).
- CMS images are accepted only from site paths or Supabase public storage.
  Other hosts are rendered unoptimized and are never proxied.
- Lead CSV export protects against formula injection: cells starting with
  `= + - @ \t \r` are prefixed.
- A redirect can't start from a path under `/studio`, `/api` or `/_next`
  (enforced by a database constraint). Loops, self-redirects and
  case-insensitive duplicates are rejected.

## 7. Known limitations

- The Claude connector's OAuth callback `https://claude.com/api/mcp/auth_callback`
  is accepted, but Anthropic's documentation names only the claude.ai one.
  Remove it from `CLAUDE_REDIRECT_URIS` (`src/lib/mcp/config.ts`) if it's never
  used.

- Rate limits are kept in memory for each server instance. On serverless they
  slow abuse down but are not a hard limit. Use a shared store (for example
  Upstash) if abuse appears.
- The uptime check runs every 10 minutes from Vercel Cron (Pro plan). It runs
  inside Vercel, so it can't detect a Vercel-wide outage. For that, add an
  external pinger on `/api/cron/health` with the bearer token.
- Password-reset and invite links rely on the project's default email templates
  (shared with the other app). Reset links must be opened in the same browser.
  Invites sent over SMTP use a `token_hash` link, which works in any browser.
- Studio uploads aren't deleted from storage when the record that uses them is
  deleted.
