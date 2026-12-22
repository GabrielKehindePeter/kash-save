"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { InstallBanner, InstallMenuItem } from "@/components/InstallApp";
import { PROFILE_UPDATED_EVENT } from "@/lib/avatar";
import { getSupabase } from "@/lib/supabase/client";

type NavItem = { href: string; label: string; icon: string; admin?: boolean };

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: "M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10" },
  { href: "/vault/new", label: "New vault", icon: "M12 8v8M8 12h8M12 21a9 9 0 100-18 9 9 0 000 18z" },
  { href: "/vault/history", label: "Vault history", icon: "M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8M3 3v5h5M12 7v5l4 2" },
  { href: "/profile", label: "Profile & bank", icon: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0" },
  { href: "/admin", label: "Admin", icon: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", admin: true },
];

const TABS = [
  { href: "/dashboard", label: "Home", icon: NAV[0].icon },
  { href: "/vault/history", label: "History", icon: NAV[2].icon },
  { href: "/vault/new", label: "New", icon: NAV[1].icon },
  { href: "/profile", label: "Profile", icon: NAV[3].icon },
];

const TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/vault/new": "Open a new vault",
  "/vault/pay": "Complete payment",
  "/vault/history": "Vault history",
  "/profile": "Profile & bank account",
  "/admin": "Admin",
};

function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-bold tracking-wide">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-gold text-ink">₦</span>
      KASH-SAVE
    </Link>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<{ name: string; email: string; isAdmin: boolean; avatar: string | null } | null>(null);

  useEffect(() => {
    const load = async () => {
      const supabase = getSupabase();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      setUser({ name: data?.full_name || user.email || "", email: user.email ?? "", isAdmin: !!data?.is_admin, avatar: data?.avatar_path ?? null });
    };
    load();
    // The profile page fires this after a save or a new picture.
    window.addEventListener(PROFILE_UPDATED_EVENT, load);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, load);
  }, []);

  const logout = async () => {
    await getSupabase().auth.signOut();
    router.push("/");
    router.refresh();
  };

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const items = NAV.filter((n) => !n.admin || user?.isAdmin);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5"><Logo /></div>
      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main">
        {items.map((n) => {
          const active = isActive(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setMenuOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active ? "bg-gold/15 text-gold" : "text-muted hover:bg-panel-2 hover:text-[#e8ecf5]"
              }`}
            >
              <Icon d={n.icon} />
              {n.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-line p-3">
        <Link href="/profile" onClick={() => setMenuOpen(false)} title="Your profile"
          className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-panel-2">
          <Avatar path={user?.avatar} name={user?.name} size={36} />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{user?.name ?? "…"}</p>
            <p className="truncate text-xs text-muted">{user?.email}</p>
          </div>
        </Link>
        <InstallMenuItem className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition hover:bg-panel-2 hover:text-gold" />
        <button
          onClick={logout}
          className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition hover:bg-bad/10 hover:text-bad"
        >
          <Icon d="M15 17l5-5-5-5M20 12H9M12 21H5a2 2 0 01-2-2V5a2 2 0 012-2h7" />
          Sign out
        </button>
      </div>
    </div>
  );

  const moreRow = "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition hover:bg-panel-2";

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-line bg-panel/70 backdrop-blur lg:block">
        {sidebar}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line/60 bg-ink/85 backdrop-blur pt-[env(safe-area-inset-top)]">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6 lg:h-16">
            <h1 className="flex-1 truncate text-lg font-semibold">{TITLES[pathname] ?? ""}</h1>
            {pathname !== "/vault/new" && (
              <Link href="/vault/new" className="btn-gold hidden px-4 py-2 text-sm lg:inline-flex">
                <Icon d="M12 5v14M5 12h14" className="h-4 w-4" />
                New vault
              </Link>
            )}
            <Link href="/profile" aria-label="Your profile" className="lg:hidden">
              <Avatar path={user?.avatar} name={user?.name} size={34} />
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-8 lg:px-8 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
          {TABS.map((t) =>
            t.href === "/vault/new" ? (
              <Link key={t.href} href={t.href} aria-label="New vault" aria-current={isActive(t.href) ? "page" : undefined}
                className="mx-auto -mt-7 grid h-14 w-14 place-items-center rounded-full border-4 border-ink bg-gold text-ink shadow-lg shadow-gold/20 transition active:scale-95">
                <Icon d="M12 5v14M5 12h14" className="h-6 w-6" />
              </Link>
            ) : (
              <Link key={t.href} href={t.href} aria-current={isActive(t.href) ? "page" : undefined}
                className={`flex flex-col items-center gap-1 text-[11px] font-medium transition active:scale-95 ${isActive(t.href) ? "text-gold" : "text-muted"}`}>
                <Icon d={t.icon} className="h-[22px] w-[22px]" />
                {t.label}
              </Link>
            ),
          )}
          <button type="button" onClick={() => setMenuOpen(true)} aria-haspopup="dialog" aria-expanded={menuOpen}
            className={`flex flex-col items-center gap-1 text-[11px] font-medium transition active:scale-95 ${menuOpen ? "text-gold" : "text-muted"}`}>
            <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="currentColor" aria-hidden>
              <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
            </svg>
            More
          </button>
        </div>
      </nav>

      {/* Mobile "More" sheet */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex items-end lg:hidden" role="dialog" aria-modal="true" aria-label="More">
          <button className="absolute inset-0 bg-black/60" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
          <div className="relative w-full rounded-t-3xl border border-line bg-panel p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" aria-hidden />
            <Link href="/profile" onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded-xl p-2">
              <Avatar path={user?.avatar} name={user?.name} size={44} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{user?.name ?? "…"}</p>
                <p className="truncate text-xs text-muted">{user?.email}</p>
              </div>
            </Link>
            <div className="mt-3 space-y-1 border-t border-line pt-3">
              {user?.isAdmin && (
                <Link href="/admin" onClick={() => setMenuOpen(false)} className={`${moreRow} text-gold`}>
                  <Icon d={NAV.find((n) => n.admin)!.icon} /> Admin
                </Link>
              )}
              <InstallMenuItem className={moreRow} onDone={() => setMenuOpen(false)} />
              <Link href="/" onClick={() => setMenuOpen(false)} className={moreRow}>
                <Icon d="M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3a15 15 0 010 18M12 3a15 15 0 000 18" /> KASH-SAVE website
              </Link>
              <button onClick={logout} className={`${moreRow} text-bad hover:bg-bad/10`}>
                <Icon d="M15 17l5-5-5-5M20 12H9M12 21H5a2 2 0 01-2-2V5a2 2 0 012-2h7" /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      <InstallBanner className="bottom-[calc(5.5rem+env(safe-area-inset-bottom))]" />
    </div>
  );
}
