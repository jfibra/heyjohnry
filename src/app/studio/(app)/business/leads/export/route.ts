import type { NextRequest } from "next/server";
import { getAdminSession } from "@/lib/studio/auth";
import { logActivity } from "@/lib/studio/activity";
import { localDateString } from "@/lib/studio/date-range";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { reportError } from "@/lib/monitoring/errors";
import { fetchLeadsForExport, parseLeadFilters } from "@/lib/studio/queries/leads";
import type { SearchParams } from "@/lib/studio/page";
import { toCsv } from "./csv";

const COLUMNS = [
  "created_at",
  "name",
  "email",
  "phone",
  "company",
  "project_type",
  "budget_range",
  "budget_amount",
  "currency",
  "timeline",
  "status",
  "priority",
  "source",
  "follow_up_at",
  "landing_page",
  "referrer",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "message",
] as const;

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

function deny(status: 401 | 403, message: string) {
  return new Response(message, { status, headers: { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8" } });
}

/** Route handlers skip the Studio layout, so authorization happens here. */
export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    let signedIn = false;
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.auth.getClaims();
      signedIn = typeof data?.claims?.sub === "string";
    }
    return signedIn ? deny(403, "Only Studio administrators can export leads.") : deny(401, "Sign in to HeyJohnry Studio to export leads.");
  }

  const sp: SearchParams = {};
  request.nextUrl.searchParams.forEach((value, key) => {
    if (!(key in sp)) sp[key] = value;
  });
  const filters = parseLeadFilters(sp);

  try {
    const leads = await fetchLeadsForExport(session.supabase, filters);
    const csv = toCsv(
      COLUMNS,
      leads.map((l) => [
        l.created_at,
        l.full_name,
        l.email,
        l.phone,
        l.company,
        l.project_type,
        l.budget_range,
        l.budget_amount,
        l.currency,
        l.timeline,
        l.status,
        l.is_priority,
        l.source,
        l.follow_up_at,
        l.landing_page,
        l.referrer,
        l.utm_source,
        l.utm_medium,
        l.utm_campaign,
        l.description,
      ])
    );

    const applied = Object.fromEntries(
      Object.entries({
        status: filters.status ?? "open",
        source: filters.source,
        priority: filters.priority || null,
        q: filters.q || null,
        range: filters.range ? `${filters.range.fromDate}..${filters.range.toDate}` : null,
        sort: filters.sort,
      }).filter(([, v]) => v !== null && v !== undefined)
    );
    await logActivity(session, {
      action: "lead.exported",
      entityType: "lead",
      summary: `Exported ${leads.length.toLocaleString()} lead${leads.length === 1 ? "" : "s"} to CSV`,
      metadata: { count: leads.length, filters: applied },
    });

    const filename = `leads-${localDateString(new Date())}.csv`;
    // A UTF-8 byte-order mark lets Excel detect the encoding (names, currencies).
    return new Response(`﻿${csv}`, {
      status: 200,
      headers: {
        ...NO_STORE,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    await reportError(err, { route: "/studio/business/leads/export", method: "GET", source: "server" });
    return new Response("The export failed. The error has been logged.", { status: 500, headers: { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8" } });
  }
}
