"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import Countdown, { useNow } from "@/components/Countdown";
import StatusBadge from "@/components/StatusBadge";
import VaultDoor from "@/components/VaultDoor";
import { getSupabase } from "@/lib/supabase/client";
import { dateTime, naira, type Profile, type Vault } from "@/lib/format";

const PAYMENT_MSG: Record<string, { ok: boolean; text: string }> = {
  locked: { ok: true, text: "Payment confirmed. Your vault is now locked." },
  already: { ok: true, text: "Payment already confirmed." },
  failed: { ok: false, text: "We couldn't confirm that payment. If you were debited, contact support." },
};

function DashboardInner() {
  const now = useNow(1000);
  const [vaults, setVaults] = useState<Vault[] | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const router = useRouter();
  const payment = useSearchParams().get("payment");
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(
    payment && PAYMENT_MSG[payment] ? PAYMENT_MSG[payment] : null,
  );
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = getSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [{ data: v }, { data: p }] = await Promise.all([
      supabase.from("vaults").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").eq("id", user.id).single(),
    ]);
    setVaults((v ?? []) as Vault[]);
    setProfile(p as Profile);
  }, []);

  useEffect(() => {
    if (payment) window.history.replaceState(null, "", "/dashboard");
    // load() only sets state after awaiting Supabase
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load, payment]);

  const withdraw = async (v: Vault) => {
    if (!profile?.account_number) {
      setBanner({ ok: false, text: "Add your bank account on your profile before withdrawing." });
      return;
    }
    if (!confirm(`Withdraw ${naira(v.amount_kobo - v.fee_kobo)} to ${profile.bank_name} ${profile.account_number}?`)) return;
    setBusy(v.id);
    const { error } = await getSupabase().rpc("request_withdrawal", { p_vault: v.id });
    setBusy(null);
    setBanner(error ? { ok: false, text: error.message } : { ok: true, text: "Withdrawal requested. You'll be paid shortly." });
    load();
  };

  if (!vaults) return <p className="text-muted">Loading your vaults…</p>;

  const active = vaults.filter((v) => v.status === "locked" || v.status === "withdrawal_requested");
  const totalLocked = active.reduce((s, v) => s + Number(v.amount_kobo), 0);
  const nextMaturity = vaults
    .filter((v) => v.status === "locked" && new Date(v.maturity_date).getTime() > now)
    .sort((a, b) => a.maturity_date.localeCompare(b.maturity_date))[0];

  return (
    <div className="space-y-6">
      {banner && (
        <div className={`rounded-xl p-4 text-sm ${banner.ok ? "bg-ok/10 text-ok" : "bg-bad/10 text-bad"}`}>
          {banner.text}
        </div>
      )}

      {profile && !profile.account_number && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-warn/50">
          <p className="text-sm">Add your bank account so we know where to send your money at maturity.</p>
          <Link href="/profile" className="btn-ghost px-4 py-2 text-sm">Add bank account</Link>
        </div>
      )}

      <section className="card grid items-center gap-6 sm:grid-cols-[auto_1fr]">
        <VaultDoor size={150} open={active.length > 0} label="Open a new vault" onClick={() => router.push("/vault/new")} />
        <div className="space-y-3">
          <p className="text-sm text-muted">Hello{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}. Total locked</p>
          <p className="text-4xl font-bold text-gold">{naira(totalLocked)}</p>
          <p className="text-sm text-muted">
            {nextMaturity ? <>Next maturity in <Countdown to={nextMaturity.maturity_date} /></> : "No vaults counting down."}
          </p>
          <Link href="/vault/new" className="btn-gold">+ New vault</Link>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Your vaults</h2>
        {vaults.length === 0 && <p className="card text-muted">You haven&apos;t opened any vaults yet.</p>}
        {vaults.map((v) => {
          const matured = new Date(v.maturity_date).getTime() <= now;
          return (
            <div key={v.id} className="card flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xl font-bold">{naira(v.amount_kobo)}</span>
                  <StatusBadge status={v.status} />
                </div>
                <p className="text-xs text-muted">
                  You get {naira(v.amount_kobo - v.fee_kobo)} · Matures {dateTime(v.maturity_date)} ·{" "}
                  {v.payment_method === "paystack" ? "Paystack" : "Bank transfer"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {v.status === "locked" && !matured && (
                  <div className="text-right text-sm">
                    <div className="text-xs text-muted">Unlocks in</div>
                    <Countdown to={v.maturity_date} />
                  </div>
                )}
                {v.status === "locked" && (
                  <button onClick={() => withdraw(v)} disabled={!matured || busy === v.id}
                    className="btn-gold px-4 py-2 text-sm" title={matured ? "" : "Available at maturity"}>
                    {busy === v.id ? "…" : matured ? "Withdraw" : "🔒 Locked"}
                  </button>
                )}
                {v.status === "pending" && (
                  <Link href={`/vault/pay?id=${v.id}`} className="btn-ghost px-4 py-2 text-sm">
                    {v.payment_method === "paystack" ? "Pay now" : v.receipt_path ? "Awaiting confirmation" : "Upload receipt"}
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}

export default function Dashboard() {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <DashboardInner />
    </Suspense>
  );
}
