// Money graphics: the coin, coins in motion, and small animated scenes that show
// what the product does. All of it is illustration; no real amount is computed here.

import type { CSSProperties } from "react";
import { cx } from "@/components/ui";

type CoinTone = "gold" | "pink" | "blue";
const COIN: Record<CoinTone, [string, string, string]> = {
  gold: ["#d99a1c", "#f6c453", "#6b4400"],
  pink: ["#d9566f", "#f08fa3", "#ffffff"],
  blue: ["#1d4ed8", "#4f8df7", "#ffffff"],
};

/** A flat USDC-style coin. Blue by default. */
export function Coin({ className, tone = "blue" }: { className?: string; tone?: CoinTone }) {
  const [rim, face, ink] = COIN[tone];
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className}>
      <circle cx="50" cy="50" r="48" fill={rim} />
      <circle cx="50" cy="50" r="40" fill={face} />
      <circle cx="50" cy="50" r="40" fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="2.5" strokeDasharray="4 5" />
      <text x="50" y="68" textAnchor="middle" fontSize="52" fontWeight="700" fill={ink} fontFamily="inherit">$</text>
    </svg>
  );
}

/** A coin spinning around its vertical axis. */
export function SpinCoin({ className, tone, seconds = 2.4 }: { className?: string; tone?: CoinTone; seconds?: number }) {
  return (
    <span aria-hidden className={cx("inline-block", className)} style={{ animation: `coin-spin ${seconds}s linear infinite` }}>
      <Coin tone={tone} className="block h-full w-full" />
    </span>
  );
}

const BURST = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2 + 0.3;
  const reach = 70 + (i % 3) * 34;
  return { dx: Math.round(Math.cos(angle) * reach), dy: Math.round(Math.sin(angle) * reach * 0.8 - 40), size: 16 + (i % 3) * 5, tone: i % 4 === 0 ? ("pink" as const) : ("blue" as const) };
});

/** Coins popping out from a point and falling away. Place it where the burst should start. */
export function CoinBurst({ onDone }: { onDone?: () => void }) {
  return (
    <span aria-hidden className="pointer-events-none absolute left-0 top-0 z-20">
      {BURST.map((c, i) => (
        <span key={i} className="absolute left-0 top-0 opacity-0" onAnimationEnd={i === BURST.length - 1 ? onDone : undefined}
          style={{ width: c.size, height: c.size, "--dx": `${c.dx}px`, "--dy": `${c.dy}px`, animation: `coin-pop 1s cubic-bezier(0.2, 0.7, 0.3, 1) ${i * 12}ms forwards` } as CSSProperties}>
          <Coin tone={c.tone} className="block h-full w-full" />
        </span>
      ))}
    </span>
  );
}

/** A dashed track with coins travelling along it while `active`. */
export function CoinTrack({ active, reverse = false, className, tone }: { active: boolean; reverse?: boolean; className?: string; tone?: CoinTone }) {
  return (
    <div aria-hidden className={cx("relative h-6", className)}>
      <span className={cx("absolute inset-x-0 top-1/2 border-t-2 border-dashed", active ? (tone === "pink" ? "border-sun/60" : "border-accent/40") : "border-line-strong")} />
      {active && [0, 0.6, 1.2].map((d) => (
        <span key={d} className="absolute top-1/2 -mt-2 -ml-2 size-4 opacity-0"
          style={{ animation: `travel 1.8s linear ${d}s infinite`, animationDirection: reverse ? "reverse" : "normal" }}>
          <Coin tone={tone} className="block h-full w-full" />
        </span>
      ))}
    </div>
  );
}

/** A jar that fills like liquid. `fill` is 0..1; `back` is an optional paler level behind it (money held but not yet unlocked). */
export function Jar({ fill, back, tone = "blue", highlight = false, small = false, loop = false }: { fill: number; back?: number; tone?: "blue" | "pink" | "navy"; highlight?: boolean; small?: boolean; loop?: boolean }) {
  const pct = Math.max(0, Math.min(1, fill)) * 100;
  const color = tone === "pink" ? "#f08fa3" : tone === "navy" ? "#1e3a8a" : "#3b76f0";
  return (
    <div className={cx("relative mx-auto w-full overflow-hidden rounded-t-lg border-2 bg-surface", small ? "h-20 max-w-[84px] rounded-b-[18px]" : "h-32 max-w-[150px] rounded-b-[26px] sm:h-40", highlight ? "border-accent/50" : "border-line-strong")}>
      {back !== undefined && <div className="absolute inset-x-0 bottom-0 transition-[height] duration-200 ease-linear" style={{ height: `${Math.max(0, Math.min(1, back)) * 100}%`, background: color, opacity: 0.22 }} />}
      <div className="absolute inset-x-0 bottom-0 transition-[height] duration-200 ease-linear" style={loop ? { background: color, animation: "jar-loop 5s ease-in-out infinite" } : { height: `${pct}%`, background: color }}>
        {(loop || pct > 0.5) && (
          <svg viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden className="absolute -top-[9px] left-0 h-[10px] w-[200%]" style={{ animation: "wave-slide 3.2s linear infinite" }}>
            <path d="M0 12 V6 Q12.5 0 25 6 T50 6 T75 6 T100 6 T125 6 T150 6 T175 6 T200 6 V12 Z" fill={color} />
          </svg>
        )}
      </div>
      {/* glass shine */}
      <span aria-hidden className="absolute left-2.5 top-3 h-[55%] w-1.5 rounded-full bg-white/60" />
    </div>
  );
}

function SceneCoin({ path, begin, dur = "2.4s" }: { path: string; begin: string; dur?: string }) {
  return (
    <g opacity="0">
      <circle r="8" fill="#1d4ed8" />
      <circle r="6" fill="#4f8df7" />
      <text y="3.6" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff">$</text>
      <animateMotion dur={dur} begin={begin} repeatCount="indefinite" path={path} />
      <animate attributeName="opacity" dur={dur} begin={begin} repeatCount="indefinite" values="0;1;1;0" keyTimes="0;0.12;0.85;1" />
    </g>
  );
}

function Box({ x, label, kind }: { x: number; label: string; kind: "wallet" | "vault" }) {
  return (
    <g>
      <rect x={x} y="26" width="46" height="40" rx="9" fill={kind === "vault" ? "#eaf1ff" : "#ffffff"} stroke={kind === "vault" ? "#1d4ed8" : "#ccd4e4"} strokeWidth="1.6" />
      {kind === "vault" ? (
        <g stroke="#1d4ed8" strokeWidth="1.8" fill="none" strokeLinecap="round">
          <rect x={x + 15} y="44" width="16" height="12" rx="2.5" fill="#1d4ed8" />
          <path d={`M${x + 18} 44 v-4 a5 5 0 0 1 10 0 v4`} />
        </g>
      ) : (
        <g>
          <rect x={x + 11} y="38" width="24" height="17" rx="4" fill="#0b1b4d" />
          <circle cx={x + 29} cy="46.5" r="2.4" fill="#f08fa3" />
        </g>
      )}
      <text x={x + 23} y="80" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#55617a">{label}</text>
    </g>
  );
}

/** Three small looping scenes for the "How it works" steps. */
export function StepArt({ step }: { step: 1 | 2 | 3 }) {
  return (
    <svg viewBox="0 0 220 92" aria-hidden className="h-auto w-full">
      {step === 1 && (
        <>
          <Box x={14} label="Payer" kind="wallet" />
          <Box x={160} label="Contract" kind="vault" />
          <path d="M66 46 H154" stroke="#ccd4e4" strokeWidth="2" strokeDasharray="3 6" strokeLinecap="round" />
          <SceneCoin path="M62 46 H158" begin="0s" />
          <SceneCoin path="M62 46 H158" begin="0.8s" />
          <SceneCoin path="M62 46 H158" begin="1.6s" />
        </>
      )}
      {step === 2 && (
        <>
          <circle cx="110" cy="38" r="24" fill="#ffffff" stroke="#1d4ed8" strokeWidth="2.4" />
          {[0, 90, 180, 270].map((a) => <line key={a} x1="110" y1="18" x2="110" y2="22" stroke="#0b1b4d" strokeWidth="2" strokeLinecap="round" transform={`rotate(${a} 110 38)`} />)}
          <line x1="110" y1="38" x2="110" y2="24" stroke="#0b1b4d" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="110" y1="38" x2="110" y2="19" stroke="#e8708a" strokeWidth="1.8" strokeLinecap="round">
            <animateTransform attributeName="transform" type="rotate" from="0 110 38" to="360 110 38" dur="4s" repeatCount="indefinite" />
          </line>
          <circle cx="110" cy="38" r="2.6" fill="#0b1b4d" />
          <rect x="40" y="74" width="140" height="7" rx="3.5" fill="#e3e8f1" />
          <rect x="40" y="74" width="0" height="7" rx="3.5" fill="#1d4ed8">
            <animate attributeName="width" values="0;140;140" keyTimes="0;0.9;1" dur="4s" repeatCount="indefinite" />
          </rect>
        </>
      )}
      {step === 3 && (
        <>
          <Box x={14} label="Contract" kind="vault" />
          <Box x={160} label="Recipient" kind="wallet" />
          <path d="M66 46 H154" stroke="#ccd4e4" strokeWidth="2" strokeDasharray="3 6" strokeLinecap="round" />
          <SceneCoin path="M62 46 Q110 8 158 46" begin="0s" dur="2s" />
          <SceneCoin path="M62 46 Q110 8 158 46" begin="1s" dur="2s" />
          <g>
            <circle cx="200" cy="26" r="8" fill="#1d4ed8" />
            <path d="M196 26 l3 3 l5 -6" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <animate attributeName="opacity" values="0.3;1;1;0.3" keyTimes="0;0.4;0.8;1" dur="2s" repeatCount="indefinite" />
          </g>
        </>
      )}
    </svg>
  );
}
