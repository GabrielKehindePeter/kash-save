import "server-only";
import { getAdminSupabase } from "./supabase/server";

const PAYSTACK = "https://api.paystack.co";

export async function paystack<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${PAYSTACK}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok || !json.status) {
    throw new Error(json.message ?? "Paystack request failed");
  }
  return json.data as T;
}

type VerifyData = { status: string; amount: number; currency: string; reference: string };

// Confirms a payment with Paystack and locks the matching vault.
// Safe to call more than once (callback and webhook can both arrive).
export async function verifyAndLock(reference: string): Promise<"locked" | "already" | "failed"> {
  const data = await paystack<VerifyData>(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (data.status !== "success" || data.currency !== "NGN") return "failed";

  const admin = getAdminSupabase();
  const { data: vault } = await admin
    .from("vaults")
    .select("id, amount_kobo, status")
    .eq("payment_reference", reference)
    .single();

  if (!vault) return "failed";
  if (vault.status !== "pending") return "already";
  if (Number(vault.amount_kobo) !== data.amount) return "failed";

  const { error } = await admin
    .from("vaults")
    .update({ status: "locked", locked_at: new Date().toISOString() })
    .eq("id", vault.id)
    .eq("status", "pending");
  return error ? "failed" : "locked";
}
