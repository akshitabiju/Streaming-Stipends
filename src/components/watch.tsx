"use client";

// The brand object: a plain navy-black clock. It is a thick disc built from a few
// stacked layers, so it has real depth; it rocks gently by itself, follows the pointer
// when hovered, shows the actual time, and its second hand ticks once a second.
// With `progress` (0..1) a blue arc on the rim shows that figure.
// It is decoration plus one optional figure; it computes no amounts.

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SpinCoin } from "@/components/money";

const TICKS = Array.from({ length: 60 }, (_, i) => i);
const EDGE = [-18, -14, -10, -6, -2]; // stacked copies of the case give it a visible side

/** One flat layer of the clock, placed at a depth. Depth scales with the clock's size. */
function Layer({ z, children }: { z: number; children: ReactNode }) {
  return (
    <svg viewBox="0 0 400 400" aria-hidden className="absolute inset-0 h-full w-full overflow-visible" style={{ transform: `translateZ(${z / 4}cqw)` }}>
      {children}
    </svg>
  );
}

/** A hand that turns once every `seconds`, starting from the angle given by a CSS variable. */
const turning = (seconds: number, delayVar: string, timing = "linear"): CSSProperties => ({
  transformBox: "view-box",
  transformOrigin: "200px 200px",
  animationName: "sweep",
  animationDuration: `${seconds}s`,
  animationTimingFunction: timing,
  animationIterationCount: "infinite",
  animationDelay: `var(${delayVar})`,
});

export function Watch3D({ progress, coins = true, label = "A clock with moving hands" }: { progress?: number; coins?: boolean; label?: string }) {
  const id = useId().replace(/:/g, "");
  const tiltRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number } | null>(null);

  // Set the hands to the real time once, on the client. Written straight to CSS
  // variables so the server-rendered markup and the first client render match.
  useEffect(() => {
    const el = tiltRef.current;
    if (!el) return;
    const d = new Date();
    const s = d.getSeconds();
    const m = d.getMinutes() * 60 + s;
    const h = (d.getHours() % 12) * 3600 + m;
    el.style.setProperty("--watch-s", `-${s}s`);
    el.style.setProperty("--watch-m", `-${m}s`);
    el.style.setProperty("--watch-h", `-${h}s`);
  }, []);

  const R = 142;
  const CIRC = 2 * Math.PI * R;
  const shown = progress === undefined ? null : Math.max(0, Math.min(1, progress));

  return (
    <div role="img" aria-label={label} className="relative h-full w-full touch-none" style={{ containerType: "inline-size" }}
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - box.left) / box.width - 0.5;
        const y = (e.clientY - box.top) / box.height - 0.5;
        setTilt({ rx: -y * 34, ry: x * 40 });
      }}
      onPointerLeave={() => setTilt(null)}>
      <div className="absolute inset-0" style={{ perspective: "300cqw" }}>
        <div ref={tiltRef} className="absolute inset-0"
          style={{
            transformStyle: "preserve-3d",
            ...(tilt
              ? { transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`, transition: "transform 0.12s ease-out" }
              : { animation: "watch-rock 8s ease-in-out infinite alternate" }),
          }}>

          {/* soft shadow behind */}
          <Layer z={-90}>
            <defs><filter id={`${id}-blur`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16" /></filter></defs>
            <circle cx="212" cy="228" r="150" fill="#0b1330" opacity="0.28" filter={`url(#${id}-blur)`} />
          </Layer>

          {/* coins circling the clock on a tilted orbit: they pass behind it and in front of it */}
          {coins && (
            <div className="absolute inset-0" style={{ transformStyle: "preserve-3d", transform: "rotateX(74deg) rotateZ(-12deg)" }}>
              <div className="absolute -inset-[9%] rounded-full border-2 border-dashed border-[#b9c9f0]" />
              <div className="absolute inset-0" style={{ transformStyle: "preserve-3d", animation: "orbit-spin 11s linear infinite" }}>
                {[0, 120, 240].map((a, i) => (
                  <div key={a} className="absolute left-1/2 top-1/2 -ml-[6.5%] -mt-[6.5%] aspect-square w-[13%]"
                    style={{ transformStyle: "preserve-3d", transform: `rotateZ(${a}deg) translateX(59cqw) rotateX(-90deg)` }}>
                    <SpinCoin tone={i === 2 ? "pink" : "blue"} seconds={2 + i * 0.5} className="h-full w-full" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* the side of the case */}
          {EDGE.map((z) => (
            <Layer key={z} z={z}>
              <circle cx="200" cy="200" r="150" fill="#060a18" />
            </Layer>
          ))}

          {/* case and dial */}
          <Layer z={0}>
            <defs>
              <linearGradient id={`${id}-case`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#3a4a78" /><stop offset="0.5" stopColor="#141c3a" /><stop offset="1" stopColor="#070b1a" />
              </linearGradient>
              <radialGradient id={`${id}-dial`} cx="0.4" cy="0.35" r="0.8">
                <stop offset="0" stopColor="#24356b" /><stop offset="0.6" stopColor="#131d44" /><stop offset="1" stopColor="#0a1029" />
              </radialGradient>
            </defs>
            <circle cx="200" cy="200" r="150" fill={`url(#${id}-case)`} />
            <circle cx="200" cy="200" r="133" fill={`url(#${id}-dial)`} />
            <circle cx="200" cy="200" r="133" fill="none" stroke="#05081a" strokeWidth="2" />
            {shown !== null && (
              <g transform="rotate(-90 200 200)">
                <circle cx="200" cy="200" r={R} fill="none" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="7" />
                <circle cx="200" cy="200" r={R} fill="none" stroke="#5b9dff" strokeWidth="7" strokeLinecap="round"
                  strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - shown)} style={{ transition: "stroke-dashoffset 0.3s linear" }} />
              </g>
            )}
          </Layer>

          {/* hour and minute marks */}
          <Layer z={5}>
            {TICKS.map((i) => (i % 5 === 0 ? (
              <rect key={i} x="197.5" y="78" width="5" height={i % 15 === 0 ? 24 : 18} rx="2.5" fill={i === 0 ? "#f08fa3" : "#ffffff"} transform={`rotate(${i * 6} 200 200)`} />
            ) : (
              <line key={i} x1="200" x2="200" y1="79" y2="85" stroke="#7f8fbd" strokeWidth="1.5" strokeLinecap="round" transform={`rotate(${i * 6} 200 200)`} />
            )))}
          </Layer>

          {/* hands */}
          <Layer z={13}>
            <line x1="200" y1="214" x2="200" y2="132" stroke="#ffffff" strokeWidth="8" strokeLinecap="round" style={turning(43_200, "--watch-h")} />
            <line x1="200" y1="218" x2="200" y2="100" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" style={turning(3600, "--watch-m")} />
          </Layer>
          <Layer z={19}>
            {/* the second hand ticks: sixty steps a minute */}
            <g style={turning(60, "--watch-s", "steps(60, end)")}>
              <line x1="200" y1="236" x2="200" y2="88" stroke="#f08fa3" strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="200" cy="236" r="5" fill="#f08fa3" />
            </g>
            <circle cx="200" cy="200" r="9" fill="#ffffff" />
            <circle cx="200" cy="200" r="3.5" fill="#f08fa3" />
          </Layer>

          {/* glass */}
          <Layer z={26}>
            <path d="M 96 152 A 116 116 0 0 1 176 88" fill="none" stroke="#ffffff" strokeWidth="11" strokeLinecap="round" opacity="0.16" />
          </Layer>
        </div>
      </div>
    </div>
  );
}
