"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useNow } from "@/components/Countdown";
import { PROFILE_UPDATED_EVENT } from "@/lib/avatar";
import { BANKS, isValidAccountNumber, maskAccount, type BankAccount } from "@/lib/banks";
import { getSupabase } from "@/lib/supabase/client";
import { dateTime, naira, type Profile } from "@/lib/format";

const PERIODS = [
  { label: "6 hours", hours: 6 },
  { label: "12 hours", hours: 12 },
  { label: "24 hours", hours: 24 },
  { label: "2 days", hours: 48 },
  { label: "3 days", hours: 72 },
  { label: "1 week", hours: 168 },
  { label: "2 weeks", hours: 336 },
  { label: "1 month", hours: 720 },
];

const MIN_NAIRA = 1000;
const QUICK_AMOUNTS = [5_000, 10_000, 50_000, 100_000, 250_000];
const nowMs = () => Date.now();

export default function NewVaultPage() {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [hours, setHours] = useState<number | "custom">(24);
  const [custom, setCustom] = useState("");
  const [method, setMethod] = useState<"paystack" | "bank_transfer">("paystack");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Settlement account: where this vault is paid on maturity.
  const [profile, setProfile] = useState<Profile | null>(null);
  const [payoutChoice, setPayoutChoice] = useState<"profile" | "other" | null>(null);
  const [other, setOther] = useState<BankAccount>({ bank_name: "", account_number: "", account_name: "" });
  const [saveDefault, setSaveDefault] = useState<boolean | null>(null);

  useEffect(() => {
    (async () => {
      const supabase = getSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      setProfile(data as Profile);
    })();
  }, []);

  const saved: BankAccount | null =
    profile?.bank_name && profile.account_name && isValidAccountNumber(profile.account_number)
      ? { bank_name: profile.bank_name, account_number: profile.account_number!, account_name: profile.account_name }
      : null;
  // Until the user picks, use the saved account if there is one.
  const payoutMode = payoutChoice ?? (saved ? "profile" : "other");
  // Offer to keep a new account as the default; ticked by default when none is saved yet.
  const keepAsDefault = saveDefault ?? !saved;
  const payout: BankAccount | null = payoutMode === "profile" ? saved : other;
  const setOtherField = (k: keyof BankAccount) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setOther({ ...other, [k]: k === "account_number" ? e.target.value.replace(/\D/g, "").slice(0, 10) : e.target.value });

  const now = useNow(30_000);
  const kobo = Math.round(Number(amount.replace(/,/g, "")) * 100) || 0;
  const fee = Math.floor(kobo / 100);

  const maturity = useMemo(() => {
    if (hours === "custom") return custom ? new Date(custom) : null;
    return new Date(now + hours * 3600_000);
  }, [hours, custom, now]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (kobo < MIN_NAIRA * 100) return setError(`The minimum is ${naira(MIN_NAIRA * 100)}.`);
    const finalMaturity = hours === "custom" ? maturity : new Date(nowMs() + hours * 3600_000);
    if (!finalMaturity || isNaN(finalMaturity.getTime()) || finalMaturity.getTime() <= nowMs() + 30 * 60_000)
      return setError("Pick a maturity date at least 30 minutes from now.");
    const to = payout && { bank_name: payout.bank_name.trim(), account_number: payout.account_number, account_name: payout.account_name.trim() };
    if (!to || !to.bank_name || !to.account_name || !isValidAccountNumber(to.account_number))
      return setError("Add the bank account this vault should be paid to: bank, 10-digit account number and account name.");
    if (!agree) return setError("Please confirm you understand the money stays locked until maturity.");

    setLoading(true);
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("vaults")
      .insert({
        amount_kobo: kobo,
        maturity_date: finalMaturity.toISOString(),
        payment_method: method,
        settlement_bank_name: to.bank_name,
        settlement_account_number: to.account_number,
        settlement_account_name: to.account_name,
      })
      .select("id")
      .single();
    if (error || !data) {
      setLoading(false);
      if (error?.message.includes("settlement_"))
        return setError("The database needs an update before vaults can be created. Ask the admin to run migration 002_settlement_accounts.sql.");
      return setError(error?.message ?? "Could not create the vault.");
    }

    if (payoutMode === "other" && keepAsDefault && profile) {
      const { error: saveErr } = await supabase.from("profiles").update(to).eq("id", profile.id);
      if (!saveErr) window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
    }

    if (method === "paystack") {
      const res = await fetch("/api/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vaultId: data.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLoading(false);
        return setError(json.error ?? "Could not start Paystack payment.");
      }
      window.location.assign(json.url);
      return;
    }
    router.push(`/vault/pay?id=${data.id}`);
  };

  const validMaturity = maturity && !isNaN(maturity.getTime()) ? maturity : null;
  const lockLabel = hours === "custom" ? "Custom date" : PERIODS.find((p) => p.hours === hours)?.label;

  return (
    <form onSubmit={submit} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        <Step n={1} title="How much do you want to lock?" hint={`Minimum ${naira(MIN_NAIRA * 100)}`}>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-2xl font-semibold text-muted">₦</span>
            <input id="amount" aria-label="Amount to lock in naira" inputMode="decimal" className="input py-4 pl-11 text-3xl font-semibold" placeholder="500,000"
              value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_AMOUNTS.map((a) => (
              <button type="button" key={a} onClick={() => setAmount(a.toLocaleString("en-NG"))}
                className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-muted transition hover:border-gold/60 hover:text-[#e8ecf5]">
                {naira(a * 100).replace(/\.00$/, "")}
              </button>
            ))}
          </div>
        </Step>

        <Step n={2} title="How long should it stay locked?" hint="Nobody can withdraw it before this time, not even you">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PERIODS.map((p) => (
              <button type="button" key={p.hours} onClick={() => setHours(p.hours)} aria-pressed={hours === p.hours}
                className={`rounded-xl border px-3 py-3 text-sm font-medium transition ${hours === p.hours ? "border-gold bg-gold/15 text-gold" : "border-line hover:border-gold/60"}`}>
                {p.label}
              </button>
            ))}
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-[auto_1fr]">
            <button type="button" onClick={() => setHours("custom")} aria-pressed={hours === "custom"}
              className={`rounded-xl border px-4 py-3 text-sm font-medium transition ${hours === "custom" ? "border-gold bg-gold/15 text-gold" : "border-line hover:border-gold/60"}`}>
              Pick a specific date and time
            </button>
            {hours === "custom" && (
              <input type="datetime-local" aria-label="Custom maturity date and time" className="input" value={custom} onChange={(e) => setCustom(e.target.value)} />
            )}
          </div>
        </Step>

        <Step n={3} title="How will you pay?">
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ["paystack", "Paystack", "Card, bank, USSD or transfer. Locks instantly.", "M3 7h18v10H3zM3 11h18M7 15h3"],
              ["bank_transfer", "Direct bank transfer", "Send to our account and upload your receipt.", "M3 10l9-6 9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18"],
            ] as const).map(([v, t, d, icon]) => (
              <button type="button" key={v} onClick={() => setMethod(v)} aria-pressed={method === v}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${method === v ? "border-gold bg-gold/10" : "border-line hover:border-gold/60"}`}>
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${method === v ? "bg-gold/20 text-gold" : "bg-panel-2 text-muted"}`}>
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={icon} /></svg>
                </span>
                <span>
                  <span className="block font-semibold">{t}</span>
                  <span className="block text-xs text-muted">{d}</span>
                </span>
              </button>
            ))}
          </div>
        </Step>
        <Step n={4} title="Where should we send it?" hint="Your settlement account. On maturity, the money is paid here.">
          {saved && (
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                ["profile", "My saved account", maskAccount(saved)],
                ["other", "A different account", "Enter another bank account for this vault"],
              ] as const).map(([v, t, d]) => (
                <button type="button" key={v} onClick={() => setPayoutChoice(v)} aria-pressed={payoutMode === v}
                  className={`rounded-xl border p-4 text-left transition ${payoutMode === v ? "border-gold bg-gold/10" : "border-line hover:border-gold/60"}`}>
                  <span className="block font-semibold">{t}</span>
                  <span className="block text-xs text-muted">{d}</span>
                  {v === "profile" && <span className="mt-1 block text-xs text-muted">{saved.account_name}</span>}
                </button>
              ))}
            </div>
          )}

          {payoutMode === "other" && (
            <div className={`grid gap-4 sm:grid-cols-2 ${saved ? "mt-4" : ""}`}>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="s-bank">Bank</label>
                <input id="s-bank" list="s-banks" className="input" value={other.bank_name} onChange={setOtherField("bank_name")} placeholder="Start typing…" autoComplete="off" />
                <datalist id="s-banks">{BANKS.map((b) => <option key={b} value={b} />)}</datalist>
              </div>
              <div>
                <label className="label" htmlFor="s-acct">Account number</label>
                <input id="s-acct" inputMode="numeric" maxLength={10} className="input font-mono tracking-wider" value={other.account_number} onChange={setOtherField("account_number")} placeholder="10 digits" />
              </div>
              <div>
                <label className="label" htmlFor="s-name">Account name</label>
                <input id="s-name" className="input" value={other.account_name} onChange={setOtherField("account_name")} placeholder="As shown by your bank" />
              </div>
              <label className="flex items-center gap-3 text-sm sm:col-span-2">
                <input type="checkbox" className="h-4 w-4 accent-[#e8b84a]" checked={keepAsDefault} onChange={(e) => setSaveDefault(e.target.checked)} />
                {saved ? "Also make this my default payout account" : "Save this as my default payout account"}
              </label>
            </div>
          )}
          <p className="mt-3 text-xs text-muted">Check every digit. This account can&apos;t be changed after the vault is created.</p>
        </Step>
      </div>

      {/* Summary */}
      <aside className="card space-y-5 p-6 lg:sticky lg:top-24">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted uppercase">You get back</p>
          <p className="mt-1 text-4xl font-semibold tracking-tight text-ok">{naira(kobo - fee)}</p>
        </div>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-muted">You lock</dt><dd className="tabular-nums">{naira(kobo)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted">Security fee (1%)</dt><dd className="tabular-nums">− {naira(fee)}</dd></div>
          <div className="flex justify-between gap-3 border-t border-line pt-2"><dt className="text-muted">Lock period</dt><dd>{lockLabel}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted">Available from</dt><dd className="text-right">{validMaturity ? dateTime(validMaturity.toISOString()) : "—"}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted">Pay with</dt><dd>{method === "paystack" ? "Paystack" : "Bank transfer"}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted">Paid to</dt>
            <dd className="text-right">{payout && isValidAccountNumber(payout.account_number) && payout.bank_name ? maskAccount(payout) : "—"}</dd></div>
        </dl>

        <label className="flex items-start gap-3 rounded-xl border border-line bg-ink/50 p-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#e8b84a]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>I understand this money <b>cannot be withdrawn early</b>. It will only be available after the maturity date.</span>
        </label>

        {error && <p role="alert" className="rounded-lg bg-bad/10 p-3 text-sm text-bad">{error}</p>}
        <button className="btn-gold w-full" disabled={loading}>
          {loading ? "Please wait…" : method === "paystack" ? "Continue to Paystack" : "Continue"}
        </button>
      </aside>
    </form>
  );
}

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gold text-sm font-bold text-ink">{n}</span>
        <div>
          <h2 className="font-semibold">{title}</h2>
          {hint && <p className="text-xs text-muted">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}
