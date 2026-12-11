import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { param, type SearchParams } from "@/lib/studio/page";
import { formatDateTime } from "@/lib/studio/format";
import { effectiveSeo, loadSitePaths, normalizeSitePath, type SitePathKind, type SitePathRow } from "@/lib/studio/queries/cms-site";
import { siteConfig } from "@/data/siteConfig";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, ButtonLink, Card, CardBody, CardHeader, EmptyState, Notice, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { ActionButton, ActionForm, FieldError, SubmitButton } from "@/components/studio/ui/forms";
import { FilterSelect, SearchInput } from "@/components/studio/ui/filters";
import { ImageUpload } from "@/components/studio/ui/media";
import { CountedInput } from "@/components/studio/cms/site/inputs";
import { CHANGE_FREQUENCIES, SEO_LIMITS, SITEMAP_PRIORITIES } from "@/components/studio/cms/site/options";
import { deleteSeoPage, saveSeoPage } from "./actions";

const KIND_LABEL: Record<SitePathKind, string> = { page: "Page", project: "Project", post: "Post", tool: "Tool", custom: "Custom" };
const RESERVED = /^\/(studio|api|_next)(\/|$)/i;

function SeoEditor({ row }: { row: SitePathRow }) {
  const o = row.override;
  return (
    <Card className="mb-6">
      <CardHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            SEO for <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-[13px]">{row.path}</code>
            {o ? <Badge tone="violet">Override</Badge> : <Badge>Default</Badge>}
          </span>
        }
        description={`${row.label}${o ? ` · override last saved ${formatDateTime(o.updated_at)}` : ""}`}
        actions={
          <>
            {row.status !== "draft" && (
              <ButtonLink href={row.path} target="_blank" rel="noopener noreferrer" size="sm" variant="ghost">
                <StudioIcon name="ExternalLink" className="h-4 w-4" /> View page
              </ButtonLink>
            )}
            <ButtonLink href="/studio/website/seo" size="sm" variant="ghost">
              Close
            </ButtonLink>
          </>
        }
      />
      <CardBody>
        <div className="mb-5 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600">
          <p className="mb-1 font-medium text-zinc-800">Without an override this page uses</p>
          <p>
            <span className="text-zinc-500">Title:</span> {row.baseTitle}
          </p>
          <p>
            <span className="text-zinc-500">Description:</span> {row.baseDescription || "—"}
          </p>
          <p className="mt-1 text-zinc-500">Empty fields below keep these defaults (or the values MyDailyKit serves for the page).</p>
        </div>

        <ActionForm action={saveSeoPage} className="space-y-4">
          <input type="hidden" name="path" value={row.path} />
          <Field label="Title" htmlFor="seo-title" hint={`Up to ${SEO_LIMITS.titleMax} characters shows in full on Google.`}>
            <CountedInput id="seo-title" name="title" defaultValue={o?.title} max={SEO_LIMITS.titleMax} placeholder={row.baseTitle} />
            <FieldError name="title" />
          </Field>
          <Field label="Meta description" htmlFor="seo-description">
            <CountedInput
              id="seo-description"
              name="description"
              multiline
              defaultValue={o?.description}
              min={SEO_LIMITS.descriptionMin}
              max={SEO_LIMITS.descriptionMax}
              placeholder={row.baseDescription}
            />
            <FieldError name="description" />
          </Field>
          <FormGrid>
            <Field label="Social title" htmlFor="seo-og-title" hint="Open Graph / Twitter. Empty = page title.">
              <CountedInput id="seo-og-title" name="og_title" defaultValue={o?.og_title} max={90} />
              <FieldError name="og_title" />
            </Field>
            <Field label="Social description" htmlFor="seo-og-description" hint="Empty = meta description.">
              <CountedInput id="seo-og-description" name="og_description" multiline defaultValue={o?.og_description} max={200} />
              <FieldError name="og_description" />
            </Field>
          </FormGrid>
          <div className="space-y-1.5">
            <span className="block text-[13px] font-medium text-zinc-800">Share image (1200 × 630)</span>
            <ImageUpload name="og_image_url" defaultValue={o?.og_image_url} folder="seo" label="Share image" aspect="wide" />
            <FieldError name="og_image_url" />
          </div>
          <Field label="Canonical URL" htmlFor="seo-canonical" hint={`Empty = ${siteConfig.url}${row.path === "/" ? "/" : row.path}`}>
            <Input id="seo-canonical" name="canonical_url" defaultValue={o?.canonical_url ?? ""} placeholder="https://heyjohnry.com/…" />
            <FieldError name="canonical_url" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Checkbox name="robots_index" label="Allow indexing" description="Off = noindex." defaultChecked={o?.robots_index ?? true} />
            <Checkbox name="robots_follow" label="Follow links" description="Off = nofollow." defaultChecked={o?.robots_follow ?? true} />
            <Checkbox name="include_in_sitemap" label="Include in sitemap" description="Noindex pages are always left out." defaultChecked={o?.include_in_sitemap ?? true} />
          </div>
          <FormGrid>
            <Field label="Sitemap priority" htmlFor="seo-priority">
              <Select id="seo-priority" name="sitemap_priority" defaultValue={o?.sitemap_priority === null || o?.sitemap_priority === undefined ? "" : Number(o.sitemap_priority).toFixed(1)}>
                <option value="">Default</option>
                {SITEMAP_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
              <FieldError name="sitemap_priority" />
            </Field>
            <Field label="Change frequency" htmlFor="seo-changefreq">
              <Select id="seo-changefreq" name="change_frequency" defaultValue={o?.change_frequency ?? ""}>
                <option value="">Default</option>
                {CHANGE_FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </Select>
              <FieldError name="change_frequency" />
            </Field>
          </FormGrid>
          <Field label="Internal notes" htmlFor="seo-notes">
            <Textarea id="seo-notes" name="notes" rows={2} defaultValue={o?.notes ?? ""} maxLength={1000} />
            <FieldError name="notes" />
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-4">
            {o ? (
              <ActionButton action={deleteSeoPage.bind(null, o.id)} confirm={`Remove the SEO override for ${row.path}?`} variant="ghost" className="text-red-600 hover:bg-red-50">
                <StudioIcon name="Trash2" className="h-4 w-4" /> Remove override
              </ActionButton>
            ) : (
              <span />
            )}
            <SubmitButton pendingLabel="Saving…">Save SEO</SubmitButton>
          </div>
        </ActionForm>
      </CardBody>
    </Card>
  );
}

export async function PagesView({ supabase, sp }: { supabase: SupabaseClient; sp: SearchParams }) {
  const { rows } = await loadSitePaths(supabase);
  const requested = param(sp, "path");
  const kind = param(sp, "kind");
  const q = (param(sp, "q") ?? "").trim().toLowerCase();

  let editing: SitePathRow | null = null;
  let invalidPath = false;
  if (requested) {
    const path = normalizeSitePath(requested);
    if (!requested.startsWith("/") || /[?#\s]/.test(requested) || RESERVED.test(path)) invalidPath = true;
    else
      editing = rows.find((r) => r.path === path) ?? {
        path,
        label: "Custom path",
        kind: "custom",
        status: null,
        editHref: null,
        override: null,
        baseTitle: rows.find((r) => r.path === "/")?.baseTitle ?? "",
        baseDescription: "",
        baseImage: null,
      };
  }

  const filtered = rows.filter(
    (r) => (!kind || r.kind === kind) && (!q || r.path.toLowerCase().includes(q) || r.label.toLowerCase().includes(q))
  );
  const overrides = rows.filter((r) => r.override).length;

  return (
    <>
      {invalidPath && (
        <Notice tone="warning" className="mb-4">
          That path can&apos;t have SEO settings. Use a public path starting with “/” (not /studio, /api or /_next), without query strings.
        </Notice>
      )}
      {editing && <SeoEditor key={`${editing.path}:${editing.override?.updated_at ?? "none"}`} row={editing} />}

      <Card>
        <CardHeader
          title="Site paths"
          description={`${rows.length} paths · ${overrides} with overrides. Overrides are layered on top of MyDailyKit / built-in metadata.`}
          actions={
            <form action="/studio/website/seo" method="get" className="flex items-center gap-2">
              <label htmlFor="custom-path" className="sr-only">
                Custom path
              </label>
              <Input id="custom-path" name="path" placeholder="/custom-path" className="h-8 w-40 text-xs" required pattern="/.*" />
              <button type="submit" className="inline-flex h-8 items-center rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 shadow-sm hover:bg-zinc-50">
                Add path
              </button>
            </form>
          }
        />
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 px-5 py-3">
          <SearchInput placeholder="Search paths…" />
          <FilterSelect
            param="kind"
            label="Type"
            allLabel="All types"
            options={(Object.keys(KIND_LABEL) as SitePathKind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))}
          />
        </div>
        {filtered.length === 0 ? (
          <EmptyState icon="Search" title="No matching paths" />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Page</TH>
                <TH>Type</TH>
                <TH>Title in use</TH>
                <TH align="right">Description</TH>
                <TH>Flags</TH>
                <TH align="right">
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {filtered.map((row) => {
                const seo = effectiveSeo(row);
                const descLen = seo.description.trim().length;
                const descBad = descLen > 0 && (descLen < SEO_LIMITS.descriptionMin || descLen > SEO_LIMITS.descriptionMax);
                return (
                  <TR key={row.path} className={editing?.path === row.path ? "bg-rose-50/40" : undefined}>
                    <TD className="max-w-[260px]">
                      <p className="truncate font-medium text-zinc-900">{row.label}</p>
                      <p className="truncate font-mono text-[11px] text-zinc-500">{row.path}</p>
                    </TD>
                    <TD>{KIND_LABEL[row.kind]}</TD>
                    <TD className="max-w-[320px]">
                      <p className="truncate text-[13px]" title={seo.title}>
                        {seo.title}
                      </p>
                      <p className={`text-[11px] tabular-nums ${seo.title.length > SEO_LIMITS.titleMax ? "text-amber-700" : "text-zinc-400"}`}>
                        {seo.title.length} chars{seo.title.length > SEO_LIMITS.titleMax ? " · too long" : ""}
                      </p>
                    </TD>
                    <TD align="right">
                      <span className={descLen === 0 ? "text-red-600" : descBad ? "text-amber-700" : "text-zinc-600"}>{descLen === 0 ? "Missing" : `${descLen} chars`}</span>
                    </TD>
                    <TD>
                      <div className="flex flex-wrap gap-1">
                        {row.override && <Badge tone="violet">Override</Badge>}
                        {row.status === "draft" && <Badge tone="amber">Draft</Badge>}
                        {!seo.index && <Badge tone="red">noindex</Badge>}
                        {seo.index && !seo.inSitemap && <Badge>Not in sitemap</Badge>}
                      </div>
                    </TD>
                    <TD align="right">
                      <Link
                        href={`/studio/website/seo?path=${encodeURIComponent(row.path)}`}
                        className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                        aria-label={`Edit SEO for ${row.path}`}
                      >
                        <StudioIcon name="Pencil" className="h-3.5 w-3.5" /> Edit
                      </Link>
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
