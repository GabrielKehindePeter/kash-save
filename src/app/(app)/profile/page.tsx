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

  const initials = (p.full_name || p.email || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const checklist = [
    { done: !!p.full_name && !!p.phone, text: "Personal details added" },
    { done: !!p.bank_name && /^\d{10}$/.test(p.account_number ?? "") && !!p.account_name, text: "Payout bank account added" },
  ];
  const complete = checklist.every((c) => c.done);

  return (
    <div className="space-y-6">
      {welcome && (
        <div className="card border-gold/50">
          <p className="font-semibold text-gold">Welcome to KASH-SAVE!</p>
          <p className="text-sm text-muted">Add the bank account your money should return to, then open your first vault.</p>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Overview */}
        <aside className="space-y-6 lg:sticky lg:top-24">
          <div className="card p-6 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gold/15 text-xl font-semibold text-gold">{initials}</span>
            <p className="mt-3 font-semibold">{p.full_name || "Your name"}</p>
            <p className="truncate text-sm text-muted">{p.email}</p>
            {p.phone && <p className="text-sm text-muted">{p.phone}</p>}
          </div>

          {/* Payout account preview */}
          <div className="relative overflow-hidden rounded-2xl border border-gold/30 bg-gradient-to-br from-[#2a2410] via-panel to-panel p-6 shadow-xl shadow-black/20">
            <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-gold/15 blur-2xl" aria-hidden />
            <p className="text-xs font-medium tracking-wide text-muted uppercase">Payouts go to</p>
            <p className="mt-3 text-lg font-semibold">{p.bank_name || "No bank yet"}</p>
            <p className="mt-1 font-mono text-xl tracking-widest">
              {p.account_number ? p.account_number.replace(/(\d{3})(\d{3})(\d{0,4})/, "$1 $2 $3") : "••• ••• ••••"}
            </p>
            <p className="mt-3 text-sm text-muted">{p.account_name || "Account name"}</p>
          </div>

          <div className="card p-5">
            <p className="mb-3 text-sm font-semibold">{complete ? "You're all set" : "Finish setting up"}</p>
            <ul className="space-y-2">
              {checklist.map((c) => (
                <li key={c.text} className="flex items-center gap-2 text-sm">
                  <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold ${c.done ? "bg-ok/20 text-ok" : "border border-line text-muted"}`} aria-hidden>
                    {c.done ? "✓" : ""}
                  </span>
                  <span className={c.done ? "" : "text-muted"}>{c.text}</span>
                  <span className="sr-only">{c.done ? "(done)" : "(to do)"}</span>
                </li>
              ))}
            </ul>
            {complete && <Link href="/vault/new" className="btn-gold mt-4 w-full py-2 text-sm">Open a vault</Link>}
          </div>
        </aside>

        {/* Edit forms */}
        <form onSubmit={save} className="space-y-6">
          <section className="card p-6">
            <h2 className="font-semibold">Personal details</h2>
            <p className="mb-5 text-xs text-muted">How we know you and reach you.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="fn">Full name</label>
                <input id="fn" autoComplete="name" className="input" value={p.full_name ?? ""} onChange={set("full_name")} />
              </div>
              <div>
                <label className="label" htmlFor="ph">Phone</label>
                <input id="ph" type="tel" autoComplete="tel" className="input" value={p.phone ?? ""} onChange={set("phone")} />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="em">Email</label>
                <input id="em" className="input cursor-not-allowed opacity-60" value={p.email ?? ""} readOnly aria-describedby="em-hint" />
                <p id="em-hint" className="mt-1.5 text-xs text-muted">Your sign-in email can&apos;t be changed here.</p>
              </div>
            </div>
          </section>

          <section className="card p-6">
            <h2 className="font-semibold">Withdrawal bank account</h2>
            <p className="mb-5 text-xs text-muted">When a vault matures, the money is paid only to this account. Double-check the details.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="bank">Bank</label>
                <input id="bank" list="banks" className="input" value={p.bank_name ?? ""} onChange={set("bank_name")} placeholder="Start typing…" />
                <datalist id="banks">{BANKS.map((b) => <option key={b} value={b} />)}</datalist>
              </div>
              <div>
                <label className="label" htmlFor="acct">Account number</label>
                <input id="acct" inputMode="numeric" maxLength={10} className="input font-mono tracking-wider" value={p.account_number ?? ""} onChange={set("account_number")} />
              </div>
              <div>
                <label className="label" htmlFor="acctname">Account name</label>
                <input id="acctname" className="input" value={p.account_name ?? ""} onChange={set("account_name")} />
              </div>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {msg && <p role="status" className={`mr-auto rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-ok/10 text-ok" : "bg-bad/10 text-bad"}`}>{msg.text}</p>}
            <button className="btn-gold" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
          </div>
        </form>
      </div>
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
