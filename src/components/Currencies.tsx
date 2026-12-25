// Currencies shown on the home page.
// Vaults are funded and paid out in naira today. Set `live: true` on a currency once
// payments and payouts in it are switched on, and its label changes to "Available now".
export const CURRENCIES = [
  { code: "NGN", symbol: "₦", name: "Nigerian Naira", region: "Nigeria", live: true },
  { code: "USD", symbol: "$", name: "US Dollar", region: "United States", live: false },
  { code: "GBP", symbol: "£", name: "British Pound", region: "United Kingdom", live: false },
  { code: "EUR", symbol: "€", name: "Euro", region: "Eurozone", live: false },
  { code: "GHS", symbol: "₵", name: "Ghanaian Cedi", region: "Ghana", live: false },
  { code: "KES", symbol: "KSh", name: "Kenyan Shilling", region: "Kenya", live: false },
  { code: "ZAR", symbol: "R", name: "South African Rand", region: "South Africa", live: false },
] as const;

type Currency = (typeof CURRENCIES)[number];

function Coin({ c, hidden }: { c: Currency; hidden?: boolean }) {
  return (
    <li aria-hidden={hidden} className="mr-4 w-56 shrink-0 rounded-2xl border border-line bg-panel/90 p-5 shadow-lg shadow-black/30 transition hover:border-gold/50">
      <div className="flex items-center gap-3">
        <span
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-gold/60 bg-gradient-to-br from-gold-2 to-gold font-bold text-ink shadow-inner ${c.symbol.length > 1 ? "text-sm" : "text-xl"}`}
        >
          {c.symbol}
        </span>
        <div className="min-w-0">
          <p className="text-lg font-bold tracking-wide">{c.code}</p>
          <p className="truncate text-xs text-muted">{c.region}</p>
        </div>
      </div>
      <p className="mt-4 text-sm font-medium">{c.name}</p>
      <span
        className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${c.live ? "bg-ok/15 text-ok" : "bg-panel-2 text-muted"}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${c.live ? "bg-ok" : "bg-muted"}`} aria-hidden />
        {c.live ? "Available now" : "Coming soon"}
      </span>
    </li>
  );
}

/** Sliding row of currency cards. Reuses the marquee styles from the photo slider. */
export default function Currencies({ duration = 35 }: { duration?: number }) {
  return (
    <div className="marquee group relative overflow-hidden" aria-label="Currencies">
      <ul className="marquee-track flex w-max py-2" style={{ animationDuration: `${duration}s`, animationDirection: "reverse" }}>
        {CURRENCIES.map((c) => <Coin key={c.code} c={c} />)}
        {CURRENCIES.map((c) => <Coin key={`${c.code}-copy`} c={c} hidden />)}
      </ul>
    </div>
  );
}
