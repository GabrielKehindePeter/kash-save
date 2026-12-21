"use client";

import { useEffect, useState } from "react";

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export default function Countdown({ to }: { to: string }) {
  const now = useNow();
  const ms = new Date(to).getTime() - now;
  if (ms <= 0) return <span className="font-semibold text-ok">Matured</span>;

  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <span className="font-mono tabular-nums text-gold">
      {d > 0 && `${d}d `}{pad(h)}:{pad(m)}:{pad(sec)}
    </span>
  );
}
