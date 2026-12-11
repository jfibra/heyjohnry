"use client";

import type { ActionResult, FormState } from "@/lib/studio/form-state";
import type { BlogCategory, BlogTag } from "@/lib/studio/types";
import { StudioIcon } from "@/components/studio/icons";
import { Button, Card, CardHeader, EmptyState, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { Field, Input, Select, Textarea } from "@/components/studio/ui/fields";
import { ActionButton, ActionForm, FieldError, Modal, SubmitButton } from "@/components/studio/ui/forms";

type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;
type CategoryRow = BlogCategory & { post_count: number };
type TagRow = BlogTag & { post_count: number };

/** CRUD for blog categories and tags, with post counts. */
export function TaxonomyManager({
  categories,
  tags,
  saveCategory,
  deleteCategory,
  saveTag,
  deleteTag,
}: {
  categories: CategoryRow[];
  tags: TagRow[];
  saveCategory: FormAction;
  deleteCategory: FormAction;
  saveTag: FormAction;
  deleteTag: (id: string) => Promise<ActionResult>;
}) {
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Card className="h-fit">
        <CardHeader
          title="Categories"
          description="Each post has one category, shown as its label on the blog."
          actions={
            <Modal title="New category" trigger={(open) => <NewButton onClick={open} label="New category" />}>
              {(close) => <CategoryForm action={saveCategory} onDone={close} />}
            </Modal>
          }
        />
        {categories.length === 0 ? (
          <EmptyState icon="Layers" title="No categories yet" description="Create a category to group posts." />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Name</TH>
                <TH className="hidden sm:table-cell">Slug</TH>
                <TH align="right">Posts</TH>
                <TH align="right">
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {categories.map((category) => (
                <TR key={category.id}>
                  <TD>
                    <p className="font-medium text-zinc-900">{category.name}</p>
                    {category.description && <p className="line-clamp-1 text-xs text-zinc-500">{category.description}</p>}
                  </TD>
                  <TD className="hidden font-mono text-xs text-zinc-500 sm:table-cell">{category.slug}</TD>
                  <TD align="right">{category.post_count}</TD>
                  <TD align="right">
                    <div className="flex justify-end gap-1">
                      <Modal title={`Edit “${category.name}”`} trigger={(open) => <IconButton onClick={open} icon="Pencil" label={`Edit ${category.name}`} />}>
                        {(close) => <CategoryForm action={saveCategory} category={category} onDone={close} />}
                      </Modal>
                      <Modal
                        title={`Delete “${category.name}”`}
                        size="sm"
                        trigger={(open) => <IconButton onClick={open} icon="Trash2" label={`Delete ${category.name}`} danger />}
                      >
                        {(close) => <DeleteCategoryForm action={deleteCategory} category={category} others={categories.filter((c) => c.id !== category.id)} onDone={close} />}
                      </Modal>
                    </div>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <Card className="h-fit">
        <CardHeader
          title="Tags"
          description="Tags are also created automatically when you add them to a post."
          actions={
            <Modal title="New tag" size="sm" trigger={(open) => <NewButton onClick={open} label="New tag" />}>
              {(close) => <TagForm action={saveTag} onDone={close} />}
            </Modal>
          }
        />
        {tags.length === 0 ? (
          <EmptyState icon="Tag" title="No tags yet" description="Add tags in the post editor or create them here." />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Name</TH>
                <TH className="hidden sm:table-cell">Slug</TH>
                <TH align="right">Posts</TH>
                <TH align="right">
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {tags.map((tag) => (
                <TR key={tag.id}>
                  <TD className="font-medium text-zinc-900">{tag.name}</TD>
                  <TD className="hidden font-mono text-xs text-zinc-500 sm:table-cell">{tag.slug}</TD>
                  <TD align="right">{tag.post_count}</TD>
                  <TD align="right">
                    <div className="flex justify-end gap-1">
                      <Modal title={`Edit “${tag.name}”`} size="sm" trigger={(open) => <IconButton onClick={open} icon="Pencil" label={`Edit ${tag.name}`} />}>
                        {(close) => <TagForm action={saveTag} tag={tag} onDone={close} />}
                      </Modal>
                      <ActionButton
                        action={() => deleteTag(tag.id)}
                        confirm={
                          tag.post_count > 0
                            ? `Delete the tag “${tag.name}”? It will be removed from ${tag.post_count} post${tag.post_count === 1 ? "" : "s"}.`
                            : `Delete the tag “${tag.name}”?`
                        }
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-zinc-400 hover:text-red-600"
                        title={`Delete ${tag.name}`}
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
    </div>
  );
}

function NewButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button size="sm" onClick={onClick}>
      <StudioIcon name="Plus" className="h-4 w-4" /> {label}
    </Button>
  );
}

function IconButton({ onClick, icon, label, danger }: { onClick: () => void; icon: string; label: string; danger?: boolean }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={danger ? "h-8 w-8 text-zinc-400 hover:text-red-600" : "h-8 w-8"}
    >
      <StudioIcon name={icon} className="h-4 w-4" />
    </Button>
  );
}

function CategoryForm({ action, category, onDone }: { action: FormAction; category?: CategoryRow; onDone: () => void }) {
  return (
    <ActionForm action={action} onSuccess={onDone} className="space-y-4">
      {category && <input type="hidden" name="id" value={category.id} />}
      <Field label="Name" htmlFor="category-name" required>
        <Input id="category-name" name="name" defaultValue={category?.name ?? ""} maxLength={80} required autoFocus />
        <FieldError name="name" />
      </Field>
      <Field label="Slug" htmlFor="category-slug" hint="Leave blank to generate it from the name.">
        <Input id="category-slug" name="slug" defaultValue={category?.slug ?? ""} maxLength={120} className="font-mono text-[13px]" />
        <FieldError name="slug" />
      </Field>
      <Field label="Description" htmlFor="category-description">
        <Textarea id="category-description" name="description" rows={3} defaultValue={category?.description ?? ""} maxLength={300} />
        <FieldError name="description" />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <SubmitButton pendingLabel="Saving…">{category ? "Save category" : "Create category"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

function DeleteCategoryForm({
  action,
  category,
  others,
  onDone,
}: {
  action: FormAction;
  category: CategoryRow;
  others: CategoryRow[];
  onDone: () => void;
}) {
  const inUse = category.post_count > 0;
  const blocked = inUse && others.length === 0;
  return (
    <ActionForm action={action} onSuccess={onDone} className="space-y-4">
      <input type="hidden" name="id" value={category.id} />
      {inUse ? (
        blocked ? (
          <p className="text-sm text-zinc-600">
            {category.post_count} post{category.post_count === 1 ? " uses" : "s use"} this category. Create another category first so the posts can be moved.
          </p>
        ) : (
          <Field
            label={`Move its ${category.post_count} post${category.post_count === 1 ? "" : "s"} to`}
            htmlFor="reassign-to"
            required
            hint="Posts keep everything else; only their category changes."
          >
            <Select id="reassign-to" name="reassign_to" required defaultValue="">
              <option value="" disabled>
                Choose a category…
              </option>
              {others.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <FieldError name="reassign_to" />
          </Field>
        )
      ) : (
        <p className="text-sm text-zinc-600">No posts use this category. This cannot be undone.</p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <SubmitButton variant="danger" disabled={blocked} pendingLabel="Deleting…">
          {inUse ? "Move posts & delete" : "Delete category"}
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

function TagForm({ action, tag, onDone }: { action: FormAction; tag?: TagRow; onDone: () => void }) {
  return (
    <ActionForm action={action} onSuccess={onDone} className="space-y-4">
      {tag && <input type="hidden" name="id" value={tag.id} />}
      <Field label="Name" htmlFor="tag-name" required>
        <Input id="tag-name" name="name" defaultValue={tag?.name ?? ""} maxLength={60} required autoFocus />
        <FieldError name="name" />
      </Field>
      <Field label="Slug" htmlFor="tag-slug" hint="Leave blank to generate it from the name.">
        <Input id="tag-slug" name="slug" defaultValue={tag?.slug ?? ""} maxLength={120} className="font-mono text-[13px]" />
        <FieldError name="slug" />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <SubmitButton pendingLabel="Saving…">{tag ? "Save tag" : "Create tag"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
