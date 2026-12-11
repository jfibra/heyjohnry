import type { SupabaseClient } from "@supabase/supabase-js";
import { formatDateTime, formatNumber, timeAgo } from "@/lib/studio/format";
import type { Redirect } from "@/lib/studio/types";
import { normalizeSitePath, sitePathOf } from "@/lib/studio/queries/cms-site";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, Card, CardHeader, EmptyState, Notice, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { ActionButton, FieldError } from "@/components/studio/ui/forms";
import { FormModal } from "@/components/studio/cms/site/inputs";
import { REDIRECT_CODES } from "@/components/studio/cms/site/options";
import { deleteRedirect, saveRedirect, setRedirectActive } from "./actions";

function RedirectFields({ item }: { item?: Redirect }) {
  const p = item ? `r-${item.id}` : "r-new";
  return (
    <>
      <input type="hidden" name="id" value={item?.id ?? ""} />
      <Field label="From (old path)" htmlFor={`${p}-source`} required hint="A path on this site, e.g. /old-page. Not /studio, /api or /_next.">
        <Input id={`${p}-source`} name="source_path" defaultValue={item?.source_path} placeholder="/old-page" required />
        <FieldError name="source_path" />
      </Field>
      <Field label="To" htmlFor={`${p}-destination`} required hint="A site path (/new-page) or a full https:// URL.">
        <Input id={`${p}-destination`} name="destination" defaultValue={item?.destination} placeholder="/new-page" required />
        <FieldError name="destination" />
      </Field>
      <FormGrid>
        <Field label="Type" htmlFor={`${p}-code`}>
          <Select id={`${p}-code`} name="status_code" defaultValue={String(item?.status_code ?? 308)}>
            {REDIRECT_CODES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
          <FieldError name="status_code" />
        </Field>
        <div className="flex items-end pb-1.5">
          <Checkbox name="is_active" label="Active" defaultChecked={item?.is_active ?? true} />
        </div>
      </FormGrid>
      <Field label="Notes" htmlFor={`${p}-notes`}>
        <Textarea id={`${p}-notes`} name="notes" rows={2} defaultValue={item?.notes ?? ""} maxLength={500} />
        <FieldError name="notes" />
      </Field>
    </>
  );
}

export async function RedirectsView({ supabase }: { supabase: SupabaseClient }) {
  const { data, error } = await supabase.from("redirects").select("*").order("source_path");
  if (error) throw new Error(`Redirects could not be loaded: ${error.message}`);
  const redirects = (data ?? []) as Redirect[];
  const activeSources = new Set(redirects.filter((r) => r.is_active).map((r) => normalizeSitePath(r.source_path).toLowerCase()));

  return (
    <>
      <Notice tone="info" className="mb-4">
        Redirects are applied before a page loads. Each server keeps the active rules for up to 60 seconds, so changes can take a minute to reach
        visitors.
      </Notice>
      <Card>
        <CardHeader
          title="Redirects"
          description={`${redirects.filter((r) => r.is_active).length} active of ${redirects.length}`}
          actions={
            <FormModal title="Add redirect" action={saveRedirect} triggerLabel="Add redirect" triggerIcon="Plus" triggerVariant="primary" submitLabel="Add redirect" size="md">
              <RedirectFields />
            </FormModal>
          }
        />
        {redirects.length === 0 ? (
          <EmptyState icon="Route" title="No redirects yet" description="Add one when a page moves so old links and search results keep working." />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>From</TH>
                <TH>To</TH>
                <TH>Type</TH>
                <TH align="right">Hits</TH>
                <TH>Last hit</TH>
                <TH align="right">
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {redirects.map((r) => {
                const target = sitePathOf(r.destination);
                const chained = r.is_active && target !== null && activeSources.has(target.toLowerCase());
                return (
                  <TR key={r.id} className={r.is_active ? undefined : "opacity-60"}>
                    <TD className="max-w-[220px]">
                      <p className="truncate font-mono text-[12px] text-zinc-900">{r.source_path}</p>
                      {!r.is_active && <Badge>Inactive</Badge>}
                    </TD>
                    <TD className="max-w-[280px]">
                      <p className="truncate font-mono text-[12px]" title={r.destination}>
                        {r.destination}
                      </p>
                      {chained && (
                        <Badge tone="amber">
                          <StudioIcon name="AlertTriangle" className="h-3 w-3" /> Chain
                        </Badge>
                      )}
                      {r.notes && <p className="truncate text-[11px] text-zinc-400">{r.notes}</p>}
                    </TD>
                    <TD>
                      <Badge tone={r.status_code === 301 || r.status_code === 308 ? "blue" : "neutral"}>{r.status_code}</Badge>
                    </TD>
                    <TD align="right">{formatNumber(r.hit_count)}</TD>
                    <TD>
                      {r.last_hit_at ? (
                        <time dateTime={r.last_hit_at} title={formatDateTime(r.last_hit_at)} className="text-xs text-zinc-600">
                          {timeAgo(r.last_hit_at)}
                        </time>
                      ) : (
                        <span className="text-xs text-zinc-400">Never</span>
                      )}
                    </TD>
                    <TD align="right">
                      <div className="flex justify-end gap-1">
                        <ActionButton action={setRedirectActive.bind(null, r.id, !r.is_active)} size="sm" variant="ghost">
                          {r.is_active ? "Disable" : "Enable"}
                        </ActionButton>
                        <FormModal title="Edit redirect" action={saveRedirect} triggerIcon="Pencil" triggerTitle={`Edit redirect ${r.source_path}`} triggerVariant="ghost" triggerSize="icon" triggerClassName="h-8 w-8" size="md">
                          <RedirectFields item={r} />
                        </FormModal>
                        <ActionButton
                          action={deleteRedirect.bind(null, r.id)}
                          confirm={`Delete the redirect from ${r.source_path}?`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-zinc-400 hover:text-red-600"
                          title={`Delete redirect ${r.source_path}`}
                        >
                          <StudioIcon name="Trash2" className="h-4 w-4" />
                        </ActionButton>
                      </div>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
