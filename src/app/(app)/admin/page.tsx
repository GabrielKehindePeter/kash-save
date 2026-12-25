"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import StatusBadge from "@/components/StatusBadge";
import { getSupabase } from "@/lib/supabase/client";
import { dateTime, naira, type Profile, type Vault } from "@/lib/format";
import { isValidAccountNumber } from "@/lib/banks";
import { net, payoutAccount, plural } from "@/lib/vaults";

type Row = Vault & { profiles: Pick<Profile, "full_name" | "email" | "phone" | "bank_name" | "account_number" | "account_name"> | null };
type Tab = "transfers" | "withdrawals" | "all" | "users";
type UserFilter = "all" | "active" | "no_bank" | "admins";

const VAULT_LIMIT = 1000;
const HELD: Vault["status"][] = ["locked", "withdrawal_requested"];
const FUNDED: Vault["status"][] = ["locked", "withdrawal_requested", "withdrawn"];

export default function AdminPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [tab, setTab] = useState<Tab>("transfers");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const supabase = getSupabase();
    const [vaults, profiles] = await Promise.all([
      supabase
        .from("vaults")
        .select("*, profiles(full_name, email, phone, bank_name, account_number, account_name)")
        .order("created_at", { ascending: false })
        .limit(VAULT_LIMIT),
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
    ]);
    if (vaults.error || profiles.error) setMsg((vaults.error ?? profiles.error)!.message);
    setRows((vaults.data ?? []) as Row[]);
    setUsers((profiles.data ?? []) as Profile[]);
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
  const locked = rows.filter((r) => HELD.includes(r.status));
  const fees = rows.filter((r) => r.status === "withdrawn").reduce((s, r) => s + Number(r.fee_kobo), 0);
  const list = tab === "transfers" ? transfers : tab === "withdrawals" ? withdrawals : rows;

  const TABS: [Tab, string, number?][] = [
    ["transfers", "Bank transfers", transfers.length],
    ["withdrawals", "Withdrawals", withdrawals.length],
    ["all", "All vaults"],
    ["users", "Users", users.length],
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ["Money held", naira(locked.reduce((s, r) => s + Number(r.amount_kobo), 0))],
          ["Fees earned", naira(fees)],
          ["Transfers to confirm", String(transfers.length)],
          ["Withdrawals to pay", String(withdrawals.length)],
          ["Users", String(users.length)],
        ].map(([k, v]) => (
          <div key={k} className="card"><p className="text-xs text-muted">{k}</p><p className="truncate text-lg font-bold text-gold sm:text-xl">{v}</p></div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map(([k, l, n]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium ${tab === k ? "bg-gold text-ink" : "border border-line"}`}>
            {l}
            {!!n && <span className={`rounded-full px-1.5 text-xs ${tab === k ? "bg-ink/15" : "bg-panel-2 text-muted"}`}>{n}</span>}
          </button>
        ))}
      </div>
      {msg && <p className="rounded-lg bg-panel-2 p-3 text-sm">{msg}</p>}

      {tab === "users" ? (
        <UsersView users={users} vaults={rows} />
      ) : (
        <div className="space-y-3">
          {list.length === 0 && <p className="card text-muted">Nothing here.</p>}
          {list.map((r) => {
            const to = payoutAccount(r, r.profiles);
            return (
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
                  <span>Pay out <b className="text-ok">{naira(net(r))}</b></span>
                  <span className="text-muted">{r.payment_method === "paystack" ? "Paystack" : "Bank transfer"}</span>
                </div>

                {(r.status === "withdrawal_requested" || tab === "all") && (
                  <div className={`rounded-xl p-3 text-sm ${r.status === "withdrawal_requested" ? "bg-ink" : "bg-ink/50 text-muted"}`}>
                    {to ? (
                      <>
                        {r.status === "withdrawal_requested" ? "Send to: " : "Settlement: "}
                        <b className="text-[#e8ecf5]">{to.account_name}</b> · {to.bank_name} · <span className="font-mono text-gold">{to.account_number}</span>
                        <span className="ml-2 text-xs text-muted">{to.fromVault ? "(chosen for this vault)" : "(profile account)"}</span>
                      </>
                    ) : (
                      <span className="text-warn">No payout account on this vault or the customer&apos;s profile.</span>
                    )}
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
            );
          })}
        </div>
      )}
    </div>
  );
}

type UserStats = { count: number; held: number; saved: number; lastAt: string | null; vaults: Row[] };

function UsersView({ users, vaults }: { users: Profile[]; vaults: Row[] }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<UserFilter>("all");
  const [open, setOpen] = useState<string | null>(null);

  const stats = useMemo(() => {
    const m = new Map<string, UserStats>();
    for (const v of vaults) {
      const s = m.get(v.user_id) ?? { count: 0, held: 0, saved: 0, lastAt: null, vaults: [] };
      s.count++;
      s.vaults.push(v);
      if (HELD.includes(v.status)) s.held += Number(v.amount_kobo);
      if (FUNDED.includes(v.status)) s.saved += Number(v.amount_kobo);
      if (!s.lastAt || v.created_at > s.lastAt) s.lastAt = v.created_at;
      m.set(v.user_id, s);
    }
    return m;
  }, [vaults]);

  const empty: UserStats = { count: 0, held: 0, saved: 0, lastAt: null, vaults: [] };
  const hasBank = (u: Profile) => !!u.bank_name && !!u.account_name && isValidAccountNumber(u.account_number);

  const term = q.trim().toLowerCase();
  const shown = users.filter((u) => {
    if (term && ![u.full_name, u.email, u.phone].some((f) => f?.toLowerCase().includes(term))) return false;
    if (filter === "active") return (stats.get(u.id)?.held ?? 0) > 0;
    if (filter === "no_bank") return !hasBank(u);
    if (filter === "admins") return u.is_admin;
    return true;
  });

  const selected = open ? users.find((u) => u.id === open) ?? null : null;

  const FILTERS: [UserFilter, string][] = [["all", "All"], ["active", "Money locked"], ["no_bank", "No bank account"], ["admins", "Admins"]];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input type="search" aria-label="Search users" placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)}
          className="input max-w-sm py-2" />
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium ${filter === k ? "border-gold bg-gold/15 text-gold" : "border-line text-muted hover:border-gold/60"}`}>{l}</button>
          ))}
        </div>
        <p className="ml-auto text-sm text-muted">{plural(shown.length, "user")}</p>
      </div>

      <div className="card overflow-hidden p-0">
        {shown.length === 0 && <p className="p-5 text-muted">No users match.</p>}
        <ul className="divide-y divide-line/60">
          {shown.map((u) => {
            const s = stats.get(u.id) ?? empty;
            return (
              <li key={u.id}>
                <button onClick={() => setOpen(u.id)} aria-haspopup="dialog"
                  className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 p-4 text-left transition hover:bg-white/[0.02] md:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_9.5rem_9rem_auto] md:px-5">
                  <Avatar path={u.avatar_path} name={u.full_name ?? u.email} size={40} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-semibold">
                      <span className="truncate">{u.full_name || "No name"}</span>
                      {u.is_admin && <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-gold uppercase">Admin</span>}
                    </span>
                    <span className="block truncate text-xs text-muted">{u.email}{u.phone ? ` · ${u.phone}` : ""}</span>
                    <span className="mt-0.5 block text-xs text-muted md:hidden">
                      {plural(s.count, "vault")} · <span className={s.held ? "text-gold" : ""}>{naira(s.held)}</span> locked
                    </span>
                  </span>
                  <span className="hidden min-w-0 text-xs md:block">
                    {hasBank(u) ? (
                      <><span className="block truncate">{u.bank_name}</span><span className="font-mono text-muted">{u.account_number}</span></>
                    ) : <span className="text-warn">No bank account</span>}
                  </span>
                  <span className="hidden text-xs whitespace-nowrap text-muted md:block">
                    <span className="block text-sm text-[#e8ecf5]">{plural(s.count, "vault")}</span>
                    {u.created_at ? `Joined ${new Date(u.created_at).toLocaleDateString("en-NG", { dateStyle: "medium" })}` : ""}
                  </span>
                  <span className="hidden text-right md:block">
                    <span className={`block font-semibold tabular-nums ${s.held ? "text-gold" : "text-muted"}`}>{naira(s.held)}</span>
                    <span className="text-xs text-muted">locked now</span>
                  </span>
                  <span className="text-lg text-muted" aria-hidden>›</span>
                </button>

              </li>
            );
          })}
        </ul>
      </div>
      {selected && (
        <UserModal user={selected} stats={stats.get(selected.id) ?? empty} hasBank={hasBank(selected)} onClose={() => setOpen(null)} />
      )}
      {vaults.length >= VAULT_LIMIT && (
        <p className="text-xs text-muted">Totals are based on the latest {VAULT_LIMIT.toLocaleString()} vaults.</p>
      )}
    </div>
  );
}

/** User details in a modal (a bottom sheet on phones). Esc, the close button or a click outside closes it. */
function UserModal({ user: u, stats: s, hasBank, onClose }: { user: Profile; stats: UserStats; hasBank: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    // In development React runs this effect twice, so only open it if it isn't open already.
    if (d && !d.open) d.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // keep the page behind from scrolling
    // Don't call d.close() here: that fires the dialog's "close" event, which would shut the
    // modal straight after React's development double-run. Removing the element when the
    // modal unmounts is enough to end the modal.
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="user-modal-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-3xl border border-line bg-panel p-0 text-[#e8ecf5] shadow-2xl shadow-black/60 backdrop:bg-black/70 backdrop:backdrop-blur-sm sm:m-auto sm:max-h-[85vh] sm:w-[calc(100%-2rem)] sm:max-w-3xl sm:rounded-2xl"
    >
      <div className="flex max-h-[inherit] flex-col">
        {/* Header */}
        <div className="flex items-start gap-4 border-b border-line p-5 sm:p-6">
          <Avatar path={u.avatar_path} name={u.full_name ?? u.email} size={56} />
          <div className="min-w-0 flex-1">
            <h2 id="user-modal-title" className="flex flex-wrap items-center gap-2 text-lg font-semibold">
              <span className="truncate">{u.full_name || "No name"}</span>
              {u.is_admin && <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-gold uppercase">Admin</span>}
            </h2>
            <p className="truncate text-sm text-muted">
              {u.email && <a href={`mailto:${u.email}`} className="hover:text-gold">{u.email}</a>}
              {u.phone && <> · <a href={`tel:${u.phone}`} className="hover:text-gold">{u.phone}</a></>}
            </p>
            <p className="mt-1 text-xs text-muted">Joined {u.created_at ? dateTime(u.created_at) : "—"}</p>
          </div>
          <button onClick={onClose} aria-label="Close" autoFocus
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted transition hover:border-gold hover:text-gold">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6">
          {/* Totals */}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Fact k="Locked now" v={naira(s.held)} accent={s.held > 0} />
            <Fact k="Saved in total" v={naira(s.saved)} />
            <Fact k="Vaults" v={String(s.count)} />
            <Fact k="Last vault" v={s.lastAt ? new Date(s.lastAt).toLocaleDateString("en-NG", { dateStyle: "medium" }) : "—"} />
          </dl>

          {/* Default payout account */}
          <section>
            <h3 className="mb-2 text-xs font-medium tracking-wide text-muted uppercase">Default payout account</h3>
            {hasBank ? (
              <div className="rounded-xl border border-line bg-ink/60 p-4">
                <p className="font-semibold">{u.account_name}</p>
                <p className="text-sm text-muted">{u.bank_name} · <span className="font-mono text-gold">{u.account_number}</span></p>
              </div>
            ) : (
              <p className="rounded-xl border border-warn/30 bg-warn/10 p-4 text-sm text-warn">No bank account saved on this profile.</p>
            )}
          </section>

          {/* Vaults */}
          <section>
            <h3 className="mb-2 text-xs font-medium tracking-wide text-muted uppercase">Vaults ({s.count})</h3>
            {s.vaults.length === 0 ? (
              <p className="text-sm text-muted">No vaults yet.</p>
            ) : (
              <ul className="space-y-2">
                {s.vaults.map((v) => {
                  const to = payoutAccount(v, u);
                  return (
                    <li key={v.id} className="rounded-xl border border-line bg-ink/40 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold tabular-nums">{naira(v.amount_kobo)}</p>
                          <p className="text-xs text-muted">Ref KS-{v.id.slice(0, 8).toUpperCase()} · {v.payment_method === "paystack" ? "Paystack" : "Bank transfer"}</p>
                        </div>
                        <span className="shrink-0 whitespace-nowrap"><StatusBadge status={v.status} /></span>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4">
                        <div><dt className="text-muted">Created</dt><dd>{dateTime(v.created_at)}</dd></div>
                        <div><dt className="text-muted">Matures</dt><dd>{dateTime(v.maturity_date)}</dd></div>
                        <div><dt className="text-muted">Pays out</dt><dd className="text-ok tabular-nums">{naira(net(v))}</dd></div>
                        <div className="min-w-0">
                          <dt className="text-muted">Paid to {to && !to.fromVault ? "(profile)" : ""}</dt>
                          <dd className="truncate">{to ? <>{to.bank_name} <span className="font-mono">{to.account_number}</span></> : <span className="text-warn">None</span>}</dd>
                        </div>
                      </dl>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </dialog>
  );
}

function Fact({ k, v, accent }: { k: string; v: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-ink/40 p-3">
      <dt className="text-xs text-muted">{k}</dt>
      <dd className={`mt-0.5 truncate font-semibold tabular-nums ${accent ? "text-gold" : ""}`}>{v}</dd>
    </div>
  );
}
