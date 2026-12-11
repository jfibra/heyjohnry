import type { Metadata } from "next";
import { requireOwner } from "@/lib/studio/auth";
import { formatDate, formatDateTime, timeAgo } from "@/lib/studio/format";
import { listAdministrators } from "@/lib/studio/queries/system";
import { hasSupabaseAdmin } from "@/lib/supabase/admin";
import { isMailConfigured } from "@/lib/mail";
import { StudioIcon } from "@/components/studio/icons";
import { Avatar, Badge, Card, CardHeader, Notice, PageHeader, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { ActionButton, ActionForm, FieldError, SubmitButton } from "@/components/studio/ui/forms";
import { Field, Input } from "@/components/studio/ui/fields";
import { SettingsTabs } from "@/components/studio/system/SettingsTabs";
import { StatusPill } from "@/components/studio/system/StatusPill";
import { inviteAdministrator, setAdministratorActive, setAdministratorRole } from "./actions";

export const metadata: Metadata = { title: "Administrators" };

export default async function AdministratorsPage() {
  const { supabase, userId } = await requireOwner();
  const admins = await listAdministrators(supabase);
  const canManage = hasSupabaseAdmin();
  const mail = isMailConfigured();
  const activeOwners = admins.filter((a) => a.role === "owner" && a.is_active).length;

  return (
    <>
      <PageHeader title="Settings" description="Site-wide configuration for the website and the Studio.">
        <SettingsTabs isOwner />
      </PageHeader>

      <div className="space-y-6">
        {!canManage && (
          <Notice tone="critical" title="Service credentials missing">
            SUPABASE_SECRET_KEY is not configured on the server, so administrators cannot be invited or changed.
          </Notice>
        )}

        <Card>
          <CardHeader
            title="Invite an administrator"
            description={
              mail
                ? "They receive an email with a single-use link to set their password. New administrators get the Administrator role."
                : "Email isn't configured, so the account is created without an email: they set a password with “Forgot password” on the sign-in page."
            }
          />
          <ActionForm action={inviteAdministrator} resetOnSuccess className="px-5 py-4">
            <fieldset disabled={!canManage} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <Field label="Email" htmlFor="invite_email" required>
                <Input id="invite_email" name="email" type="email" required maxLength={254} autoComplete="off" placeholder="name@example.com" />
                <FieldError name="email" />
              </Field>
              <Field label="Name" htmlFor="invite_name">
                <Input id="invite_name" name="full_name" maxLength={120} autoComplete="off" />
              </Field>
              <SubmitButton pendingLabel="Inviting…">
                <StudioIcon name="Send" className="h-4 w-4" /> Invite
              </SubmitButton>
            </fieldset>
          </ActionForm>
        </Card>

        <Card>
          <CardHeader
            title="Administrators"
            description="Owners can manage administrators, integrations and data purges. Administrators can use every other part of the Studio."
          />
          <Table>
            <THead>
              <tr>
                <TH>Person</TH>
                <TH>Role</TH>
                <TH>Access</TH>
                <TH className="hidden md:table-cell">Last Studio sign-in</TH>
                <TH className="hidden lg:table-cell">Added</TH>
                <TH align="right">
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {admins.map((a) => {
                const self = a.user_id === userId;
                const name = a.full_name || a.email;
                const lastOwner = a.role === "owner" && a.is_active && activeOwners <= 1;
                return (
                  <TR key={a.user_id}>
                    <TD className="max-w-[280px]">
                      <div className="flex items-center gap-3">
                        <Avatar name={name} src={a.avatar_url} size={32} />
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate font-medium text-zinc-900">
                            {name}
                            {self && <Badge tone="neutral">You</Badge>}
                          </p>
                          <p className="truncate text-xs text-zinc-500">{a.email}</p>
                        </div>
                      </div>
                    </TD>
                    <TD>
                      <StatusPill tone="info" label={a.role === "owner" ? "Owner" : "Administrator"} />
                    </TD>
                    <TD>
                      <StatusPill
                        tone={!a.is_active ? "off" : a.last_sign_in_at ? "ok" : "warn"}
                        label={!a.is_active ? "Deactivated" : a.last_sign_in_at ? "Active" : "Invited"}
                      />
                    </TD>
                    <TD className="hidden whitespace-nowrap text-xs text-zinc-600 md:table-cell" title={a.last_sign_in_at ? formatDateTime(a.last_sign_in_at) : undefined}>
                      {a.last_sign_in_at ? timeAgo(a.last_sign_in_at) : "Never"}
                    </TD>
                    <TD className="hidden whitespace-nowrap text-xs text-zinc-500 lg:table-cell">{formatDate(a.created_at)}</TD>
                    <TD align="right">
                      {self ? (
                        <span className="text-xs text-zinc-400">—</span>
                      ) : (
                        <div className="flex flex-wrap justify-end gap-1">
                          {a.is_active && (
                            <ActionButton
                              action={setAdministratorRole.bind(null, a.user_id, a.role === "owner" ? "admin" : "owner")}
                              confirm={a.role === "owner" ? `Change ${a.email} to Administrator?` : `Make ${a.email} an Owner? Owners can manage administrators.`}
                              disabled={!canManage || lastOwner}
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                            >
                              {a.role === "owner" ? "Make administrator" : "Make owner"}
                            </ActionButton>
                          )}
                          <ActionButton
                            action={setAdministratorActive.bind(null, a.user_id, !a.is_active)}
                            confirm={a.is_active ? `Remove Studio access for ${a.email}? Their account itself is not deleted.` : undefined}
                            disabled={!canManage || (a.is_active && lastOwner)}
                            size="sm"
                            variant={a.is_active ? "ghost" : "secondary"}
                            className={a.is_active ? "h-7 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700" : "h-7 px-2 text-xs"}
                          >
                            {a.is_active ? "Deactivate" : "Reactivate"}
                          </ActionButton>
                        </div>
                      )}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </Card>

        <Notice tone="info" title="How access works">
          This Supabase project&apos;s accounts are shared with another app. Studio access comes only from this list: an account must have an active
          administrator entry here to open the Studio. Deactivating someone removes their Studio access immediately without deleting their account.
          Invitation links work once and expire; afterwards the person can use “Forgot password” on the sign-in page (opened in the same browser).
        </Notice>
      </div>
    </>
  );
}
