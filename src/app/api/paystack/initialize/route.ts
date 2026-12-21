import { NextResponse, type NextRequest } from "next/server";
import { getAdminSupabase, getServerSupabase } from "@/lib/supabase/server";
import { paystack } from "@/lib/paystack";

export async function POST(request: NextRequest) {
  const { vaultId } = (await request.json().catch(() => ({}))) as { vaultId?: string };
  if (!vaultId) return NextResponse.json({ error: "Missing vault" }, { status: 400 });

  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return NextResponse.json({ error: "Please log in again" }, { status: 401 });

  // RLS makes sure this only finds the user's own vault
  const { data: vault } = await supabase
    .from("vaults")
    .select("id, amount_kobo, status, payment_method, maturity_date")
    .eq("id", vaultId)
    .single();

  if (!vault || vault.status !== "pending" || vault.payment_method !== "paystack") {
    return NextResponse.json({ error: "This vault can't be paid for" }, { status: 400 });
  }
  if (new Date(vault.maturity_date) <= new Date()) {
    return NextResponse.json({ error: "The maturity date has already passed. Create a new vault." }, { status: 400 });
  }

  const reference = `KS-${vault.id.slice(0, 8)}-${Date.now()}`;
  const { error } = await getAdminSupabase()
    .from("vaults")
    .update({ payment_reference: reference })
    .eq("id", vault.id)
    .eq("status", "pending");
  if (error) return NextResponse.json({ error: "Could not start payment" }, { status: 500 });

  const site = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;
  try {
    const data = await paystack<{ authorization_url: string }>("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        email: user.email,
        amount: Number(vault.amount_kobo),
        currency: "NGN",
        reference,
        callback_url: `${site}/api/paystack/callback`,
        metadata: { vault_id: vault.id, user_id: user.id },
      }),
    });
    return NextResponse.json({ url: data.authorization_url });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
