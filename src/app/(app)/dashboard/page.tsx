"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import Countdown, { useNow } from "@/components/Countdown";
import VaultTable, { Meter } from "@/components/VaultTable";
import { dateTime, naira, type Vault } from "@/lib/format";
import { useVaults } from "@/lib/useVaults";
import { category, lockProgress, ms, net } from "@/lib/vaults";

const RECENT_LIMIT = 5;

const PAYMENT_MSG: Record<string, { ok: boolean; text: string }> = {
  locked: { ok: true, text: "Payment confirmed. Your vault is now locked." },
  already: { ok: true, text: "Payment already confirmed." },
  failed: { ok: false, text: "We couldn't confirm that payment. If you were debited, contact support." },
};

const nairaCompact = (kobo: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", notation: "compact", maximumFractionDigits: 1 }).format(kobo / 100);

const shortDate = (d: Date) => new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short" }).format(d);

/* ---------- Small building blocks ---------- */

function StatTile({ label, value, sub, accent }: { label: string; value: string; sub: string; accent?: "ok" | "warn" | "sky" }) {
  const dot = accent === "ok" ? "bg-ok" : accent === "warn" ? "bg-warn" : accent === "sky" ? "bg-sky-400" : "bg-muted";
  return (
    <div className="card min-w-0 p-4 sm:p-5">
      <p className="flex items-center gap-2 text-[11px] font-medium tracking-wide text-muted uppercase sm:text-xs">
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden />
        {label}
      </p>
      <p className="mt-2 truncate text-lg font-semibold sm:text-2xl">{value}</p>
      <p className="mt-1 text-xs text-muted">{sub}</p>
    </div>
  );
}

/* ---------- Unlock schedule chart ---------- */

type Bucket = { label: string; detail: string; kobo: number; count: number };

function buildBuckets(vaults: Vault[], now: number): { buckets: Bucket[]; unit: "day" | "week" } {
  const upcoming = vaults.filter((v) => v.status === "locked" && ms(v.maturity_date) > now);
  const DAY = 86_400_000;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const t0 = start.getTime();
  const horizon = upcoming.reduce((m, v) => Math.max(m, ms(v.maturity_date)), now);
  const unit: "day" | "week" = horizon - t0 <= 7 * DAY ? "day" : "week";
  const size = unit === "day" ? DAY : 7 * DAY;
  const n = unit === "day" ? 7 : 5;

  const buckets: Bucket[] = Array.from({ length: n }, (_, i) => {
    const d = new Date(t0 + i * size);
    const end = new Date(t0 + (i + 1) * size - 1);
    const label =
      unit === "day"
        ? i === 0 ? "Today" : i === 1 ? "Tmrw" : new Intl.DateTimeFormat("en-NG", { weekday: "short" }).format(d)
        : i === 0 ? "This wk" : shortDate(d);
    const detail = unit === "day" ? new Intl.DateTimeFormat("en-NG", { weekday: "long", day: "numeric", month: "short" }).format(d) : `${shortDate(d)} – ${shortDate(end)}`;
    return { label, detail, kobo: 0, count: 0 };
  });
  let later: Bucket | null = null;

  for (const v of upcoming) {
    const i = Math.floor((ms(v.maturity_date) - t0) / size);
    const b = i < n ? buckets[i] : (later ??= { label: "Later", detail: `After ${shortDate(new Date(t0 + n * size))}`, kobo: 0, count: 0 });
    b.kobo += Number(v.amount_kobo);
    b.count += 1;
  }
  if (later) buckets.push(later);
  return { buckets, unit };
}

function UnlockChart({ vaults, now }: { vaults: Vault[]; now: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const { buckets, unit } = useMemo(() => buildBuckets(vaults, now), [vaults, now]);
  const max = Math.max(...buckets.map((b) => b.kobo));
  const total = buckets.reduce((s, b) => s + b.kobo, 0);

  // A "nice" axis top so gridlines land on round numbers.
  const top = useMemo(() => {
    if (max <= 0) return 1;
    // ~12% headroom so the peak's label sits inside the plot.
    const target = max * 1.12;
    const mag = 10 ** Math.floor(Math.log10(target));
    const step = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * mag >= target)!;
    return step * mag;
  }, [max]);

  const peak = buckets.findIndex((b) => b.kobo === max && max > 0);

  return (
    <div className="card flex flex-col p-5 lg:col-span-2">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-semibold">Unlock schedule</h2>
          <p className="text-xs text-muted">Money becoming available, by {unit === "day" ? "day (next 7 days)" : "week (next 5 weeks)"}</p>
        </div>
        <p className="text-sm text-muted">
          <span className="font-semibold text-[#e8ecf5]">{naira(total)}</span> upcoming
        </p>
      </div>

      {total === 0 ? (
        <div className="grid h-56 place-items-center rounded-xl border border-dashed border-line text-sm text-muted">
          No locked vaults counting down yet.
        </div>
      ) : (
        <div className="flex gap-3">
          {/* y-axis */}
          <div className="relative h-56 w-12 shrink-0 text-right text-[11px] tabular-nums text-muted">
            {[1, 0.5, 0].map((f) => (
              <span key={f} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - f) * 100}%` }}>
                {nairaCompact(top * f)}
              </span>
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative h-56">
              {[0, 0.5, 1].map((f) => (
                <div key={f} className="absolute inset-x-0 border-t border-line/70" style={{ top: `${f * 100}%` }} />
              ))}
              <div className="absolute inset-0 flex items-end gap-[2px]">
                {buckets.map((b, i) => {
                  const h = (b.kobo / top) * 100;
                  return (
                    <div
                      key={b.label}
                      tabIndex={b.count ? 0 : -1}
                      onPointerEnter={() => setHover(i)}
                      onPointerLeave={() => setHover(null)}
                      onFocus={() => setHover(i)}
                      onBlur={() => setHover(null)}
                      aria-label={`${b.detail}: ${naira(b.kobo)} across ${b.count} vault${b.count === 1 ? "" : "s"}`}
                      className="relative flex h-full flex-1 items-end justify-center outline-none"
                    >
                      {hover === i && <div className="absolute inset-0 rounded-md bg-white/[0.03]" />}
                      {i === peak && hover !== i && (
                        <span className="absolute text-[11px] font-medium text-[#e8ecf5]" style={{ bottom: `calc(${h}% + 4px)` }}>
                          {nairaCompact(b.kobo)}
                        </span>
                      )}
                      {b.kobo > 0 && (
                        <div
                          className={`relative w-full max-w-10 rounded-t-[4px] transition-colors ${hover === i ? "bg-gold-2" : "bg-gold"}`}
                          style={{ height: `${h}%` }}
                        />
                      )}
                      {hover === i && (
                        <div className="pointer-events-none absolute z-10 mb-2 w-max rounded-lg border border-line bg-ink px-3 py-2 text-left shadow-xl" style={{ bottom: `${Math.min(h, 80)}%` }}>
                          <p className="text-sm font-semibold">{naira(b.kobo)}</p>
                          <p className="text-xs text-muted">{b.detail} · {b.count} vault{b.count === 1 ? "" : "s"}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-2 flex gap-[2px] text-center text-[11px] text-muted">
              {buckets.map((b) => (
                <span key={b.label} className="flex-1 truncate">{b.label}</span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Activity feed ---------- */

function Activity({ vaults }: { vaults: Vault[] }) {
  const events = vaults
    .flatMap((v) => {
      const e: { at: string; text: string; amount: number; tone: string }[] = [];
      e.push({ at: v.created_at, text: "Vault created", amount: v.amount_kobo, tone: "bg-muted" });
      if (v.locked_at) e.push({ at: v.locked_at, text: "Funds locked", amount: v.amount_kobo, tone: "bg-gold" });
      if (v.withdrawal_requested_at) e.push({ at: v.withdrawal_requested_at, text: "Withdrawal requested", amount: net(v), tone: "bg-sky-400" });
      if (v.withdrawn_at) e.push({ at: v.withdrawn_at, text: "Paid to your bank", amount: net(v), tone: "bg-ok" });
      return e;
    })
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);

  return (
    <div className="card p-5">
      <h2 className="mb-4 font-semibold">Recent activity</h2>
      {events.length === 0 ? (
        <p className="text-sm text-muted">Nothing yet. Your activity will show up here.</p>
      ) : (
        <ol className="space-y-4">
          {events.map((e, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${e.tone}`} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm">{e.text}</p>
                <p className="text-xs text-muted">{dateTime(e.at)}</p>
              </div>
              <span className="text-sm font-medium tabular-nums">{naira(e.amount)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/* ---------- Page ---------- */

function DashboardInner() {
  const now = useNow(1000);
  const payment = useSearchParams().get("payment");
  const { vaults, profile, banner, busy, withdraw } = useVaults(payment && PAYMENT_MSG[payment] ? PAYMENT_MSG[payment] : null);

  useEffect(() => {
    if (payment) window.history.replaceState(null, "", "/dashboard");
  }, [payment]);

  if (!vaults) return <p className="text-muted">Loading your vaults…</p>;

  const by = (c: ReturnType<typeof category>) => vaults.filter((v) => category(v, now) === c);
  const ready = by("ready");
  const pending = by("pending");
  const processing = vaults.filter((v) => v.status === "withdrawal_requested");
  const sum = (list: Vault[], f: (v: Vault) => number = (v) => Number(v.amount_kobo)) => list.reduce((s, v) => s + f(v), 0);

  const lockedList = vaults.filter((v) => v.status === "locked" || v.status === "withdrawal_requested");
  const totalLocked = sum(lockedList);
  const totalNet = sum(lockedList, net);
  const paidList = vaults.filter((v) => v.status === "withdrawn");
  const paidOut = sum(paidList, net);
  const paidCount = paidList.length;
  const nextMaturity = vaults
    .filter((v) => v.status === "locked" && ms(v.maturity_date) > now)
    .sort((a, b) => a.maturity_date.localeCompare(b.maturity_date))[0];

  const firstName = profile?.full_name?.split(" ")[0];
  const maskedAcct = profile?.account_number ? `•••• ${profile.account_number.slice(-4)}` : null;


  return (
    <div className="space-y-6">
      {banner && (
        <div role="status" className={`rounded-xl p-4 text-sm ${banner.ok ? "bg-ok/10 text-ok" : "bg-bad/10 text-bad"}`}>
          {banner.text}
        </div>
      )}

      {profile && !profile.account_number && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-warn/50">
          <p className="text-sm">Add your bank account so we know where to send your money at maturity.</p>
          <Link href="/profile" className="btn-ghost px-4 py-2 text-sm">Add bank account</Link>
        </div>
      )}

      {/* Hero: balance */}
      <section className="card relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-gold/10 blur-3xl" aria-hidden />
        <div className="relative grid gap-8 md:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="text-sm text-muted">{firstName ? `Hello, ${firstName}. ` : ""}Total locked balance</p>
            <p className="mt-2 text-4xl font-semibold tracking-tight break-all sm:text-5xl">{naira(totalLocked)}</p>
            <p className="mt-2 text-sm text-muted">
              You&apos;ll receive <span className="font-medium text-ok">{naira(totalNet)}</span> after the 1% security fee
              {" · "}{lockedList.length} vault{lockedList.length === 1 ? "" : "s"}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-muted">
              <span className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M3 10l9-6 9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18" /></svg>
                {maskedAcct ? <>Payouts to <span className="text-[#e8ecf5]">{profile?.bank_name} {maskedAcct}</span></> : "No payout account yet"}
              </span>
              <Link href="/profile" className="hover:text-gold hover:underline">Manage</Link>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-ink/50 p-5">
            <p className="text-xs font-medium tracking-wide text-muted uppercase">Next unlock</p>
            {nextMaturity ? (
              <>
                <p className="mt-2 text-2xl font-semibold">{naira(nextMaturity.amount_kobo)}</p>
                <p className="mt-1 text-xs text-muted">{dateTime(nextMaturity.maturity_date)}</p>
                <div className="mt-4"><Meter value={lockProgress(nextMaturity, now)} /></div>
                <div className="mt-2 flex justify-between text-xs">
                  <span className="text-muted">{Math.round(lockProgress(nextMaturity, now) * 100)}% of lock period</span>
                  <Countdown to={nextMaturity.maturity_date} />
                </div>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted">Nothing counting down right now.</p>
                <Link href="/vault/new" className="btn-gold mt-4 px-4 py-2 text-sm">Open a vault</Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* KPI row */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile label="Ready to withdraw" accent="ok" value={naira(sum(ready, net))} sub={`${ready.length} matured vault${ready.length === 1 ? "" : "s"}`} />
        <StatTile label="Awaiting payment" accent="warn" value={naira(sum(pending))} sub={`${pending.length} vault${pending.length === 1 ? "" : "s"} not yet funded`} />
        <StatTile label="Payout processing" accent="sky" value={naira(sum(processing, net))} sub={`${processing.length} withdrawal${processing.length === 1 ? "" : "s"} in progress`} />
        <StatTile label="Paid out to date" value={naira(paidOut)} sub={`${paidCount} completed vault${paidCount === 1 ? "" : "s"}`} />
      </section>

      {/* Chart + activity */}
      <section className="grid gap-4 lg:grid-cols-3">
        <UnlockChart vaults={vaults} now={now} />
        <Activity vaults={vaults} />
      </section>

      {/* Recent vaults */}
      <section className="card p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5">
          <div>
            <h2 className="font-semibold">Recent vaults</h2>
            <p className="text-xs text-muted">
              {vaults.length > RECENT_LIMIT ? `Showing your ${RECENT_LIMIT} most recent of ${vaults.length}` : "Your most recent vaults"}
            </p>
          </div>
          {vaults.length > 0 && (
            <Link href="/vault/history" className="inline-flex items-center gap-1 text-sm font-medium text-gold hover:underline">
              View all vaults <span aria-hidden>→</span>
            </Link>
          )}
        </div>
        {vaults.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted">
            You haven&apos;t opened any vaults yet. <Link href="/vault/new" className="text-gold hover:underline">Open your first vault</Link>
          </div>
        ) : (
          <VaultTable vaults={vaults.slice(0, RECENT_LIMIT)} now={now} busy={busy} onWithdraw={withdraw} />
        )}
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
