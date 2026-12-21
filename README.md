# KASH-SAVE Security Vault

Lock money away until a date you choose. Users fund a vault with **Paystack** or a **direct bank transfer**, it stays locked until maturity, then they withdraw (minus a 1% security fee).

Built with **Next.js 16**, **Supabase** (auth, database, storage) and **Paystack**. Deploys on **Vercel**.

## Features

- Sign up / log in (Supabase Auth)
- Profile with withdrawal bank account
- New vault: amount, lock period (6h to 1 month, or a custom date), live fee preview
- Paystack checkout, verified on the server, which locks the vault automatically
- Direct bank transfer with receipt upload, confirmed by an admin
- Dashboard with live countdowns. Withdraw only becomes available at maturity (enforced in the database, not just the UI)
- Admin page: confirm transfers, see withdrawal requests with bank details, mark as paid, totals and fees

## 1. Set up Supabase

1. Create a new project at <https://supabase.com/dashboard>.
2. Open **SQL Editor > New query**, paste everything in `supabase/schema.sql`, and click **Run**.
3. **Authentication > Sign In / Providers > Email**: for a quick demo, turn off "Confirm email".
4. **Authentication > URL Configuration**: set Site URL to your Vercel address once you have it.
5. Copy the keys from **Project Settings > API**.

## 2. Run locally

```bash
npm install
cp .env.example .env.local   # fill in your keys
npm run dev
```

Open <http://localhost:3000>, create an account, then make yourself admin in the SQL Editor:

```sql
update public.profiles set is_admin = true where email = 'you@example.com';
```

## 3. Deploy

1. Push this folder to a new GitHub repository.
2. In Vercel, **Add New > Project**, import the repo, and add every variable from `.env.example` (set `NEXT_PUBLIC_SITE_URL` to your Vercel URL).
3. Deploy.
4. In Paystack (**Settings > API Keys & Webhooks**), set the webhook URL to `https://YOUR-SITE.vercel.app/api/paystack/webhook`.

Use Paystack **test keys** for the demo so no real money moves. Paystack's test cards are listed in their docs.

## How the lock is enforced

- Users can only **create** vaults in `pending` status. They can't change a vault's status themselves.
- Only the server (after verifying with Paystack) or an admin can move a vault to `locked`.
- Withdrawals go through the `request_withdrawal` database function, which refuses until `now() >= maturity_date`.
- Row Level Security means users only ever see their own vaults and receipts.

## Status flow

`pending` → `locked` → `withdrawal_requested` → `withdrawn` (or `rejected` for a bad transfer)

## Project layout

```
supabase/schema.sql          database, security rules, storage bucket
src/proxy.ts                 keeps sessions fresh, protects pages
src/lib/                     Supabase clients, Paystack helper, formatting
src/app/api/paystack/        initialize, callback (return from checkout), webhook
src/app/                     pages: home, login, register, dashboard, vault/new, vault/pay, profile, admin
src/components/              vault door, countdown, status badge, header
```

## Before going live with real money

This is a demo. Before taking real customers' money, get legal advice on holding funds for others in Nigeria, tell Paystack about your use case, and add KYC (BVN/NIN), rate limiting and a security review.
