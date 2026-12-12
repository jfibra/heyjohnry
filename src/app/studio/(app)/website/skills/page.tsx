import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import { oneOf, type StudioPageProps } from "@/lib/studio/page";
import { SKILL_LEVELS, type Experience, type Skill, type SkillCategory } from "@/lib/studio/types";
import { formatNumber } from "@/lib/studio/format";
import type { ActionResult } from "@/lib/studio/form-state";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, ButtonLink, Card, CardHeader, EmptyState, Meter, PageHeader, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { ActionButton, FieldError, ListInput, TagInput } from "@/components/studio/ui/forms";
import { LinkTabs } from "@/components/studio/ui/filters";
import { FormModal } from "@/components/studio/cms/site/inputs";
import { EMPLOYMENT_TYPES, ICON_OPTIONS, SKILL_PLACEMENTS } from "@/components/studio/cms/site/options";
import {
  deleteExperience,
  deleteSkill,
  deleteSkillCategory,
  moveExperience,
  moveSkill,
  moveSkillCategory,
  saveExperience,
  saveSkill,
  saveSkillCategory,
  setExperienceVisible,
  setSkillCategoryVisible,
  setSkillVisible,
} from "./actions";

export const metadata: Metadata = { title: "Skills & experience" };

const PLACEMENT_LABEL: Record<SkillCategory["placement"], string> = { about: "About page", homepage: "Homepage bars", both: "About + homepage" };

function OrderButtons({ label, up, down, first, last }: { label: string; up: () => Promise<ActionResult>; down: () => Promise<ActionResult>; first: boolean; last: boolean }) {
  return (
    <div className="flex gap-0.5">
      <ActionButton action={up} disabled={first} variant="ghost" size="icon" className="h-7 w-7" title={`Move ${label} up`}>
        <StudioIcon name="ArrowUp" className="h-3.5 w-3.5" />
      </ActionButton>
      <ActionButton action={down} disabled={last} variant="ghost" size="icon" className="h-7 w-7" title={`Move ${label} down`}>
        <StudioIcon name="ArrowDown" className="h-3.5 w-3.5" />
      </ActionButton>
    </div>
  );
}

function CategoryFields({ category }: { category?: SkillCategory }) {
  const p = category ? `cat-${category.id}` : "cat-new";
  return (
    <>
      <input type="hidden" name="id" value={category?.id ?? ""} />
      <Field label="Group name" htmlFor={`${p}-name`} required>
        <Input id={`${p}-name`} name="name" defaultValue={category?.name} maxLength={120} required />
        <FieldError name="name" />
      </Field>
      <Field label="Description" htmlFor={`${p}-description`}>
        <Input id={`${p}-description`} name="description" defaultValue={category?.description ?? ""} maxLength={300} />
        <FieldError name="description" />
      </Field>
      <FormGrid>
        <Field label="Placement" htmlFor={`${p}-placement`} hint="About = skill groups on /about; Homepage = the “Our skills” bars.">
          <Select id={`${p}-placement`} name="placement" defaultValue={category?.placement ?? "about"}>
            {SKILL_PLACEMENTS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Display order" htmlFor={`${p}-order`} hint="Empty = end of list.">
          <Input id={`${p}-order`} name="display_order" type="number" min={0} defaultValue={category?.display_order ?? ""} />
          <FieldError name="display_order" />
        </Field>
      </FormGrid>
      <Field label="Accent classes" htmlFor={`${p}-color`} hint="Optional Tailwind classes used by skill-group cards.">
        <Input id={`${p}-color`} name="color" defaultValue={category?.color ?? ""} maxLength={200} placeholder="from-cyan-500/20 to-blue-500/20 text-cyan-400" />
        <FieldError name="color" />
      </Field>
      <Checkbox name="is_visible" label="Visible on the website" defaultChecked={category?.is_visible ?? true} />
    </>
  );
}

function SkillFields({ skill, categories, categoryId }: { skill?: Skill; categories: SkillCategory[]; categoryId: string }) {
  const p = skill ? `skill-${skill.id}` : `skill-new-${categoryId}`;
  return (
    <>
      <input type="hidden" name="id" value={skill?.id ?? ""} />
      <FormGrid>
        <Field label="Skill" htmlFor={`${p}-name`} required>
          <Input id={`${p}-name`} name="name" defaultValue={skill?.name} maxLength={120} required />
          <FieldError name="name" />
        </Field>
        <Field label="Group" htmlFor={`${p}-category`}>
          <Select id={`${p}-category`} name="category_id" defaultValue={skill?.category_id ?? categoryId}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Level" htmlFor={`${p}-level`}>
          <Select id={`${p}-level`} name="level" defaultValue={skill?.level ?? "Proficient"}>
            {SKILL_LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Proficiency %" htmlFor={`${p}-proficiency`} hint="Bar length (0–100). Empty = based on level.">
          <Input id={`${p}-proficiency`} name="proficiency" type="number" min={0} max={100} defaultValue={skill?.proficiency ?? ""} />
          <FieldError name="proficiency" />
        </Field>
        <Field label="Years of experience" htmlFor={`${p}-years`}>
          <Input id={`${p}-years`} name="years_experience" type="number" min={0} max={99} step={0.5} defaultValue={skill?.years_experience ?? ""} />
          <FieldError name="years_experience" />
        </Field>
        <Field label="Icon" htmlFor={`${p}-icon`} hint="Optional icon name, e.g. Code2.">
          <Input id={`${p}-icon`} name="icon" list="skill-icon-names" defaultValue={skill?.icon ?? ""} maxLength={40} />
          <FieldError name="icon" />
        </Field>
        <Field label="Display order" htmlFor={`${p}-order`} hint="Within the group. Empty = end.">
          <Input id={`${p}-order`} name="display_order" type="number" min={0} defaultValue={skill?.display_order ?? ""} />
          <FieldError name="display_order" />
        </Field>
      </FormGrid>
      <datalist id="skill-icon-names">
        {ICON_OPTIONS.map((o) => (
          <option key={o.value} value={o.value} />
        ))}
      </datalist>
      <div className="flex flex-wrap gap-6">
        <Checkbox name="is_highlighted" label="Highlighted" defaultChecked={skill?.is_highlighted ?? false} />
        <Checkbox name="is_visible" label="Visible" defaultChecked={skill?.is_visible ?? true} />
      </div>
    </>
  );
}

function ExperienceFields({ item }: { item?: Experience }) {
  const p = item ? `exp-${item.id}` : "exp-new";
  return (
    <>
      <input type="hidden" name="id" value={item?.id ?? ""} />
      <FormGrid>
        <Field label="Role" htmlFor={`${p}-role`} required>
          <Input id={`${p}-role`} name="role" defaultValue={item?.role} maxLength={160} required />
          <FieldError name="role" />
        </Field>
        <Field label="Company / organization" htmlFor={`${p}-org`} required>
          <Input id={`${p}-org`} name="organization" defaultValue={item?.organization} maxLength={160} required />
          <FieldError name="organization" />
        </Field>
        <Field label="Period" htmlFor={`${p}-period`} required hint="As displayed, e.g. 2023 — Present.">
          <Input id={`${p}-period`} name="period" defaultValue={item?.period} maxLength={60} required />
          <FieldError name="period" />
        </Field>
        <Field label="Location" htmlFor={`${p}-location`}>
          <Input id={`${p}-location`} name="location" defaultValue={item?.location ?? ""} maxLength={120} placeholder="Remote" />
          <FieldError name="location" />
        </Field>
        <Field label="Type" htmlFor={`${p}-type`}>
          <Select id={`${p}-type`} name="employment_type" defaultValue={item?.employment_type ?? "Full-time"}>
            {EMPLOYMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Display order" htmlFor={`${p}-order`} hint="Empty = end of timeline.">
          <Input id={`${p}-order`} name="display_order" type="number" min={0} defaultValue={item?.display_order ?? ""} />
          <FieldError name="display_order" />
        </Field>
      </FormGrid>
      <Field label="Description" htmlFor={`${p}-description`}>
        <Textarea id={`${p}-description`} name="description" defaultValue={item?.description ?? ""} rows={3} maxLength={2000} />
        <FieldError name="description" />
      </Field>
      <div className="space-y-1.5">
        <span className="block text-[13px] font-medium text-zinc-800">Highlights</span>
        <ListInput name="achievements" defaultValue={item?.achievements ?? []} multiline addLabel="Add highlight" />
        <FieldError name="achievements" />
      </div>
      <Field label="Skills used" htmlFor={`${p}-skills`}>
        <TagInput id={`${p}-skills`} name="skills" defaultValue={item?.skills ?? []} max={20} />
        <FieldError name="skills" />
      </Field>
      <Checkbox name="is_visible" label="Visible on the website" defaultChecked={item?.is_visible ?? true} />
    </>
  );
}

export default async function SkillsPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const view = oneOf(sp, "view", ["skills", "experience"] as const, "skills")!;

  const [categoriesResult, experiencesResult] = await Promise.all([
    supabase.from("skill_categories").select("*, skills(*)").order("display_order").order("created_at"),
    supabase.from("experiences").select("*").order("display_order").order("created_at"),
  ]);
  if (categoriesResult.error) throw new Error(`Skills could not be loaded: ${categoriesResult.error.message}`);
  if (experiencesResult.error) throw new Error(`Experience could not be loaded: ${experiencesResult.error.message}`);
  const categories = (categoriesResult.data ?? []) as (SkillCategory & { skills: Skill[] })[];
  const experiences = (experiencesResult.data ?? []) as Experience[];
  const skillCount = categories.reduce((n, c) => n + (c.skills?.length ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Skills & experience"
        description="The career timeline shown on the About page and homepage. Skill groups are kept here for reference; the public site now shows the “Shipped in production” grid from src/data/productionStack.ts."
        breadcrumbs={[{ label: "Website" }, { label: "Skills & experience" }]}
        actions={
          <>
            <ButtonLink href="/about" target="_blank" rel="noopener noreferrer" size="sm">
              <StudioIcon name="ExternalLink" className="h-4 w-4" /> Preview
            </ButtonLink>
            {view === "skills" ? (
              <FormModal title="Add skill group" action={saveSkillCategory} triggerLabel="Add group" triggerIcon="Plus" triggerVariant="primary" submitLabel="Add group" size="md">
                <CategoryFields />
              </FormModal>
            ) : (
              <FormModal title="Add experience" action={saveExperience} triggerLabel="Add experience" triggerIcon="Plus" triggerVariant="primary" submitLabel="Add experience">
                <ExperienceFields />
              </FormModal>
            )}
          </>
        }
      >
        <LinkTabs
          tabs={[
            { label: "Skills", href: "/studio/website/skills", count: skillCount },
            { label: "Experience", href: "/studio/website/skills?view=experience", count: experiences.length },
          ]}
        />
      </PageHeader>

      {view === "skills" ? (
        categories.length === 0 ? (
          <Card>
            <EmptyState icon="Award" title="No skill groups yet" description="The website shows the built-in skills until groups are added here. Add a group, then add skills to it." />
          </Card>
        ) : (
          <div className="space-y-6">
            {categories.map((category, ci) => {
              const skills = (category.skills ?? []).slice().sort((a, b) => a.display_order - b.display_order || a.created_at.localeCompare(b.created_at));
              return (
                <Card key={category.id}>
                  <CardHeader
                    title={
                      <span className="flex flex-wrap items-center gap-2">
                        {category.name}
                        <Badge tone={category.placement === "homepage" ? "blue" : category.placement === "both" ? "violet" : "neutral"}>{PLACEMENT_LABEL[category.placement]}</Badge>
                        {!category.is_visible && <Badge tone="amber">Hidden</Badge>}
                      </span>
                    }
                    description={category.description ?? undefined}
                    actions={
                      <div className="flex flex-wrap items-center gap-1">
                        <OrderButtons
                          label={category.name}
                          up={moveSkillCategory.bind(null, category.id, "up")}
                          down={moveSkillCategory.bind(null, category.id, "down")}
                          first={ci === 0}
                          last={ci === categories.length - 1}
                        />
                        <ActionButton action={setSkillCategoryVisible.bind(null, category.id, !category.is_visible)} size="sm" variant="ghost">
                          {category.is_visible ? "Hide" : "Show"}
                        </ActionButton>
                        <FormModal title={`Add skill to ${category.name}`} action={saveSkill} triggerLabel="Add skill" triggerIcon="Plus" submitLabel="Add skill">
                          <SkillFields categories={categories} categoryId={category.id} />
                        </FormModal>
                        <FormModal title={`Edit ${category.name}`} action={saveSkillCategory} triggerIcon="Pencil" triggerTitle={`Edit ${category.name}`} triggerVariant="ghost" triggerSize="icon" triggerClassName="h-8 w-8" size="md">
                          <CategoryFields category={category} />
                        </FormModal>
                        <ActionButton
                          action={deleteSkillCategory.bind(null, category.id)}
                          confirm={`Delete the “${category.name}” group and its ${skills.length} skill(s)?`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-zinc-400 hover:text-red-600"
                          title={`Delete ${category.name}`}
                        >
                          <StudioIcon name="Trash2" className="h-4 w-4" />
                        </ActionButton>
                      </div>
                    }
                  />
                  {skills.length === 0 ? (
                    <EmptyState icon="Award" title="No skills in this group" description="Use “Add skill” to add the first one." className="py-8" />
                  ) : (
                    <Table>
                      <THead>
                        <tr>
                          <TH className="w-20">Order</TH>
                          <TH>Skill</TH>
                          <TH>Level</TH>
                          <TH className="w-40">Proficiency</TH>
                          <TH align="right">Years</TH>
                          <TH align="right">Actions</TH>
                        </tr>
                      </THead>
                      <TBody>
                        {skills.map((skill, si) => (
                          <TR key={skill.id} className={skill.is_visible ? undefined : "opacity-60"}>
                            <TD>
                              <OrderButtons
                                label={skill.name}
                                up={moveSkill.bind(null, skill.id, "up")}
                                down={moveSkill.bind(null, skill.id, "down")}
                                first={si === 0}
                                last={si === skills.length - 1}
                              />
                            </TD>
                            <TD>
                              <span className="font-medium text-zinc-900">{skill.name}</span>
                              <span className="ml-2 inline-flex gap-1 align-middle">
                                {skill.is_highlighted && <Badge tone="crimson">Highlighted</Badge>}
                                {!skill.is_visible && <Badge tone="amber">Hidden</Badge>}
                              </span>
                            </TD>
                            <TD>{skill.level}</TD>
                            <TD>
                              {skill.proficiency === null ? (
                                <span className="text-xs text-zinc-400">From level</span>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <Meter value={skill.proficiency} className="w-24" />
                                  <span className="text-xs tabular-nums text-zinc-600">{skill.proficiency}%</span>
                                </div>
                              )}
                            </TD>
                            <TD align="right">{skill.years_experience === null ? "—" : formatNumber(skill.years_experience)}</TD>
                            <TD align="right">
                              <div className="flex justify-end gap-1">
                                <ActionButton action={setSkillVisible.bind(null, skill.id, !skill.is_visible)} size="sm" variant="ghost">
                                  {skill.is_visible ? "Hide" : "Show"}
                                </ActionButton>
                                <FormModal title={`Edit ${skill.name}`} action={saveSkill} triggerIcon="Pencil" triggerTitle={`Edit ${skill.name}`} triggerVariant="ghost" triggerSize="icon" triggerClassName="h-8 w-8">
                                  <SkillFields skill={skill} categories={categories} categoryId={category.id} />
                                </FormModal>
                                <ActionButton
                                  action={deleteSkill.bind(null, skill.id)}
                                  confirm={`Delete “${skill.name}”?`}
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-zinc-400 hover:text-red-600"
                                  title={`Delete ${skill.name}`}
                                >
                                  <StudioIcon name="Trash2" className="h-4 w-4" />
                                </ActionButton>
                              </div>
                            </TD>
                          </TR>
                        ))}
                      </TBody>
                    </Table>
                  )}
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <Card>
          {experiences.length === 0 ? (
            <EmptyState icon="Briefcase" title="No experience entries yet" description="The website shows the built-in timeline until entries are added here." />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {experiences.map((item, index) => (
                <li key={item.id} className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start ${item.is_visible ? "" : "opacity-60"}`}>
                  <OrderButtons
                    label={item.role}
                    up={moveExperience.bind(null, item.id, "up")}
                    down={moveExperience.bind(null, item.id, "down")}
                    first={index === 0}
                    last={index === experiences.length - 1}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-zinc-900">{item.role}</p>
                      <Badge>{item.period}</Badge>
                      <Badge tone="blue">{item.employment_type}</Badge>
                      {!item.is_visible && <Badge tone="amber">Hidden</Badge>}
                    </div>
                    <p className="text-[13px] text-zinc-600">
                      {item.organization}
                      {item.location ? ` — ${item.location}` : ""}
                    </p>
                    {item.description && <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{item.description}</p>}
                    {item.skills.length > 0 && <p className="mt-1 text-[11px] text-zinc-400">{item.skills.join(" · ")}</p>}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <ActionButton action={setExperienceVisible.bind(null, item.id, !item.is_visible)} size="sm" variant="ghost">
                      {item.is_visible ? "Hide" : "Show"}
                    </ActionButton>
                    <FormModal title={`Edit ${item.role}`} action={saveExperience} triggerIcon="Pencil" triggerTitle={`Edit ${item.role}`} triggerVariant="ghost" triggerSize="icon" triggerClassName="h-8 w-8">
                      <ExperienceFields item={item} />
                    </FormModal>
                    <ActionButton
                      action={deleteExperience.bind(null, item.id)}
                      confirm={`Delete “${item.role}” at ${item.organization}?`}
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-zinc-400 hover:text-red-600"
                      title={`Delete ${item.role}`}
                    >
                      <StudioIcon name="Trash2" className="h-4 w-4" />
                    </ActionButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}
