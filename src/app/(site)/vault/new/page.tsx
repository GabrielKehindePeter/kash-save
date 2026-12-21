"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useNow } from "@/components/Countdown";
import { getSupabase } from "@/lib/supabase/client";
import { dateTime, naira } from "@/lib/format";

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
    if (!agree) return setError("Please confirm you understand the money stays locked until maturity.");

    setLoading(true);
    const { data, error } = await getSupabase()
      .from("vaults")
      .insert({ amount_kobo: kobo, maturity_date: finalMaturity.toISOString(), payment_method: method })
      .select("id")
      .single();
    if (error || !data) {
      setLoading(false);
      return setError(error?.message ?? "Could not create the vault.");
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

  return (
    <div className="mx-auto max-w-xl">
      <form onSubmit={submit} className="card space-y-5">
        <h1 className="text-2xl font-bold">Open a new vault</h1>

        <div>
          <label className="label" htmlFor="amount">Amount to lock (₦)</label>
          <input id="amount" inputMode="decimal" className="input text-2xl font-semibold" placeholder="500,000"
            value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))} />
        </div>

        <div>
          <span className="label">Lock it for</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PERIODS.map((p) => (
              <button type="button" key={p.hours} onClick={() => setHours(p.hours)}
                className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${hours === p.hours ? "border-gold bg-gold/15 text-gold" : "border-line hover:border-gold/60"}`}>
                {p.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setHours("custom")}
            className={`mt-2 w-full rounded-xl border px-3 py-2 text-sm font-medium ${hours === "custom" ? "border-gold bg-gold/15 text-gold" : "border-line hover:border-gold/60"}`}>
            Pick a specific date and time
          </button>
          {hours === "custom" && (
            <input type="datetime-local" className="input mt-2" value={custom} onChange={(e) => setCustom(e.target.value)} />
          )}
        </div>

        <div>
          <span className="label">Pay with</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {([
              ["paystack", "Paystack", "Card, bank, USSD or transfer. Locks instantly."],
              ["bank_transfer", "Direct bank transfer", "Send to our account and upload your receipt."],
            ] as const).map(([v, t, d]) => (
              <button type="button" key={v} onClick={() => setMethod(v)}
                className={`rounded-xl border p-3 text-left transition ${method === v ? "border-gold bg-gold/10" : "border-line hover:border-gold/60"}`}>
                <div className="font-semibold">{t}</div>
                <div className="text-xs text-muted">{d}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-ink p-4 text-sm">
          <div className="flex justify-between py-1"><span className="text-muted">You lock</span><span>{naira(kobo)}</span></div>
          <div className="flex justify-between py-1"><span className="text-muted">Security fee (1%)</span><span>− {naira(fee)}</span></div>
          <div className="flex justify-between border-t border-line pt-2 font-semibold"><span>You get back</span><span className="text-ok">{naira(kobo - fee)}</span></div>
          <div className="flex justify-between pt-2 text-muted"><span>Available from</span><span>{maturity && !isNaN(maturity.getTime()) ? dateTime(maturity.toISOString()) : "—"}</span></div>
        </div>

        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-[#e8b84a]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>I understand this money <b>cannot be withdrawn early</b>. It will only be available after the maturity date.</span>
        </label>

        {error && <p className="rounded-lg bg-bad/10 p-3 text-sm text-bad">{error}</p>}
        <button className="btn-gold w-full" disabled={loading}>
          {loading ? "Please wait…" : method === "paystack" ? "Continue to Paystack" : "Continue"}
        </button>
      </form>
    </div>
  );
}
