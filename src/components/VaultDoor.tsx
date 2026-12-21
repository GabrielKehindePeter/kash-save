"use client";

type Props = { open?: boolean; onClick?: () => void; size?: number; label?: string };

export default function VaultDoor({ open = false, onClick, size = 300, label = "Open the vault" }: Props) {
  const bolts = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return { x: 130 + Math.cos(a) * 98, y: 130 + Math.sin(a) * 98 };
  });

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`vault-scene group relative block cursor-pointer rounded-[28px] focus:outline-none focus-visible:ring-4 focus-visible:ring-gold/40 ${open ? "vault-open" : ""}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 260 260" width={size} height={size} className="absolute inset-0">
        <defs>
          <linearGradient id="frame" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3a4660" />
            <stop offset="1" stopColor="#151d30" />
          </linearGradient>
          <radialGradient id="inside" cx="50%" cy="50%" r="60%">
            <stop offset="0" stopColor="#f4d58a" />
            <stop offset=".55" stopColor="#b8862a" />
            <stop offset="1" stopColor="#2a1f0b" />
          </radialGradient>
        </defs>
        {/* Frame */}
        <rect x="4" y="4" width="252" height="252" rx="26" fill="url(#frame)" stroke="#55627f" strokeWidth="2" />
        {/* Inside of the vault */}
        <circle cx="130" cy="130" r="112" fill="#0a0f1c" />
        <g className="vault-glow">
          <circle cx="130" cy="130" r="108" fill="url(#inside)" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => (
              <rect key={`${r}${c}`} x={88 + c * 30} y={100 + r * 22} width="26" height="16" rx="3"
                fill="#2f7d4f" stroke="#a8e0bd" strokeWidth="1" />
            )),
          )}
          <text x="130" y="185" textAnchor="middle" fontSize="13" fontWeight="700" fill="#2a1f0b">₦ SAFE</text>
        </g>
      </svg>

      {/* Door */}
      <svg viewBox="0 0 260 260" width={size} height={size} className="vault-door absolute inset-0">
        <defs>
          <radialGradient id="door" cx="40%" cy="35%" r="75%">
            <stop offset="0" stopColor="#9aa7c2" />
            <stop offset=".5" stopColor="#5d6a86" />
            <stop offset="1" stopColor="#2b3449" />
          </radialGradient>
          <radialGradient id="hub" cx="40%" cy="35%" r="70%">
            <stop offset="0" stopColor="#f4d58a" />
            <stop offset="1" stopColor="#9c7020" />
          </radialGradient>
        </defs>
        <circle cx="130" cy="130" r="112" fill="url(#door)" stroke="#1b2337" strokeWidth="4" />
        <circle cx="130" cy="130" r="86" fill="none" stroke="#3b465f" strokeWidth="3" />
        {bolts.map((b, i) => (
          <circle key={i} cx={b.x} cy={b.y} r="6" fill="#2b3449" stroke="#aab5cc" strokeWidth="1.5" />
        ))}
        {/* Hinges */}
        <rect x="14" y="70" width="14" height="30" rx="4" fill="#2b3449" stroke="#7d89a3" />
        <rect x="14" y="160" width="14" height="30" rx="4" fill="#2b3449" stroke="#7d89a3" />
        {/* Wheel */}
        <g className="vault-wheel">
          {[0, 60, 120].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 130 130)`}>
              <rect x="126" y="62" width="8" height="136" rx="4" fill="#d9a63c" stroke="#6b4c12" />
              <circle cx="130" cy="62" r="8" fill="url(#hub)" />
              <circle cx="130" cy="198" r="8" fill="url(#hub)" />
            </g>
          ))}
          <circle cx="130" cy="130" r="24" fill="url(#hub)" stroke="#6b4c12" strokeWidth="2" />
          <circle cx="130" cy="130" r="8" fill="#2b3449" />
        </g>
      </svg>
    </button>
  );
}
