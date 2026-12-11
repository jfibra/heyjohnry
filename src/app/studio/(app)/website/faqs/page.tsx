import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import { param, type StudioPageProps } from "@/lib/studio/page";
import { humanize } from "@/lib/studio/format";
import type { Faq } from "@/lib/studio/types";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, Card, CardHeader, EmptyState, PageHeader, StatusBadge } from "@/components/studio/ui/primitives";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { ActionButton, FieldError } from "@/components/studio/ui/forms";
import { LinkTabs } from "@/components/studio/ui/filters";
import { FormModal } from "@/components/studio/cms/site/inputs";
import { FAQ_PLACEMENTS } from "@/components/studio/cms/site/options";
import { deleteFaq, moveFaq, saveFaq, setFaqStatus } from "./actions";

export const metadata: Metadata = { title: "FAQs" };

const KNOWN = new Map<string, string>(FAQ_PLACEMENTS.map((p) => [p.value, p.label]));
const placementLabel = (value: string) => KNOWN.get(value) ?? humanize(value);

function FaqFields({ faq, placements, defaultPlacement }: { faq?: Faq; placements: string[]; defaultPlacement: string }) {
  const p = faq ? `faq-${faq.id}` : "faq-new";
  return (
    <>
      <input type="hidden" name="id" value={faq?.id ?? ""} />
      <Field label="Question" htmlFor={`${p}-q`} required>
        <Input id={`${p}-q`} name="question" defaultValue={faq?.question} maxLength={500} required />
        <FieldError name="question" />
      </Field>
      <Field label="Answer" htmlFor={`${p}-a`} required hint="Plain text.">
        <Textarea id={`${p}-a`} name="answer" defaultValue={faq?.answer} rows={5} maxLength={5000} required />
        <FieldError name="answer" />
      </Field>
      <FormGrid className="sm:grid-cols-3">
        <Field label="Placement" htmlFor={`${p}-placement`}>
          <Select id={`${p}-placement`} name="placement" defaultValue={faq?.placement ?? defaultPlacement}>
            {placements.map((value) => (
              <option key={value} value={value}>
                {placementLabel(value)}
              </option>
            ))}
          </Select>
          <FieldError name="placement" />
        </Field>
        <Field label="Status" htmlFor={`${p}-status`}>
          <Select id={`${p}-status`} name="status" defaultValue={faq?.status ?? "published"}>
            <option value="published">Published</option>
            <option value="draft">Draft (hidden)</option>
          </Select>
        </Field>
        <Field label="Display order" htmlFor={`${p}-order`} hint="Empty = end.">
          <Input id={`${p}-order`} name="display_order" type="number" min={0} defaultValue={faq?.display_order ?? ""} />
          <FieldError name="display_order" />
        </Field>
      </FormGrid>
    </>
  );
}

export default async function FaqsPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const { data, error } = await supabase.from("faqs").select("*").order("placement").order("display_order").order("created_at");
  if (error) throw new Error(`FAQs could not be loaded: ${error.message}`);
  const faqs = (data ?? []) as Faq[];

  const placements = [...new Set([...FAQ_PLACEMENTS.map((p) => p.value as string), ...faqs.map((f) => f.placement)])];
  const requested = param(sp, "view");
  const view = requested && placements.includes(requested) ? requested : null;
  const groups = placements
    .map((placement) => ({ placement, items: faqs.filter((f) => f.placement === placement) }))
    .filter((g) => (view ? g.placement === view : g.items.length > 0));

  return (
    <>
      <PageHeader
        title="FAQs"
        description="Questions and answers by placement. The homepage FAQ section uses the “Homepage” placement."
        breadcrumbs={[{ label: "Website" }, { label: "FAQs" }]}
        actions={
          <FormModal title="Add FAQ" action={saveFaq} triggerLabel="Add FAQ" triggerIcon="Plus" triggerVariant="primary" submitLabel="Add FAQ">
            <FaqFields placements={placements} defaultPlacement={view ?? "homepage"} />
          </FormModal>
        }
      >
        <LinkTabs
          tabs={[
            { label: "All", href: "/studio/website/faqs", count: faqs.length },
            ...placements
              .filter((pl) => faqs.some((f) => f.placement === pl) || KNOWN.has(pl))
              .map((pl) => ({ label: placementLabel(pl), href: `/studio/website/faqs?view=${encodeURIComponent(pl)}`, count: faqs.filter((f) => f.placement === pl).length })),
          ]}
        />
      </PageHeader>

      {faqs.length === 0 ? (
        <Card>
          <EmptyState icon="HelpCircle" title="No FAQs yet" description="The homepage shows the built-in questions until FAQs are added here." />
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.map(({ placement, items }) => (
            <Card key={placement}>
              <CardHeader
                title={placementLabel(placement)}
                description={`${items.filter((i) => i.status === "published").length} published of ${items.length}`}
              />
              {items.length === 0 ? (
                <EmptyState icon="HelpCircle" title="No FAQs here yet" className="py-8" />
              ) : (
                <ul className="divide-y divide-zinc-100">
                  {items.map((faq, index) => (
                    <li key={faq.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start">
                      <div className="flex gap-0.5">
                        <ActionButton action={moveFaq.bind(null, faq.id, "up")} disabled={index === 0} variant="ghost" size="icon" className="h-7 w-7" title="Move question up">
                          <StudioIcon name="ArrowUp" className="h-3.5 w-3.5" />
                        </ActionButton>
                        <ActionButton
                          action={moveFaq.bind(null, faq.id, "down")}
                          disabled={index === items.length - 1}
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title="Move question down"
                        >
                          <StudioIcon name="ArrowDown" className="h-3.5 w-3.5" />
                        </ActionButton>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-zinc-900">{faq.question}</p>
                          {faq.status !== "published" && <StatusBadge status={faq.status} />}
                          {!KNOWN.has(faq.placement) && <Badge>{faq.placement}</Badge>}
                        </div>
                        <p className="mt-1 line-clamp-2 whitespace-pre-line text-[13px] text-zinc-600">{faq.answer}</p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <ActionButton action={setFaqStatus.bind(null, faq.id, faq.status === "published" ? "draft" : "published")} size="sm">
                          {faq.status === "published" ? "Unpublish" : "Publish"}
                        </ActionButton>
                        <FormModal title="Edit FAQ" action={saveFaq} triggerIcon="Pencil" triggerTitle="Edit question" triggerVariant="ghost" triggerSize="icon" triggerClassName="h-8 w-8">
                          <FaqFields faq={faq} placements={placements} defaultPlacement={faq.placement} />
                        </FormModal>
                        <ActionButton
                          action={deleteFaq.bind(null, faq.id)}
                          confirm="Delete this question?"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-zinc-400 hover:text-red-600"
                          title="Delete question"
                        >
                          <StudioIcon name="Trash2" className="h-4 w-4" />
                        </ActionButton>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
