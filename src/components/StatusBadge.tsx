import type { Vault } from "@/lib/format";

const MAP: Record<Vault["status"], { text: string; cls: string }> = {
  pending: { text: "Awaiting payment", cls: "bg-warn/15 text-warn" },
  locked: { text: "Locked", cls: "bg-gold/15 text-gold" },
  withdrawal_requested: { text: "Withdrawal requested", cls: "bg-sky-400/15 text-sky-300" },
  withdrawn: { text: "Paid out", cls: "bg-ok/15 text-ok" },
  rejected: { text: "Rejected", cls: "bg-bad/15 text-bad" },
};

export default function StatusBadge({ status }: { status: Vault["status"] }) {
  const s = MAP[status];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>{s.text}</span>;
}
