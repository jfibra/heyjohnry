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
| `MCP_PUBLIC_ORIGIN` | server (optional) | Origin the Claude connector puts in its OAuth metadata. Production uses `https://heyjohnry.com`; set this only to test the connector through a tunnel. |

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

## 7. Claude connector (MCP)

A remote MCP server lets a Claude agent write blog posts through Studio. It
can save drafts and schedule posts. It can't publish immediately, unpublish
or delete anything: a person reviews and publishes in Studio.

**Connector URL:** `https://heyjohnry.com/api/mcp`

### Adding it in Claude

1. In Claude, open **Settings → Connectors** and choose **Add custom connector**.
2. Name it (for example "HeyJohnry Studio"), paste the connector URL, and
   choose **Add**. Leave the advanced OAuth fields empty: Claude registers
   itself.
3. Choose **Connect**. Claude opens Studio's sign-in. Sign in as an active
   Studio administrator, check the request, and choose **Allow**.

The connection belongs to the administrator who allowed it. Their email is on
every activity log entry, and the 5-a-day limit is counted per administrator.

For **MCP Inspector**, run `npx @modelcontextprotocol/inspector`, choose the
Streamable HTTP transport, enter the connector URL (or
`http://localhost:3000/api/mcp` against `npm run dev`) and connect. Inspector
registers itself and runs the same sign-in; its localhost callback is
accepted.

### Revoking access

Go to **Settings → Connected apps** in Studio and choose **Disconnect** next to
the app. Its access and refresh tokens stop working at once, and Claude has to
be connected again. Deactivating an administrator in **Settings →
Administrators** also stops their connections: tokens are checked against an
active administrator on every request. Removing the connector in Claude may not
revoke its tokens, so disconnect it in Studio as well.

### Tools

| Tool | What it does |
| --- | --- |
| `list_posts` | Posts with status (draft, scheduled, published), category, tags, publish date, and whether the agent may still edit them. Filters: status, category, `created_by_agent`; paginated. |
| `get_post` | One post by id or slug, with its Markdown and SEO fields. |
| `list_categories` | The four blog categories. |
| `list_tags` | Existing tags with post counts. |
| `list_site_pages` | Service pages, free tools and published posts, for internal links. |
| `create_post` | Creates a draft, or a scheduled post with `publish_at` 1 hour to 90 days ahead. |
| `update_post` | Changes an agent-created post while it is a draft or more than an hour from going live. Only the fields passed change. |
| `upload_cover_image` | Stores a PNG, JPEG or WebP (5 MB max; 3 MB as base64) from a URL or base64 in the `heyjohnry` bucket under `blog/<year>/`, and returns the URL for `cover_image_url`. |

### Guardrails

- **Status:** posts are only drafts or scheduled (published with a future
  date, as in Studio). `publish_at` needs a time zone and must be 1 hour to 90
  days ahead. Scheduled posts go live through the health job, as Studio's do.
- **Creates:** at most 5 new posts per administrator in any 24 hours. Titles
  (ignoring case and spacing) and slugs must be unique.
- **Editing:** `update_post` only works on posts the connector created. Once
  anyone saves the post in Studio (or unpublishes it), it is locked and the
  agent can't change it again. It also can't change a post that is live or
  goes live within the hour.
- **Content:** Markdown only. Raw HTML and links other than http(s), mailto,
  tel or site paths are refused. `<!-- comments -->` are allowed, for
  `TODO-JOHNRY` notes, and the site hides them. Covers must come from
  `upload_cover_image` or a site path.
- **Marking:** agent posts get an **AI draft** badge in **Website → Blog**
  (**AI-written** once live) and a notice on the edit page. The origin is
  stored in `blog_post_origins`. `/news` renders exactly as before.
- **Audit:** every call is logged in `admin_activity_logs` as the connecting
  administrator. Changes are logged as `mcp.<tool>` and reads as
  `mcp.read.<tool>` (reads appear only in **Developer → Activity**). The log
  stores the app, grant and arguments, but not post bodies or images. Refused
  calls are logged too.
- **Images by URL** go through the same fetcher as the website audit. It
  blocks private and loopback addresses (checked after every redirect) and
  limits size and time. 20 uploads per administrator a day.

### How it works

- `src/app/api/mcp/route.ts`: Streamable HTTP via the official SDK
  (`@modelcontextprotocol/sdk`), stateless, with JSON responses.
  `src/lib/mcp/http.ts` checks the Origin header, then the bearer token, then
  runs the tools in `src/lib/mcp/server.ts`. The rules are in
  `src/lib/mcp/blog/service.ts` and `rules.ts`.
- OAuth 2.1 authorization server (`src/lib/mcp/oauth/`):
  - Discovery: `/.well-known/oauth-protected-resource` (RFC 9728) and
    `/.well-known/oauth-authorization-server` (RFC 8414).
  - Dynamic client registration at `/api/oauth/register`. Only Claude's
    callbacks (`https://claude.ai/api/mcp/auth_callback`,
    `https://claude.com/api/mcp/auth_callback`) and localhost are accepted.
  - Consent at `/studio/connect/authorize`.
  - `/api/oauth/token` and `/api/oauth/revoke`.
  - PKCE S256 is required.
  - Access tokens last 1 hour. Refresh tokens last 30 days and rotate on use;
    reusing an old one ends the connection.
  - Tokens are stored only as SHA-256 hashes, in `mcp_oauth_*` tables that
    only the service role can read.
- Migration: `supabase/migrations/20261222090000_mcp_connector.sql`.
- Tests: `tests/mcp-oauth.test.ts`, `tests/mcp-blog.test.ts`,
  `tests/mcp-server.test.ts` and `tests/e2e/mcp-oauth.spec.ts`.
