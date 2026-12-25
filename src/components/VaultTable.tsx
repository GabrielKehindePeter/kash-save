"use client";

import Link from "next/link";
import Countdown from "@/components/Countdown";
import StatusBadge from "@/components/StatusBadge";
import { dateTime, naira, type Vault } from "@/lib/format";
import { lockProgress, ms, net } from "@/lib/vaults";

export function Meter({ value, done }: { value: number; done?: boolean }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <div className={`h-full rounded-full ${done ? "bg-ok" : "bg-gold"}`} style={{ width: `${Math.max(value * 100, 2)}%` }} />
    </div>
  );
}

type Props = {
  vaults: Vault[];
  now: number;
  busy: string | null;
  onWithdraw: (v: Vault) => void;
};

/** "to GTBank •••• 6789" when the vault has its own settlement account. */
const destination = (v: Vault) =>
  v.settlement_bank_name && v.settlement_account_number ? `to ${v.settlement_bank_name} •••• ${v.settlement_account_number.slice(-4)}` : null;

const showsProgress = (v: Vault) => v.status === "locked" || v.status === "withdrawal_requested" || v.status === "withdrawn";

/** Lock progress, shown as complete once a payout has started. */
const progressOf = (v: Vault, now: number) => (v.status === "locked" ? lockProgress(v, now) : 1);

/** Vault rows as a table on desktop and stacked cards on mobile. */
export default function VaultTable({ vaults, now, busy, onWithdraw }: Props) {
  const action = (v: Vault) => {
    const matured = ms(v.maturity_date) <= now;
    if (v.status === "locked")
      return (
        <button onClick={() => onWithdraw(v)} disabled={!matured || busy === v.id}
          className={`${matured ? "btn-gold" : "btn-ghost"} px-3 py-1.5 text-xs`} title={matured ? "" : "Available at maturity"}>
          {busy === v.id ? "…" : matured ? "Withdraw" : "Locked"}
        </button>
      );
    if (v.status === "pending")
      return (
        <Link href={`/vault/pay?id=${v.id}`} className="btn-ghost px-3 py-1.5 text-xs">
          {v.payment_method === "paystack" ? "Pay now" : v.receipt_path ? "Awaiting confirmation" : "Upload receipt"}
        </Link>
      );
    return <span className="text-xs text-muted">—</span>;
  };

  const timeCell = (v: Vault) => {
    if (v.status === "locked" && ms(v.maturity_date) > now) return <span className="text-xs"><Countdown to={v.maturity_date} /></span>;
    if (v.status === "locked") return <span className="text-xs font-semibold text-ok">Ready to withdraw</span>;
    if (v.status === "withdrawal_requested") return <span className="text-xs text-sky-300">Processing payout</span>;
    if (v.status === "withdrawn" && v.withdrawn_at) return <span className="text-xs text-muted">Paid {dateTime(v.withdrawn_at)}</span>;
    if (v.status === "pending") return <span className="text-xs text-muted">Starts when funded</span>;
    return <span className="text-xs text-muted">—</span>;
  };

  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="text-xs tracking-wide text-muted uppercase">
            <tr className="border-b border-line">
              <th className="px-5 py-3 font-medium">Amount</th>
              <th className="px-3 py-3 font-medium">Status</th>
              <th className="w-48 px-3 py-3 font-medium">Lock progress</th>
              <th className="px-3 py-3 font-medium">Matures</th>
              <th className="px-3 py-3 text-right font-medium">You receive</th>
              <th className="px-5 py-3 text-right font-medium"><span className="sr-only">Action</span></th>
            </tr>
          </thead>
          <tbody>
            {vaults.map((v) => {
              const p = progressOf(v, now);
              return (
                <tr key={v.id} className="border-b border-line/60 last:border-0 hover:bg-white/[0.02]">
                  <td className="px-5 py-4">
                    <p className="font-semibold tabular-nums">{naira(v.amount_kobo)}</p>
                    <p className="text-xs text-muted">{v.payment_method === "paystack" ? "Paystack" : "Bank transfer"} · {dateTime(v.created_at)}</p>
                  </td>
                  <td className="px-3 py-4"><StatusBadge status={v.status} /></td>
                  <td className="px-3 py-4">
                    {showsProgress(v) ? (
                      <div className="space-y-1.5">
                        <Meter value={p} done={p >= 1} />
                        {timeCell(v)}
                      </div>
                    ) : timeCell(v)}
                  </td>
                  <td className="px-3 py-4 text-xs whitespace-nowrap text-muted">{dateTime(v.maturity_date)}</td>
                  <td className="px-3 py-4 text-right">
                    <p className="font-medium tabular-nums">{naira(net(v))}</p>
                    <p className="text-xs text-muted tabular-nums">fee {naira(v.fee_kobo)}</p>
                    {destination(v) && <p className="text-xs whitespace-nowrap text-muted">{destination(v)}</p>}
                  </td>
                  <td className="px-5 py-4 text-right">{action(v)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="divide-y divide-line/60 md:hidden">
        {vaults.map((v) => {
          const p = progressOf(v, now);
          return (
            <li key={v.id} className="space-y-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">{naira(v.amount_kobo)}</p>
                  <p className="text-xs text-muted">Matures {dateTime(v.maturity_date)}</p>
                </div>
                <StatusBadge status={v.status} />
              </div>
              {showsProgress(v) && <Meter value={p} done={p >= 1} />}
              <div className="flex items-center justify-between gap-3">
                <div>
                  {timeCell(v)}
                  <p className="text-xs text-muted">You receive <span className="text-[#e8ecf5]">{naira(net(v))}</span> {destination(v)}</p>
                </div>
                {action(v)}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
