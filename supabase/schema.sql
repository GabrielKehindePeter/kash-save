-- KASH-SAVE Security Vault: database setup
-- Paste this whole file into Supabase > SQL Editor > New query > Run.

-- ============ PROFILES ============
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  full_name text,
  phone text,
  bank_name text,
  account_number text,
  account_name text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Create a profile automatically when someone signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Is the current user an admin?
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

alter table public.profiles enable row level security;

drop policy if exists "read own profile or admin" on public.profiles;
create policy "read own profile or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Users may only edit these columns (never is_admin or email)
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone, bank_name, account_number, account_name)
  on public.profiles to authenticated;

-- ============ VAULTS ============
create table if not exists public.vaults (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  amount_kobo bigint not null check (amount_kobo >= 100000),        -- minimum N1,000
  fee_kobo bigint generated always as (amount_kobo / 100) stored,   -- 1% security fee
  maturity_date timestamptz not null,
  payment_method text not null check (payment_method in ('paystack', 'bank_transfer')),
  payment_reference text unique,
  receipt_path text,
  status text not null default 'pending'
    check (status in ('pending', 'locked', 'withdrawal_requested', 'withdrawn', 'rejected')),
  locked_at timestamptz,
  withdrawal_requested_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists vaults_user_idx on public.vaults (user_id);
create index if not exists vaults_status_idx on public.vaults (status);

alter table public.vaults enable row level security;

drop policy if exists "read own vaults or admin" on public.vaults;
create policy "read own vaults or admin" on public.vaults
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "create own pending vault" on public.vaults;
create policy "create own pending vault" on public.vaults
  for insert with check (
    user_id = auth.uid()
    and status = 'pending'
    and payment_reference is null
    and maturity_date > now()
  );

-- Only admins can change a vault directly (confirm transfers, mark paid, reject)
drop policy if exists "admin updates vaults" on public.vaults;
create policy "admin updates vaults" on public.vaults
  for update using (public.is_admin()) with check (public.is_admin());

-- User asks to withdraw. Only works once the vault has matured.
create or replace function public.request_withdrawal(p_vault uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.vaults
     set status = 'withdrawal_requested', withdrawal_requested_at = now()
   where id = p_vault
     and user_id = auth.uid()
     and status = 'locked'
     and now() >= maturity_date;
  if not found then
    raise exception 'This vault is not locked or has not matured yet';
  end if;
end;
$$;

-- User attaches a bank-transfer receipt to their own pending vault
create or replace function public.attach_receipt(p_vault uuid, p_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.vaults
     set receipt_path = p_path
   where id = p_vault
     and user_id = auth.uid()
     and status = 'pending'
     and payment_method = 'bank_transfer'
     and p_path like auth.uid()::text || '/%';
  if not found then
    raise exception 'Could not attach receipt to this vault';
  end if;
end;
$$;

grant execute on function public.request_withdrawal(uuid) to authenticated;
grant execute on function public.attach_receipt(uuid, text) to authenticated;

-- ============ STORAGE (receipts) ============
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

drop policy if exists "upload own receipts" on storage.objects;
create policy "upload own receipts" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "read own receipts or admin" on storage.objects;
create policy "read own receipts or admin" on storage.objects
  for select to authenticated
  using (bucket_id = 'receipts' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ============ PROFILE PICTURES ============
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

-- ============ SETTLEMENT ACCOUNTS ============
-- Each vault can carry its own payout account, chosen when the vault is created.
-- Vaults without one are paid to the bank account on the owner's profile.

alter table public.vaults add column if not exists settlement_bank_name text;
alter table public.vaults add column if not exists settlement_account_number text;
alter table public.vaults add column if not exists settlement_account_name text;

-- Either all three are filled in (with a 10-digit account number) or none are.
alter table public.vaults drop constraint if exists settlement_account_valid;
alter table public.vaults add constraint settlement_account_valid check (
  (settlement_bank_name is null and settlement_account_number is null and settlement_account_name is null)
  or (
    length(trim(settlement_bank_name)) > 0
    and settlement_account_number ~ '^[0-9]{10}$'
    and length(trim(settlement_account_name)) > 0
  )
);

-- Users set the account when they create a vault (the existing insert policy allows this).
-- They cannot change it afterwards: only admins can update vaults.

-- ============ MAKE YOURSELF ADMIN ============
-- After you sign up in the app, run this with your email:
-- update public.profiles set is_admin = true where email = 'you@example.com';
