"use client";

import { useCallback, useEffect, useState } from "react";
import StatusBadge from "@/components/StatusBadge";
import { getSupabase } from "@/lib/supabase/client";
import { dateTime, naira, type Profile, type Vault } from "@/lib/format";

type Row = Vault & { profiles: Pick<Profile, "full_name" | "email" | "phone" | "bank_name" | "account_number" | "account_name"> | null };
type Tab = "transfers" | "withdrawals" | "all";

export default function AdminPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [tab, setTab] = useState<Tab>("transfers");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await getSupabase()
      .from("vaults")
      .select("*, profiles(full_name, email, phone, bank_name, account_number, account_name)")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) setMsg(error.message);
    setRows((data ?? []) as Row[]);
  }, []);

  useEffect(() => {
    (async () => {
      const supabase = getSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return setAllowed(false);
      const { data } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
      setAllowed(!!data?.is_admin);
      if (data?.is_admin) load();
    })();
  }, [load]);

  const update = async (id: string, patch: Partial<Vault>, note: string) => {
    const { error } = await getSupabase().from("vaults").update(patch).eq("id", id);
    setMsg(error ? error.message : note);
    load();
  };

  const viewReceipt = async (path: string) => {
    const { data, error } = await getSupabase().storage.from("receipts").createSignedUrl(path, 120);
    if (error) return setMsg(error.message);
    window.open(data.signedUrl, "_blank", "noopener");
  };

  if (allowed === null) return <p className="text-muted">Checking access…</p>;
  if (!allowed) return <p className="card">You don&apos;t have admin access.</p>;

  const transfers = rows.filter((r) => r.status === "pending" && r.payment_method === "bank_transfer");
  const withdrawals = rows.filter((r) => r.status === "withdrawal_requested");
  const locked = rows.filter((r) => r.status === "locked" || r.status === "withdrawal_requested");
  const fees = rows.filter((r) => r.status === "withdrawn").reduce((s, r) => s + Number(r.fee_kobo), 0);
  const list = tab === "transfers" ? transfers : tab === "withdrawals" ? withdrawals : rows;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Admin</h1>
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ["Money held", naira(locked.reduce((s, r) => s + Number(r.amount_kobo), 0))],
          ["Fees earned", naira(fees)],
          ["Transfers to confirm", String(transfers.length)],
          ["Withdrawals to pay", String(withdrawals.length)],
        ].map(([k, v]) => (
          <div key={k} className="card"><p className="text-xs text-muted">{k}</p><p className="text-xl font-bold text-gold">{v}</p></div>
        ))}
      </div>

      <div className="flex gap-2">
        {([["transfers", "Bank transfers"], ["withdrawals", "Withdrawals"], ["all", "All vaults"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`rounded-xl px-4 py-2 text-sm font-medium ${tab === k ? "bg-gold text-ink" : "border border-line"}`}>{l}</button>
        ))}
      </div>
      {msg && <p className="rounded-lg bg-panel-2 p-3 text-sm">{msg}</p>}

      <div className="space-y-3">
        {list.length === 0 && <p className="card text-muted">Nothing here.</p>}
        {list.map((r) => (
          <div key={r.id} className="card space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{r.profiles?.full_name ?? "—"} <span className="text-sm text-muted">· {r.profiles?.email}</span></p>
                <p className="text-xs text-muted">
                  Ref KS-{r.id.slice(0, 8).toUpperCase()} · Created {dateTime(r.created_at)} · Matures {dateTime(r.maturity_date)}
                </p>
              </div>
              <StatusBadge status={r.status} />
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <span>Amount <b>{naira(r.amount_kobo)}</b></span>
              <span>Fee <b>{naira(r.fee_kobo)}</b></span>
              <span>Pay out <b className="text-ok">{naira(r.amount_kobo - r.fee_kobo)}</b></span>
              <span className="text-muted">{r.payment_method === "paystack" ? "Paystack" : "Bank transfer"}</span>
            </div>

            {r.status === "withdrawal_requested" && (
              <div className="rounded-xl bg-ink p-3 text-sm">
                Send to: <b>{r.profiles?.account_name}</b> · {r.profiles?.bank_name} · <span className="font-mono text-gold">{r.profiles?.account_number}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {r.receipt_path && <button onClick={() => viewReceipt(r.receipt_path!)} className="btn-ghost px-3 py-2 text-sm">View receipt</button>}
              {r.status === "pending" && r.payment_method === "bank_transfer" && (
                <>
                  <button onClick={() => update(r.id, { status: "locked", locked_at: new Date().toISOString() }, "Vault locked.")}
                    className="btn-gold px-3 py-2 text-sm">Confirm transfer and lock</button>
                  <button onClick={() => confirm("Reject this vault?") && update(r.id, { status: "rejected" }, "Vault rejected.")}
                    className="btn-ghost px-3 py-2 text-sm">Reject</button>
                </>
              )}
              {r.status === "withdrawal_requested" && (
                <button onClick={() => confirm("Have you sent the money?") && update(r.id, { status: "withdrawn", withdrawn_at: new Date().toISOString() }, "Marked as paid.")}
                  className="btn-gold px-3 py-2 text-sm">Mark as paid</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
