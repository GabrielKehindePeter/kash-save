-- KASH-SAVE: profile pictures
-- For a database that was set up before profile pictures existed.
-- Paste into Supabase > SQL Editor > New query > Run. Safe to run more than once.

-- The picture's path inside the "avatars" bucket. It must sit in the user's own folder.
alter table public.profiles add column if not exists avatar_path text;

alter table public.profiles drop constraint if exists avatar_in_own_folder;
alter table public.profiles add constraint avatar_in_own_folder
  check (avatar_path is null or avatar_path like id::text || '/%');

-- Users may now also set their own picture (still never is_admin or email)
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone, bank_name, account_number, account_name, avatar_path)
  on public.profiles to authenticated;

-- Public bucket: pictures are viewable by URL. Max 2 MB, images only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Signed-in users can add, view (for listing/deleting), replace and delete files in their own folder only.
drop policy if exists "upload own avatar" on storage.objects;
create policy "upload own avatar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "read own avatar" on storage.objects;
create policy "read own avatar" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "update own avatar" on storage.objects;
create policy "update own avatar" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "delete own avatar" on storage.objects;
create policy "delete own avatar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
