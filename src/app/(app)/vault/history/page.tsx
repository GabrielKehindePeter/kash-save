"use client";

import Link from "next/link";
import { useState } from "react";
import { useNow } from "@/components/Countdown";
import VaultTable from "@/components/VaultTable";
import { naira, type Vault } from "@/lib/format";
import { useVaults } from "@/lib/useVaults";
import { category, ms, net, plural, type VaultFilter } from "@/lib/vaults";

const PAGE_SIZE = 10;
const DAY = 86_400_000;

type Range = "all" | "7" | "30" | "90" | "365";
type Sort = "newest" | "oldest" | "maturity" | "amount_desc" | "amount_asc";

const RANGES: { id: Range; label: string }[] = [
  { id: "all", label: "All time" },
  { id: "7", label: "Last 7 days" },
  { id: "30", label: "Last 30 days" },
  { id: "90", label: "Last 90 days" },
  { id: "365", label: "Last 12 months" },
];

const FILTERS: { id: VaultFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "ready", label: "Ready" },
  { id: "pending", label: "Pending" },
  { id: "closed", label: "Closed" },
];

const SORTS: Record<Sort, { label: string; cmp: (a: Vault, b: Vault) => number }> = {
  newest: { label: "Newest first", cmp: (a, b) => b.created_at.localeCompare(a.created_at) },
  oldest: { label: "Oldest first", cmp: (a, b) => a.created_at.localeCompare(b.created_at) },
  maturity: { label: "Maturity date (soonest)", cmp: (a, b) => a.maturity_date.localeCompare(b.maturity_date) },
  amount_desc: { label: "Amount (highest)", cmp: (a, b) => Number(b.amount_kobo) - Number(a.amount_kobo) },
  amount_asc: { label: "Amount (lowest)", cmp: (a, b) => Number(a.amount_kobo) - Number(b.amount_kobo) },
};

const STATUS_TEXT: Record<Vault["status"], string> = {
  pending: "Awaiting payment",
  locked: "Locked",
  withdrawal_requested: "Withdrawal requested",
  withdrawn: "Paid out",
  rejected: "Rejected",
};

function exportCsv(rows: Vault[]) {
  const cell = (v: string | number | null) => {
    const s = v === null ? "" : String(v);
    // Quote every cell; neutralise spreadsheet formula injection.
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  const header = ["Created", "Amount (NGN)", "Fee (NGN)", "You receive (NGN)", "Status", "Payment method", "Matures", "Locked at", "Withdrawn at", "Reference"];
  const lines = rows.map((v) => [
    v.created_at,
    (Number(v.amount_kobo) / 100).toFixed(2),
    (Number(v.fee_kobo) / 100).toFixed(2),
    (net(v) / 100).toFixed(2),
    STATUS_TEXT[v.status],
    v.payment_method === "paystack" ? "Paystack" : "Bank transfer",
    v.maturity_date,
    v.locked_at,
    v.withdrawn_at,
    v.payment_reference,
  ].map(cell).join(","));
  const blob = new Blob([[header.map(cell).join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `kash-save-vaults-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function Summary({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="px-5 py-4">
      <p className="text-xs font-medium tracking-wide text-muted uppercase">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}

export default function VaultHistoryPage() {
  const now = useNow(1000);
  const { vaults, banner, busy, withdraw } = useVaults();
  const [filter, setFilter] = useState<VaultFilter>("all");
  const [range, setRange] = useState<Range>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [page, setPage] = useState(1);

  if (!vaults) return <p className="text-muted">Loading your vaults…</p>;

  // Date range is the outer scope: counts, totals and the table all use it.
  const inRange = range === "all" ? vaults : vaults.filter((v) => ms(v.created_at) >= now - Number(range) * DAY);

  const counts = FILTERS.reduce(
    (acc, f) => ({ ...acc, [f.id]: f.id === "all" ? inRange.length : inRange.filter((v) => category(v, now) === f.id).length }),
    {} as Record<VaultFilter, number>,
  );
  const filtered = (filter === "all" ? inRange : inRange.filter((v) => category(v, now) === filter)).slice().sort(SORTS[sort].cmp);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  // Pending/rejected vaults never held money, so they are left out of the money totals.
  const funded = filtered.filter((v) => v.status !== "pending" && v.status !== "rejected");
  const totalAmount = funded.reduce((s, v) => s + Number(v.amount_kobo), 0);
  const totalFees = funded.reduce((s, v) => s + Number(v.fee_kobo), 0);

  const choose = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  return (
    <div className="space-y-6">
      {banner && (
        <div role="status" className={`rounded-xl p-4 text-sm ${banner.ok ? "bg-ok/10 text-ok" : "bg-bad/10 text-bad"}`}>
          {banner.text}
        </div>
      )}

      {/* Filters scope everything below */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl border border-line bg-panel/80 p-1" role="tablist" aria-label="Filter by status">
          {FILTERS.map((f) => (
            <button key={f.id} role="tab" aria-selected={filter === f.id} onClick={() => choose(setFilter)(f.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${filter === f.id ? "bg-panel-2 text-[#e8ecf5]" : "text-muted hover:text-[#e8ecf5]"}`}>
              {f.label} <span className="ml-1 tabular-nums text-muted">{counts[f.id]}</span>
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="range">Date range</label>
        <select id="range" value={range} onChange={(e) => choose(setRange)(e.target.value as Range)}
          className="rounded-xl border border-line bg-panel px-3 py-2 text-xs font-medium outline-none focus:border-gold">
          {RANGES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
        <label className="sr-only" htmlFor="sort">Sort by</label>
        <select id="sort" value={sort} onChange={(e) => choose(setSort)(e.target.value as Sort)}
          className="rounded-xl border border-line bg-panel px-3 py-2 text-xs font-medium outline-none focus:border-gold">
          {(Object.keys(SORTS) as Sort[]).map((k) => <option key={k} value={k}>{SORTS[k].label}</option>)}
        </select>
        <button onClick={() => exportCsv(filtered)} disabled={filtered.length === 0}
          className="btn-ghost ml-auto px-3 py-2 text-xs">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
          Export CSV
        </button>
      </div>

      {/* Totals for the current view */}
      <section className="card grid divide-line p-0 sm:grid-cols-4 sm:divide-x">
        <Summary label="Vaults" value={String(filtered.length)} sub={`${plural(funded.length, "funded vault")}`} />
        <Summary label="Total saved" value={naira(totalAmount)} sub="Funded vaults only" />
        <Summary label="Security fees" value={naira(totalFees)} sub="1% of each vault" />
        <Summary label="Net to you" value={naira(totalAmount - totalFees)} sub="After fees" />
      </section>

      <section className="card p-0">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted">
            {vaults.length === 0 ? (
              <>You haven&apos;t opened any vaults yet. <Link href="/vault/new" className="text-gold hover:underline">Open your first vault</Link></>
            ) : "No vaults match these filters."}
          </div>
        ) : (
          <>
            <VaultTable vaults={shown} now={now} busy={busy} onWithdraw={withdraw} />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-xs text-muted">
              <span className="tabular-nums">
                Showing {(current - 1) * PAGE_SIZE + 1}–{(current - 1) * PAGE_SIZE + shown.length} of {filtered.length}
              </span>
              {pages > 1 && (
                <div className="flex items-center gap-2">
                  <button onClick={() => setPage(current - 1)} disabled={current === 1} className="btn-ghost px-3 py-1.5 text-xs">Previous</button>
                  <span className="tabular-nums">Page {current} of {pages}</span>
                  <button onClick={() => setPage(current + 1)} disabled={current === pages} className="btn-ghost px-3 py-1.5 text-xs">Next</button>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
