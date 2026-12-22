"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";

export default function Header() {
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = getSupabase();
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setSignedIn(!!user);
      if (user) {
        const { data } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
        setIsAdmin(!!data?.is_admin);
      } else setIsAdmin(false);
    };
    load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => load());
    return () => sub.subscription.unsubscribe();
  }, []);

  const logout = async () => {
    await getSupabase().auth.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-20 border-b border-line/60 bg-ink/80 pt-[env(safe-area-inset-top)] backdrop-blur">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-wide">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-gold text-ink">₦</span>
          KASH-SAVE
        </Link>
        <div className="flex items-center gap-1 text-sm sm:gap-2">
          {signedIn ? (
            <>
              <Link href="/dashboard" className="rounded-lg px-3 py-2 hover:text-gold">Dashboard</Link>
              <Link href="/profile" className="rounded-lg px-3 py-2 hover:text-gold">Profile</Link>
              {isAdmin && <Link href="/admin" className="rounded-lg px-3 py-2 text-gold">Admin</Link>}
              <button onClick={logout} className="rounded-lg px-3 py-2 text-muted hover:text-bad">Log out</button>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-3 py-2 hover:text-gold">Log in</Link>
              <Link href="/register" className="btn-gold px-4 py-2 text-sm">Get started</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
