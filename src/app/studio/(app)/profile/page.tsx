import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import { formatDate, formatDateTime, timeAgo } from "@/lib/studio/format";
import { signOutEverywhereAction } from "@/app/studio/actions";
import { StudioIcon } from "@/components/studio/icons";
import { Avatar, Card, CardBody, CardHeader, KeyValue, PageHeader } from "@/components/studio/ui/primitives";
import { ActionForm, FieldError, SubmitButton } from "@/components/studio/ui/forms";
import { Checkbox, Field, FormGrid, Input } from "@/components/studio/ui/fields";
import { ImageUpload } from "@/components/studio/ui/media";
import { StatusPill } from "@/components/studio/system/StatusPill";
import { PasswordInput } from "@/components/studio/system/PasswordInput";
import { ConfirmSubmit } from "@/components/studio/system/ConfirmSubmit";
import { changeOwnPassword, updateOwnProfile } from "./actions";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const { supabase, profile, email } = await requireAdmin();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  const name = profile.full_name || email.split("@")[0] || "Administrator";

  return (
    <>
      <PageHeader title="Profile" description="Your Studio account: name, photo, password and sessions." />

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Personal details" description="Shown in the Studio sidebar and activity logs. Your public website profile is edited in Settings → General." />
            <ActionForm action={updateOwnProfile} className="space-y-5 px-5 py-4">
              <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
                <div>
                  <p className="mb-1.5 text-[13px] font-medium text-zinc-800">Photo</p>
                  <ImageUpload name="avatar_url" defaultValue={profile.avatar_url} folder="avatars" label="Profile photo" aspect="square" />
                  <FieldError name="avatar_url" />
                </div>
                <div className="space-y-4">
                  <Field label="Full name" htmlFor="full_name" required>
                    <Input id="full_name" name="full_name" defaultValue={profile.full_name ?? ""} maxLength={120} required autoComplete="name" />
                    <FieldError name="full_name" />
                  </Field>
                  <Field label="Professional title" htmlFor="professional_title">
                    <Input id="professional_title" name="professional_title" defaultValue={profile.professional_title ?? ""} maxLength={120} autoComplete="organization-title" />
                    <FieldError name="professional_title" />
                  </Field>
                  <FormGrid>
                    <Field label="Phone" htmlFor="phone">
                      <Input id="phone" name="phone" type="tel" defaultValue={profile.phone ?? ""} maxLength={40} autoComplete="tel" />
                      <FieldError name="phone" />
                    </Field>
                    <Field label="Email" htmlFor="email" hint="Sign-in email; it cannot be changed here.">
                      <Input id="email" value={user?.email ?? email} readOnly disabled />
                    </Field>
                  </FormGrid>
                </div>
              </div>
              <SubmitButton size="sm" pendingLabel="Saving…">
                Save profile
              </SubmitButton>
            </ActionForm>
          </Card>

          <Card>
            <CardHeader title="Change password" description="At least 12 characters with letters and at least one number." />
            <ActionForm action={changeOwnPassword} resetOnSuccess className="space-y-4 px-5 py-4">
              <input type="text" name="username" autoComplete="username" value={user?.email ?? email} readOnly hidden />
              <Field label="Current password" htmlFor="current">
                <PasswordInput id="current" name="current" autoComplete="current-password" required maxLength={256} />
                <FieldError name="current" />
              </Field>
              <FormGrid>
                <Field label="New password" htmlFor="password">
                  <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={12} maxLength={128} />
                  <FieldError name="password" />
                </Field>
                <Field label="Confirm new password" htmlFor="confirm">
                  <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required minLength={12} maxLength={128} />
                  <FieldError name="confirm" />
                </Field>
              </FormGrid>
              <Checkbox name="sign_out_others" defaultChecked label="Sign out my other devices" description="Recommended. This browser stays signed in." />
              <SubmitButton size="sm" pendingLabel="Updating…">
                <StudioIcon name="KeyRound" className="h-4 w-4" /> Change password
              </SubmitButton>
            </ActionForm>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardBody className="flex items-center gap-3">
              <Avatar name={name} src={profile.avatar_url} size={48} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-zinc-900">{name}</p>
                <p className="truncate text-xs text-zinc-500">{profile.professional_title || email}</p>
              </div>
            </CardBody>
            <CardBody className="border-t border-zinc-100">
              <KeyValue
                className="sm:grid-cols-1"
                items={[
                  { label: "Role", value: <StatusPill tone="info" label={profile.role === "owner" ? "Owner" : "Administrator"} /> },
                  { label: "Studio access", value: <StatusPill tone={profile.is_active ? "ok" : "error"} label={profile.is_active ? "Active" : "Deactivated"} /> },
                  {
                    label: "Last Studio sign-in",
                    value: profile.last_sign_in_at ? `${formatDateTime(profile.last_sign_in_at)} (${timeAgo(profile.last_sign_in_at)})` : null,
                  },
                  { label: "Account sign-in (any app)", value: user?.last_sign_in_at ? formatDateTime(user.last_sign_in_at) : null },
                  { label: "Studio member since", value: formatDate(profile.created_at) },
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Sessions" description="Signed in somewhere you don't recognise? End every session, including this one." />
            <CardBody>
              <form action={signOutEverywhereAction}>
                <ConfirmSubmit confirm="Sign out of every device, including this one?" size="sm" variant="outline">
                  <StudioIcon name="LogOut" className="h-4 w-4" /> Sign out of all devices
                </ConfirmSubmit>
              </form>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
