-- KASH-SAVE: settlement account per vault
-- Each vault can carry its own payout account, chosen when the vault is created.
-- Vaults without one (older vaults) are paid to the bank account on the owner's profile.
-- Paste into Supabase > SQL Editor > New query > Run. Safe to run more than once.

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
