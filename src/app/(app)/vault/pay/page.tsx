"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { dateTime, naira, type Vault } from "@/lib/format";

const BANK = {
  name: process.env.NEXT_PUBLIC_BANK_NAME || "Your Bank",
  number: process.env.NEXT_PUBLIC_BANK_ACCOUNT_NUMBER || "0000000000",
  accountName: process.env.NEXT_PUBLIC_BANK_ACCOUNT_NAME || "KASH-SAVE",
};

function PayPageInner() {
  const [vault, setVault] = useState<Vault | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<"idle" | "uploading" | "done">("idle");
  const [error, setError] = useState("");
  const id = useSearchParams().get("id");

  useEffect(() => {
    if (!id) return;
    getSupabase().from("vaults").select("*").eq("id", id).single().then(({ data, error }) => {
      if (error || !data) setError("Vault not found.");
      else {
        setVault(data as Vault);
        if ((data as Vault).receipt_path) setState("done");
      }
    });
  }, [id]);

  const payWithPaystack = async () => {
    if (!vault) return;
    setError("");
    const res = await fetch("/api/paystack/initialize", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vaultId: vault.id }),
    });
    const json = await res.json();
    if (!res.ok) return setError(json.error);
    window.location.assign(json.url);
  };

  const upload = async () => {
    if (!vault || !file) return;
    setState("uploading");
    setError("");
    const supabase = getSupabase();
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${vault.user_id}/${vault.id}.${ext}`;
    const up = await supabase.storage.from("receipts").upload(path, file, { upsert: false });
    if (up.error) { setState("idle"); return setError(up.error.message); }
    const { error } = await supabase.rpc("attach_receipt", { p_vault: vault.id, p_path: path });
    if (error) { setState("idle"); return setError(error.message); }
    setState("done");
  };

  if (!id) return <p className="text-bad">No vault selected.</p>;
  if (error && !vault) return <p className="text-bad">{error}</p>;
  if (!vault) return <p className="text-muted">Loading…</p>;

  if (vault.status !== "pending") {
    return (
      <div className="card mx-auto max-w-md text-center">
        <p>This vault is already funded.</p>
        <Link href="/dashboard" className="btn-gold mt-4">Back to vaults</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="card">
        <h2 className="mb-1 text-lg font-semibold">Fund your vault</h2>
        <p className="text-sm text-muted">Matures {dateTime(vault.maturity_date)}</p>
        <p className="mt-4 text-3xl font-bold text-gold">{naira(vault.amount_kobo)}</p>
      </div>

      {vault.payment_method === "paystack" ? (
        <div className="card space-y-3">
          <p className="text-sm text-muted">This vault hasn&apos;t been paid for yet.</p>
          <button onClick={payWithPaystack} className="btn-gold w-full">Pay with Paystack</button>
        </div>
      ) : (
        <div className="card space-y-4">
          <h2 className="font-semibold">1. Transfer exactly {naira(vault.amount_kobo)} to:</h2>
          <div className="space-y-1 rounded-xl bg-ink p-4">
            <p><span className="text-muted">Bank:</span> {BANK.name}</p>
            <p><span className="text-muted">Account number:</span> <span className="font-mono text-lg text-gold">{BANK.number}</span></p>
            <p><span className="text-muted">Account name:</span> {BANK.accountName}</p>
            <p><span className="text-muted">Narration:</span> <span className="font-mono">KS-{vault.id.slice(0, 8).toUpperCase()}</span></p>
          </div>
          <h2 className="font-semibold">2. Upload your transfer receipt</h2>
          {state === "done" ? (
            <p className="rounded-lg bg-ok/10 p-3 text-sm text-ok">
              Receipt received. We&apos;ll lock your vault as soon as we confirm the transfer.
            </p>
          ) : (
            <>
              <input type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="input file:mr-3 file:rounded-lg file:border-0 file:bg-gold file:px-3 file:py-1 file:font-semibold file:text-ink" />
              <button onClick={upload} disabled={!file || state === "uploading"} className="btn-gold w-full">
                {state === "uploading" ? "Uploading…" : "I've paid. Submit receipt"}
              </button>
            </>
          )}
        </div>
      )}
      {error && <p className="rounded-lg bg-bad/10 p-3 text-sm text-bad">{error}</p>}
      <Link href="/dashboard" className="btn-ghost">Back to vaults</Link>
    </div>
  );
}

export default function PayPage() {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <PayPageInner />
    </Suspense>
  );
}
