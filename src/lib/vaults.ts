import type { BankAccount } from "@/lib/banks";
import type { Profile, Vault } from "@/lib/format";

export type VaultFilter = "all" | "active" | "ready" | "pending" | "closed";

export const ms = (iso: string) => new Date(iso).getTime();

/** What the user receives: amount minus the 1% fee (kobo). */
export const net = (v: Vault) => Number(v.amount_kobo) - Number(v.fee_kobo);

/** Share of the lock period that has elapsed, 0–1. */
export function lockProgress(v: Vault, now: number) {
  const start = ms(v.locked_at ?? v.created_at);
  const end = ms(v.maturity_date);
  if (end <= start) return 1;
  return Math.min(1, Math.max(0, (now - start) / (end - start)));
}

export function category(v: Vault, now: number): Exclude<VaultFilter, "all"> {
  if (v.status === "pending") return "pending";
  if (v.status === "withdrawn" || v.status === "rejected") return "closed";
  if (v.status === "locked" && ms(v.maturity_date) <= now) return "ready";
  return "active";
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

type PayoutSource = Pick<Profile, "bank_name" | "account_number" | "account_name">;

/**
 * The account a vault is paid to: the settlement account chosen for the vault,
 * or, for vaults created without one, the bank account on the owner's profile.
 */
export function payoutAccount(v: Vault, profile: PayoutSource | null | undefined): (BankAccount & { fromVault: boolean }) | null {
  if (v.settlement_account_number && v.settlement_bank_name && v.settlement_account_name) {
    return { bank_name: v.settlement_bank_name, account_number: v.settlement_account_number, account_name: v.settlement_account_name, fromVault: true };
  }
  if (profile?.account_number && profile.bank_name && profile.account_name) {
    return { bank_name: profile.bank_name, account_number: profile.account_number, account_name: profile.account_name, fromVault: false };
  }
  return null;
}
