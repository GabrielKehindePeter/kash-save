"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import VaultDoor from "@/components/VaultDoor";
import Slideshow, { type Slide } from "@/components/Slideshow";
import Currencies from "@/components/Currencies";
// Slide photos (Unsplash License, no attribution required): Roth Melinda, Sunday Abegunde,
// Vitaly Gariev, Sasun Bughdaryan, Ahmed Nasiru.
import padlock from "../../../public/slides/padlock.jpg";
import nairaNotes from "../../../public/slides/naira.jpg";
import pay from "../../../public/slides/pay.jpg";
import piggy from "../../../public/slides/piggy.jpg";
import withdraw from "../../../public/slides/withdraw.jpg";

const STEPS = [
  { n: "1", t: "Create an account", d: "Sign up and add the bank account your money will return to." },
  { n: "2", t: "Fund your vault", d: "Pay with Paystack or a direct bank transfer, and choose the date you want it back." },
  { n: "3", t: "Money stays locked", d: "Nobody can withdraw it before that date. Not even you." },
  { n: "4", t: "Withdraw on maturity", d: "When the date arrives, tap Withdraw. We send it to your bank minus a 1% fee." },
];

const SLIDES: Slide[] = [
  {
    src: padlock,
    alt: "A brass padlock securing a heavy steel chain",
    title: "Locked means locked.",
    text: "Once your vault is sealed, nobody can open it before the date you chose. Not even you.",
  },
  {
    src: nairaNotes,
    alt: "A hand holding a fan of Nigerian naira notes",
    title: "Keep spending money out of reach.",
    text: "Move the cash you'd spend on impulse into a vault, so it's there when it really matters.",
    focus: "60% center",
  },
  {
    src: pay,
    alt: "A young woman paying with a bank card on her phone",
    title: "Fund your vault in seconds.",
    text: "Pay securely with Paystack, or make a direct bank transfer and upload your receipt.",
    focus: "center 30%",
  },
  {
    src: piggy,
    alt: "Coins being dropped into a yellow piggy bank",
    title: "Small habits. Real savings.",
    text: "Lock a little at a time, for 6 hours or a whole month, and let discipline do the work.",
  },
  {
    src: withdraw,
    alt: "A smiling woman in an Ankara dress holding up her phone",
    title: "Paid straight to your bank.",
    text: "When the date arrives, tap Withdraw and the money goes back to your own bank account.",
    focus: "center 25%",
  },
];

const FEATURES = [
  { t: "Truly locked", d: "No early withdrawals, no exceptions. The lock protects you from impulse spending.", icon: "M7 11V7a5 5 0 0110 0v4M5 11h14v10H5z" },
  { t: "You set the time", d: "Pick 6 hours, 1 day, 1 week, 1 month, or any custom date and time.", icon: "M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
  { t: "Live countdown", d: "Watch every vault tick down to its unlock moment from your dashboard.", icon: "M3 12h4l3-8 4 16 3-8h4" },
  { t: "Pay your way", d: "Fund instantly with Paystack, or by direct bank transfer.", icon: "M3 7h18v10H3zM3 11h18M7 15h3" },
  { t: "Back to your bank", d: "Money returns to the account on your profile, never to anyone else.", icon: "M3 10l9-6 9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18" },
  { t: "One simple fee", d: "A flat 1% security fee, taken only when you withdraw. No hidden charges.", icon: "M9 14l6-6M9.5 8.5h.01M14.5 13.5h.01M12 21a9 9 0 100-18 9 9 0 000 18z" },
];

const DURATIONS = ["6 hours", "12 hours", "24 hours", "2 days", "3 days", "1 week", "2 weeks", "1 month", "Custom date"];

const FAQS = [
  { q: "Can I take my money out early?", a: "No. That's the whole point of a vault. Once it's locked, it stays locked until the maturity date you picked, so choose a date you're comfortable with." },
  { q: "How long can I lock my money for?", a: "Anywhere from 6 hours to a month using the quick options, or pick any custom date and time at least 30 minutes away." },
  { q: "What's the minimum amount?", a: "You can open a vault with as little as ₦1,000." },
  { q: "How much does it cost?", a: "A flat 1% security fee, deducted when you withdraw. Lock ₦100,000 and you get ₦99,000 back. There's nothing else to pay." },
  { q: "Where does my money go when the vault opens?", a: "Straight to the bank account saved on your profile. Make sure your account details are correct before you lock any funds." },
];

export default function Home() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const openVault = () => {
    setOpen(true);
    setTimeout(() => router.push("/dashboard"), 1100);
  };

  return (
    <div className="space-y-20">
      <section className="grid items-center gap-10 pt-4 md:grid-cols-2">
        <div className="space-y-6">
          <p className="inline-block rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-xs font-semibold tracking-wider text-gold">
            KASH-SAVE SECURITY VAULT
          </p>
          <h1 className="text-4xl font-bold leading-tight sm:text-5xl">
            Lock your money away <span className="text-gold">until the day you choose.</span>
          </h1>
          <p className="text-lg text-muted">
            Move money out of easy reach for 6 hours, a week, or a month. When the time is up, it comes back to your bank account.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/register" className="btn-gold">Open a vault</Link>
            <Link href="/login" className="btn-ghost">I have an account</Link>
          </div>
        </div>
        <div className="flex flex-col items-center gap-4">
          <VaultDoor open={open} onClick={openVault} size={320} />
          <p className="text-sm text-muted">{open ? "Opening…" : "Tap the vault to enter"}</p>
        </div>
      </section>

      <section>
        <h2 className="mb-6 text-2xl font-bold">How it works</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <div key={s.n} className="card">
              <div className="mb-3 grid h-9 w-9 place-items-center rounded-full bg-gold font-bold text-ink">{s.n}</div>
              <h3 className="mb-1 font-semibold">{s.t}</h3>
              <p className="text-sm text-muted">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-6 text-2xl font-bold">Saving, made simple</h2>
        <Slideshow slides={SLIDES} />
      </section>

      <section>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold">Currencies</h2>
            <p className="mt-2 text-muted">Save in naira today. More currencies are on the way, so you can lock money in the currency you earn it in.</p>
          </div>
        </div>
        <Currencies />
      </section>

      <section>
        <div className="mb-8 max-w-2xl">
          <h2 className="text-2xl font-bold">Built to keep you disciplined</h2>
          <p className="mt-2 text-muted">Everything about a vault is designed so your savings survive the urge to spend.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.t} className="card transition hover:-translate-y-0.5 hover:border-gold/50">
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-gold/10 text-gold">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={f.icon} />
                </svg>
              </div>
              <h3 className="mb-1 font-semibold">{f.t}</h3>
              <p className="text-sm text-muted">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card overflow-hidden p-8 text-center sm:p-10">
        <h2 className="text-2xl font-bold">Lock it for as long as you need</h2>
        <p className="mx-auto mt-2 max-w-xl text-muted">Start with ₦1,000. Choose a quick option or set your own unlock date.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {DURATIONS.map((d) => (
            <span key={d} className="rounded-full border border-line bg-ink/60 px-4 py-2 text-sm font-medium">
              {d}
            </span>
          ))}
        </div>
      </section>

      <section className="grid gap-8 md:grid-cols-[1fr_2fr]">
        <div>
          <h2 className="text-2xl font-bold">Questions, answered</h2>
          <p className="mt-2 text-muted">The things people usually ask before opening their first vault.</p>
        </div>
        <div className="space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="faq card group p-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-semibold">
                {f.q}
                <span className="faq-icon grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-gold transition-transform">+</span>
              </summary>
              <p className="px-5 pb-5 text-sm text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="relative overflow-hidden rounded-2xl border border-gold/30 bg-gradient-to-br from-gold/15 via-panel to-panel p-8 text-center sm:p-12">
        <h2 className="text-3xl font-bold">Your future self will thank you.</h2>
        <p className="mx-auto mt-3 max-w-lg text-muted">Open your first vault in under two minutes.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/register" className="btn-gold">Open a vault</Link>
          <Link href="/login" className="btn-ghost">Sign in</Link>
        </div>
      </section>
    </div>
  );
}
