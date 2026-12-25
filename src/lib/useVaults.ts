"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { naira, type Profile, type Vault } from "@/lib/format";
import { net, payoutAccount } from "@/lib/vaults";

export type Banner = { ok: boolean; text: string } | null;

/** Loads the signed-in user's vaults and profile, and handles withdrawal requests. */
export function useVaults(initialBanner: Banner = null) {
  const [vaults, setVaults] = useState<Vault[] | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [banner, setBanner] = useState<Banner>(initialBanner);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = getSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [{ data: v }, { data: p }] = await Promise.all([
      supabase.from("vaults").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").eq("id", user.id).single(),
    ]);
    setVaults((v ?? []) as Vault[]);
    setProfile(p as Profile);
  }, []);

  useEffect(() => {
    // load() only sets state after awaiting Supabase
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const withdraw = useCallback(
    async (v: Vault) => {
      const to = payoutAccount(v, profile);
      if (!to) {
        setBanner({ ok: false, text: "Add your bank account on your profile before withdrawing." });
        return;
      }
      if (!confirm(`Withdraw ${naira(net(v))} to ${to.account_name}, ${to.bank_name} ${to.account_number}?`)) return;
      setBusy(v.id);
      const { error } = await getSupabase().rpc("request_withdrawal", { p_vault: v.id });
      setBusy(null);
      setBanner(error ? { ok: false, text: error.message } : { ok: true, text: "Withdrawal requested. You'll be paid shortly." });
      load();
    },
    [profile, load],
  );

  return { vaults, profile, banner, setBanner, busy, withdraw, reload: load };
}
