"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import type { Profile } from "@/lib/format";

const BANKS = [
  "Access Bank", "Citibank", "Ecobank", "Fidelity Bank", "First Bank", "FCMB", "Globus Bank",
  "GTBank", "Heritage Bank", "Jaiz Bank", "Keystone Bank", "Kuda", "Moniepoint", "OPay",
  "PalmPay", "Polaris Bank", "Providus Bank", "Stanbic IBTC", "Standard Chartered", "Sterling Bank",
  "SunTrust Bank", "Titan Trust Bank", "Union Bank", "UBA", "Unity Bank", "Wema Bank", "Zenith Bank",
];

function ProfilePageInner() {
  const [p, setP] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const welcome = useSearchParams().has("welcome");

  useEffect(() => {
    (async () => {
      const supabase = getSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      setP(data as Profile);
    })();
  }, []);

  if (!p) return <p className="text-muted">Loading…</p>;

  const set = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: e.target.value });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (p.account_number && !/^\d{10}$/.test(p.account_number)) {
      return setMsg({ ok: false, text: "Account number must be 10 digits." });
    }
    setSaving(true);
    const { error } = await getSupabase()
      .from("profiles")
      .update({
        full_name: p.full_name, phone: p.phone,
        bank_name: p.bank_name, account_number: p.account_number, account_name: p.account_name,
      })
      .eq("id", p.id);
    setSaving(false);
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: "Saved." });
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      {welcome && (
        <div className="card border-gold/50">
          <p className="font-semibold text-gold">Welcome to KASH-SAVE!</p>
          <p className="text-sm text-muted">Add the bank account your money should return to, then open your first vault.</p>
        </div>
      )}
      <form onSubmit={save} className="card space-y-4">
        <h1 className="text-2xl font-bold">Your profile</h1>
        <p className="text-sm text-muted">{p.email}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="fn">Full name</label>
            <input id="fn" className="input" value={p.full_name ?? ""} onChange={set("full_name")} />
          </div>
          <div>
            <label className="label" htmlFor="ph">Phone</label>
            <input id="ph" className="input" value={p.phone ?? ""} onChange={set("phone")} />
          </div>
        </div>

        <h2 className="pt-2 font-semibold">Withdrawal bank account</h2>
        <div>
          <label className="label" htmlFor="bank">Bank</label>
          <input id="bank" list="banks" className="input" value={p.bank_name ?? ""} onChange={set("bank_name")} placeholder="Start typing…" />
          <datalist id="banks">{BANKS.map((b) => <option key={b} value={b} />)}</datalist>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="acct">Account number</label>
            <input id="acct" inputMode="numeric" maxLength={10} className="input" value={p.account_number ?? ""} onChange={set("account_number")} />
          </div>
          <div>
            <label className="label" htmlFor="acctname">Account name</label>
            <input id="acctname" className="input" value={p.account_name ?? ""} onChange={set("account_name")} />
          </div>
        </div>
        {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-ok/10 text-ok" : "bg-bad/10 text-bad"}`}>{msg.text}</p>}
        <div className="flex flex-wrap gap-3">
          <button className="btn-gold" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
          <Link href="/vault/new" className="btn-ghost">Open a vault</Link>
        </div>
      </form>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <ProfilePageInner />
    </Suspense>
  );
}
