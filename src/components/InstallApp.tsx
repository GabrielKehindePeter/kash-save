"use client";

import { useState, useSyncExternalStore } from "react";
import { useInstall } from "@/lib/pwa";

const DISMISS_KEY = "kash-install-dismissed-at";
const DISMISS_DAYS = 14;

const noopSubscribe = () => () => {};
// Read on the client only; during server render we assume "dismissed" so nothing flashes.
const readRecentlyDismissed = () => Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) < DISMISS_DAYS * 86_400_000;

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-5 w-5 align-[-4px] text-sky-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Share">
      <path d="M12 3v12M8 7l4-4 4 4M5 11v9h14v-9" />
    </svg>
  );
}

/** Bottom sheet with Add to Home Screen steps (iPhone/iPad have no install prompt). */
function IOSSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center" role="dialog" aria-modal="true" aria-labelledby="ios-install-title">
      <button className="absolute inset-0 bg-black/60" aria-label="Close" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-t-3xl border border-line bg-panel p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl">
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-line" aria-hidden />
        <h2 id="ios-install-title" className="text-lg font-semibold">Install KASH-SAVE on your iPhone</h2>
        <ol className="mt-4 space-y-4 text-sm">
          <li className="flex gap-3"><Step n={1} /><span>In <b>Safari</b>, tap the Share button <ShareIcon /> in the toolbar.</span></li>
          <li className="flex gap-3"><Step n={2} /><span>Scroll down and tap <b>Add to Home Screen</b>.</span></li>
          <li className="flex gap-3"><Step n={3} /><span>Tap <b>Add</b>. KASH-SAVE will open from your home screen like an app.</span></li>
        </ol>
        <button onClick={onClose} className="btn-gold mt-6 w-full">Got it</button>
      </div>
    </div>
  );
}

function Step({ n }: { n: number }) {
  return <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold text-xs font-bold text-ink">{n}</span>;
}

function useInstallAction() {
  const install = useInstall();
  const [iosOpen, setIosOpen] = useState(false);
  const start = async () => {
    if (install.canPrompt) return install.promptInstall();
    if (install.isIOS) setIosOpen(true);
    return false;
  };
  const sheet = iosOpen ? <IOSSheet onClose={() => setIosOpen(false)} /> : null;
  return { ...install, start, sheet };
}

/** "Install app" row for menus. Renders nothing when installing isn't possible or already done. */
export function InstallMenuItem({ className = "", onDone }: { className?: string; onDone?: () => void }) {
  const { available, start, sheet } = useInstallAction();
  if (!available) return sheet;
  return (
    <>
      <button type="button" onClick={async () => { await start(); onDone?.(); }} className={className}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
        </svg>
        Install app
      </button>
      {sheet}
    </>
  );
}

/** Dismissible mobile banner offering installation. `className` positions it (e.g. above a tab bar). */
export function InstallBanner({ className = "bottom-4" }: { className?: string }) {
  const { available, isIOS, start, sheet } = useInstallAction();
  const [dismissed, setDismissed] = useState(false);

  const recentlyDismissed = useSyncExternalStore(noopSubscribe, readRecentlyDismissed, () => true);

  if (!available || dismissed || recentlyDismissed) return sheet;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setDismissed(true);
  };

  return (
    <>
      <div className={`fixed inset-x-3 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-gold/30 bg-panel/95 p-3 shadow-2xl shadow-black/40 backdrop-blur md:hidden ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static icon */}
        <img src="/logo/app-icon-192.png" alt="" className="h-11 w-11 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Get the KASH-SAVE app</p>
          <p className="text-xs text-muted">{isIOS ? "Add it to your home screen" : "Install it on your phone. It's free."}</p>
        </div>
        <button type="button" onClick={async () => { if (await start()) dismiss(); }} className="btn-gold px-3 py-2 text-xs">
          {isIOS ? "How?" : "Install"}
        </button>
        <button type="button" onClick={dismiss} aria-label="Dismiss" className="grid h-8 w-8 place-items-center rounded-full text-muted hover:text-[#e8ecf5]">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      {sheet}
    </>
  );
}
