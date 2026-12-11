-- =============================================================================
-- HeyJohnry Studio — store Studio uploads in the `heyjohnry` bucket
--
-- Studio image uploads (portfolio, gallery, blog covers, avatars, …) move from
-- `studio-media` to the project's `heyjohnry` bucket. The bucket stays public
-- to read (the images are shown on the site); listing, upload, replace and
-- delete through the API are limited to active Studio admins, exactly like
-- the `studio-media` policies they replace. S3-protocol access keys bypass
-- these policies, as they do for every bucket.
--
-- An existing `heyjohnry` bucket keeps its own settings (no size or type
-- limits are imposed here, because the bucket is also used over S3); the
-- Studio uploader itself only accepts images up to 5 MB.
--
-- The `studio-media` policies are dropped. Supabase blocks deleting buckets
-- from SQL, so the (empty) bucket is removed through the Storage API instead.
-- Other apps' storage policies are not touched. Idempotent.
-- =============================================================================

insert into storage.buckets (id, name, public)
values ('heyjohnry', 'heyjohnry', true)
on conflict (id) do nothing;

drop policy if exists "studio admins read heyjohnry media" on storage.objects;
create policy "studio admins read heyjohnry media" on storage.objects
  for select to authenticated
  using (bucket_id = 'heyjohnry' and (select public.studio_is_admin()));

drop policy if exists "studio admins upload heyjohnry media" on storage.objects;
create policy "studio admins upload heyjohnry media" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'heyjohnry' and (select public.studio_is_admin()));

drop policy if exists "studio admins update heyjohnry media" on storage.objects;
create policy "studio admins update heyjohnry media" on storage.objects
  for update to authenticated
  using (bucket_id = 'heyjohnry' and (select public.studio_is_admin()))
  with check (bucket_id = 'heyjohnry' and (select public.studio_is_admin()));

drop policy if exists "studio admins delete heyjohnry media" on storage.objects;
create policy "studio admins delete heyjohnry media" on storage.objects
  for delete to authenticated
  using (bucket_id = 'heyjohnry' and (select public.studio_is_admin()));

-- Retire the old bucket's access rules.
drop policy if exists "admins read studio media" on storage.objects;
drop policy if exists "admins upload studio media" on storage.objects;
drop policy if exists "admins update studio media" on storage.objects;
drop policy if exists "admins delete studio media" on storage.objects;
