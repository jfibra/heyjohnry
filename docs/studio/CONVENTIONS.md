# HeyJohnry Studio — code conventions

How Studio screens are built. Follow these for every new page so security,
UX and data handling stay consistent. The reference implementation is
`src/app/studio/(app)/notifications/` (page + actions).

## Layout of the code

| Path | Purpose |
| --- | --- |
| `supabase/migrations/*.sql` | Schema, RLS policies, report RPCs. The source of truth for tables and columns. |
| `src/app/studio/(auth)/` | Login, forgot/reset password (no shell). |
| `src/app/studio/(app)/` | Every signed-in screen. `layout.tsx` calls `requireAdmin()` and renders the shell. |
| `src/app/studio/(app)/<module>/<screen>/page.tsx` | Server component page. |
| `src/app/studio/(app)/<module>/<screen>/actions.ts` | `"use server"` mutations for that screen. |
| `src/app/studio/(app)/<module>/<screen>/*.tsx` | Screen-specific client components (forms, boards). |
| `src/lib/studio/*` | Auth, action wrapper, types, formatting, date ranges, navigation. |
| `src/lib/studio/queries/<module>.ts` | Shared server-only data loaders (optional). |
| `src/components/studio/ui/*` | UI kit (import from `@/components/studio/ui`). |
| `src/components/studio/charts/*` | Charts (`TrendChart`, `BarList`, `ShareBar`, palette). |
| `src/lib/content/public.ts` | Cached, published-only content for the public website. |

## Security rules (non-negotiable)

1. **Pages**: first line is `const session = await requireAdmin();` (or `requireOwner()` for admin management). The layout also checks, but every page re-checks because pages can render independently of the layout.
2. **Mutations**: every server action is wrapped in `withAdmin(async (session) => …, options)` from `@/lib/studio/action`. It re-verifies the admin server-side, logs unexpected errors, refreshes the route on success and optionally writes an activity-log entry.
3. **Queries** use `session.supabase` (the admin's own session; RLS applies). Use `getSupabaseAdmin()` (service role) only where RLS cannot express the operation (inviting admins, cron jobs, public lead intake) and never in a client component.
4. **Validate all input with Zod** via `parse(schema, input)`; ids with `z.uuid()`. Never trust ids, roles or prices from the client; re-read from the database when it matters.
5. **No mock or sample data.** Empty tables render an `EmptyState` explaining how data will arrive. Never fabricate analytics, rankings, impressions or revenue.
6. **No secrets in the browser.** Only `NEXT_PUBLIC_SUPABASE_URL` and the publishable key are public.
7. Search input goes through `likePattern()` from `@/lib/studio/page` before `ilike`/`or()` filters.
8. Analytics screens show coarse, anonymous data only (no IPs, no names unless the visitor submitted a form).

## Server actions

```ts
"use server";
import { z } from "zod";
import { updateTag } from "next/cache";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { FormState } from "@/lib/studio/form-state";
import { CONTENT_TAGS } from "@/lib/content/tags";

const schema = z.object({ title: z.string().trim().min(1).max(200) });

export async function saveThing(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(schema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("things").insert(parsed.data).select("id").single();
      assertNoDbError(error, "save thing");
      updateTag(CONTENT_TAGS.projects); // only for content shown on the public site
      return { ok: true, message: "Saved", entityId: data.id, summary: `Created ${parsed.data.title}` };
    },
    { activity: { action: "thing.created", entityType: "thing" } }
  );
}
```

- Form actions have the `(prev: FormState, formData: FormData)` signature and are used with `<ActionForm action={…}>`.
- One-click actions take plain arguments and return `ActionResult`; bind ids with `.bind(null, id)` and use `<ActionButton action={…} confirm="…">`.
- To navigate after creating something, call `redirect()` inside the action (it passes through `withAdmin`).
- Datetime inputs: render with `toDateTimeLocal(value)` and convert back with `fromLocalDateTime(value)` (business timezone Asia/Manila).
- Public content changes must call `updateTag()` with the matching `CONTENT_TAGS` entry so the website updates immediately.

## UI kit

- `PageHeader` (title, description, actions, breadcrumbs, children for tabs/filters), `Card`/`CardHeader`/`CardBody`, `Table`/`THead`/`TH`/`TBody`/`TR`/`TD`, `Badge`, `StatusBadge`, `EmptyState`, `Notice`, `KeyValue`, `Avatar`, `Meter`, `Section`, `ButtonLink`, `Button`.
- Forms: `ActionForm`, `SubmitButton`, `FieldError`, `Field`, `Input`, `Textarea`, `Select`, `Checkbox`, `FormGrid`, `TagInput`, `ListInput`, `ImageUpload`, `MarkdownEditor`, `Modal`.
- Filters: `LinkTabs`, `SearchInput`, `FilterSelect`, `DateRangeFilter`, `AutoRefresh`, `Pagination` + `pageFromParams`.
- Boards: `KanbanBoard` (drag-and-drop + "move to" select).
- KPIs: `StatCard` (value, previous-period delta), `Delta`.
- Icons: `<StudioIcon name="Inbox" />` (names listed in `src/components/studio/icons.tsx`).
- Feedback: `toast.success()/toast.error()` (client only).

Style: light work area, white cards, zinc neutrals, crimson `#e40a2d` for primary actions and the active nav state only. Text sizes: page title 2xl, card titles sm/semibold, body 13–14px. Use `tabular-nums` for numbers.

## Charts

- `TrendChart` for time series and categorical columns (line / area / bar). Pass preformatted `label`s and a serializable `format` (`number`, `percent`, `duration`, `currency`, `ms`).
- `BarList` for rankings (top pages, sources, countries); `ShareBar` for part-to-whole (device mix, new vs returning).
- Colours: categorical slots from `charts/palette.ts` in fixed order, or `ENTITY_COLORS` for known entities (channels, devices) so colours never change with filters. Status colours (`STATUS`) only for state, always with icon + label. Never use brand crimson as a data colour.
- One axis per chart, a legend for two or more series, a table view is built in.

## Reports

Analytics data comes from the `studio_*` RPCs in `20261211100100_studio_analytics.sql`
(`studio_analytics_summary`, `_timeseries`, `_breakdown`, `_pages`, `_events`,
`_event_detail`, `_live`, `_sessions`, `_journey`, `studio_tools_performance`,
`studio_analytics_recent`, `studio_web_vitals`). Call them with
`session.supabase.rpc(name, args)`; every RPC re-checks admin rights.
Date ranges come from `resolveDateRange(searchParams)` and `DateRangeFilter`.
