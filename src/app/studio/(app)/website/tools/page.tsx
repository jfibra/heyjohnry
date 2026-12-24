import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import { TOOL_CATEGORIES, type DeveloperTool } from "@/lib/studio/types";
import { CODE_TOOL_SLUGS } from "@/lib/studio/queries/cms-site";
import { toolsList } from "@/data/tools";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, ButtonLink, Card, EmptyState, Notice, PageHeader, StatusBadge, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { ActionButton, FieldError, TagInput } from "@/components/studio/ui/forms";
import { FormModal } from "@/components/studio/cms/site/inputs";
import { ICON_OPTIONS } from "@/components/studio/cms/site/options";
import { ContentIcon } from "@/app/(site)/content-icons";
import { deleteTool, moveTool, saveTool, setToolStatus } from "./actions";

export const metadata: Metadata = { title: "Developer tools" };

function ToolFields({ tool }: { tool?: DeveloperTool }) {
  const p = tool ? `tool-${tool.id}` : "tool-new";
  return (
    <>
      <input type="hidden" name="id" value={tool?.id ?? ""} />
      <FormGrid>
        <Field label="Name" htmlFor={`${p}-name`} required>
          <Input id={`${p}-name`} name="name" defaultValue={tool?.name} maxLength={120} required />
          <FieldError name="name" />
        </Field>
        <Field label="Slug" htmlFor={`${p}-slug`} required hint="Matches the page folder src/app/(site)/tools/<slug>.">
          <Input id={`${p}-slug`} name="slug" defaultValue={tool?.slug} maxLength={120} required pattern="[a-z0-9]+(-[a-z0-9]+)*" />
          <FieldError name="slug" />
        </Field>
      </FormGrid>
      <Field label="Description" htmlFor={`${p}-description`}>
        <Textarea id={`${p}-description`} name="description" defaultValue={tool?.description} rows={3} maxLength={600} />
        <FieldError name="description" />
      </Field>
      <FormGrid>
        <Field label="Category" htmlFor={`${p}-category`} required>
          <Select id={`${p}-category`} name="category" defaultValue={tool?.category ?? "Developer"}>
            {TOOL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <FieldError name="category" />
        </Field>
        <Field label="Icon" htmlFor={`${p}-icon`} required>
          <Select id={`${p}-icon`} name="icon_name" defaultValue={tool?.icon_name ?? "Wrench"}>
            {ICON_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
          <FieldError name="icon_name" />
        </Field>
        <Field label="Badge" htmlFor={`${p}-badge`} hint="Optional pill, e.g. “Flagship”.">
          <Input id={`${p}-badge`} name="badge" defaultValue={tool?.badge ?? ""} maxLength={40} />
          <FieldError name="badge" />
        </Field>
        <Field label="External URL" htmlFor={`${p}-url`} hint="Only for tools hosted elsewhere. Empty = /tools/<slug>.">
          <Input id={`${p}-url`} name="url" defaultValue={tool?.url ?? ""} placeholder="https://…" />
          <FieldError name="url" />
        </Field>
      </FormGrid>
      <Field label="Tags" htmlFor={`${p}-tags`} hint="Searchable keywords shown on the card.">
        <TagInput id={`${p}-tags`} name="tags" defaultValue={tool?.tags ?? []} max={12} />
        <FieldError name="tags" />
      </Field>
      <FormGrid>
        <Field label="Status" htmlFor={`${p}-status`}>
          <Select id={`${p}-status`} name="status" defaultValue={tool?.status ?? "draft"}>
            <option value="published">Published</option>
            <option value="draft">Draft (hidden)</option>
          </Select>
        </Field>
        <Field label="Display order" htmlFor={`${p}-order`} hint="Lower numbers come first. Empty = end of list.">
          <Input id={`${p}-order`} name="display_order" type="number" min={0} defaultValue={tool?.display_order ?? ""} />
          <FieldError name="display_order" />
        </Field>
      </FormGrid>
      <FormGrid>
        <Field label="Email gate" htmlFor={`${p}-email-gate`} hint="Security tools (password/JWT) always stay off.">
          <Select id={`${p}-email-gate`} name="email_gate" defaultValue={tool?.email_gate ?? "off"}>
            <option value="off">Off (free, no gate)</option>
            <option value="optional">Optional (email copy below result)</option>
            <option value="required">Required (email to unlock/download)</option>
          </Select>
          <FieldError name="email_gate" />
        </Field>
        <Field label="Gate button text" htmlFor={`${p}-gate-btn`} hint="Optional override, e.g. “Email my report”.">
          <Input id={`${p}-gate-btn`} name="gate_button_text" defaultValue={tool?.gate_button_text ?? ""} maxLength={60} placeholder="Unlock full result" />
          <FieldError name="gate_button_text" />
        </Field>
      </FormGrid>
      <Field label="Gate heading" htmlFor={`${p}-gate-heading`} hint="Optional override for the unlock card heading.">
        <Input id={`${p}-gate-heading`} name="gate_heading" defaultValue={tool?.gate_heading ?? ""} maxLength={160} placeholder="Get your full result – we'll email you a copy" />
        <FieldError name="gate_heading" />
      </Field>
      <div className="flex flex-wrap gap-6">
        <Checkbox name="is_featured" label="Featured" description="Shown first in the homepage spotlight." defaultChecked={tool?.is_featured ?? false} />
        <Checkbox name="is_new" label="New" description="Marks the tool as recently added." defaultChecked={tool?.is_new ?? false} />
      </div>
    </>
  );
}

export default async function ToolsDirectoryPage() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("developer_tools").select("*").order("display_order").order("created_at");
  if (error) throw new Error(`Developer tools could not be loaded: ${error.message}`);
  const tools = (data ?? []) as DeveloperTool[];
  const dbSlugs = new Set(tools.map((t) => t.slug));
  const unlisted = toolsList.filter((t) => !dbSlugs.has(t.slug));
  const published = tools.filter((t) => t.status === "published").length;

  return (
    <>
      <PageHeader
        title="Developer tools"
        description={`${published} published of ${tools.length}. Order, badges and copy for the /tools directory and the homepage spotlight.`}
        breadcrumbs={[{ label: "Website" }, { label: "Developer tools" }]}
        actions={
          <>
            <ButtonLink href="/tools" target="_blank" rel="noopener noreferrer" size="sm">
              <StudioIcon name="ExternalLink" className="h-4 w-4" /> Preview
            </ButtonLink>
            <FormModal title="Add tool" action={saveTool} triggerLabel="Add tool" triggerIcon="Plus" triggerVariant="primary" submitLabel="Add tool">
              <ToolFields />
            </FormModal>
          </>
        }
      />

      <Notice tone="info" className="mb-4" title="Tool pages are code">
        Each tool&apos;s working page lives in <code>src/app/(site)/tools/&lt;slug&gt;</code>. This screen controls the directory listing only — a new
        tool needs its page deployed (or an external URL) before it&apos;s published.
      </Notice>

      {unlisted.length > 0 && (
        <Notice tone="warning" className="mb-4" title="Tool pages missing from the directory">
          These pages exist in code but have no directory entry: {unlisted.map((t) => t.slug).join(", ")}. Add them with the same slug to list them.
        </Notice>
      )}

      <Card>
        {tools.length === 0 ? (
          <EmptyState
            icon="Wrench"
            title="No tools in the directory yet"
            description="The public directory shows the built-in list until tools are added here (the content seed migration adds the existing ten)."
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH className="w-20">Order</TH>
                <TH>Tool</TH>
                <TH>Category</TH>
                <TH>Labels</TH>
                <TH>Status</TH>
                <TH align="right">Actions</TH>
              </tr>
            </THead>
            <TBody>
              {tools.map((tool, index) => {
                const orphan = !CODE_TOOL_SLUGS.has(tool.slug) && !tool.url;
                return (
                  <TR key={tool.id}>
                    <TD>
                      <div className="flex gap-0.5">
                        <ActionButton action={moveTool.bind(null, tool.id, "up")} disabled={index === 0} variant="ghost" size="icon" className="h-7 w-7" title={`Move ${tool.name} up`}>
                          <StudioIcon name="ArrowUp" className="h-3.5 w-3.5" />
                        </ActionButton>
                        <ActionButton
                          action={moveTool.bind(null, tool.id, "down")}
                          disabled={index === tools.length - 1}
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title={`Move ${tool.name} down`}
                        >
                          <StudioIcon name="ArrowDown" className="h-3.5 w-3.5" />
                        </ActionButton>
                      </div>
                    </TD>
                    <TD>
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-600">
                          <ContentIcon name={tool.icon_name} className="h-4 w-4" aria-hidden />
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium text-zinc-900">{tool.name}</p>
                          <p className="truncate text-xs text-zinc-500">{tool.url || `/tools/${tool.slug}`}</p>
                        </div>
                      </div>
                    </TD>
                    <TD>{tool.category}</TD>
                    <TD>
                      <div className="flex flex-wrap gap-1">
                        {tool.is_featured && <Badge tone="crimson">Featured</Badge>}
                        {tool.is_new && <Badge tone="blue">New</Badge>}
                        {tool.badge && <Badge>{tool.badge}</Badge>}
                        {tool.email_gate && tool.email_gate !== "off" && (
                          <Badge tone={tool.email_gate === "required" ? "amber" : "neutral"}>
                            Gate: {tool.email_gate}
                          </Badge>
                        )}
                        {orphan && (
                          <Badge tone="amber">
                            <StudioIcon name="AlertTriangle" className="h-3 w-3" /> No page
                          </Badge>
                        )}
                      </div>
                      {orphan && <p className="mt-1 max-w-[220px] text-[11px] text-amber-700">No page folder for this slug and no external URL — the link would 404.</p>}
                    </TD>
                    <TD>
                      <StatusBadge status={tool.status} />
                    </TD>
                    <TD align="right">
                      <div className="flex flex-wrap justify-end gap-1">
                        <ActionButton action={setToolStatus.bind(null, tool.id, tool.status === "published" ? "draft" : "published")} size="sm">
                          {tool.status === "published" ? "Unpublish" : "Publish"}
                        </ActionButton>
                        <FormModal title={`Edit ${tool.name}`} action={saveTool} triggerIcon="Pencil" triggerTitle={`Edit ${tool.name}`} triggerVariant="ghost" triggerSize="icon" triggerClassName="h-8 w-8">
                          <ToolFields tool={tool} />
                        </FormModal>
                        <ActionButton
                          action={deleteTool.bind(null, tool.id)}
                          confirm={`Remove “${tool.name}” from the directory? The tool page itself is not deleted.`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-zinc-400 hover:text-red-600"
                          title={`Delete ${tool.name}`}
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
