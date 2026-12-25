export const naira = (kobo: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 }).format(kobo / 100);

export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

export type Vault = {
  id: string;
  user_id: string;
  amount_kobo: number;
  fee_kobo: number;
  maturity_date: string;
  payment_method: "paystack" | "bank_transfer";
  payment_reference: string | null;
  receipt_path: string | null;
  status: "pending" | "locked" | "withdrawal_requested" | "withdrawn" | "rejected";
  locked_at: string | null;
  withdrawal_requested_at: string | null;
  withdrawn_at: string | null;
  created_at: string;
  /** Where this vault is paid on maturity. Null on older vaults, which use the profile account. */
  settlement_bank_name?: string | null;
  settlement_account_number?: string | null;
  settlement_account_name?: string | null;
};

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  avatar_path: string | null;
  is_admin: boolean;
  created_at?: string;
};
