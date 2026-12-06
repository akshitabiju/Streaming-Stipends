"use client";

// The brand object: a watch built from stacked layers in real 3D space, so it has
// thickness and parallax. It rocks gently by itself, follows the pointer when hovered,
// and its hands show the actual time. With `progress` (0..1) the bezel doubles as a
// progress ring. It is decoration plus one optional figure; it computes no amounts.

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";

const TICKS = Array.from({ length: 60 }, (_, i) => i);
const EDGE = [-20, -17, -14, -11, -8, -5, -2]; // stacked copies of the case give it a visible side

/** One flat layer of the watch, placed at a depth. Depth scales with the watch's size. */
function Layer({ z, children }: { z: number; children: ReactNode }) {
  return (
    <svg viewBox="0 0 400 400" aria-hidden className="absolute inset-0 h-full w-full overflow-visible" style={{ transform: `translateZ(${z / 4}cqw)` }}>
      {children}
    </svg>
  );
}

/** A hand that turns once every `seconds`, starting from the angle given by a CSS variable. */
const turning = (seconds: number, delayVar: string): CSSProperties => ({
  transformBox: "view-box",
  transformOrigin: "200px 200px",
  animationName: "sweep",
  animationDuration: `${seconds}s`,
  animationTimingFunction: "linear",
  animationIterationCount: "infinite",
  animationDelay: `var(${delayVar})`,
});

export function Watch3D({ progress, label = "A watch with moving hands" }: { progress?: number; label?: string }) {
  const id = useId().replace(/:/g, "");
  const tiltRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number } | null>(null);

  // Set the hands to the real time once, on the client. Written straight to CSS
  // variables so the server-rendered markup and the first client render match.
  useEffect(() => {
    const el = tiltRef.current;
    if (!el) return;
    const d = new Date();
    const s = d.getSeconds() + d.getMilliseconds() / 1000;
    const m = d.getMinutes() * 60 + s;
    const h = (d.getHours() % 12) * 3600 + m;
    el.style.setProperty("--watch-s", `-${s}s`);
    el.style.setProperty("--watch-m", `-${m}s`);
    el.style.setProperty("--watch-h", `-${h}s`);
  }, []);

  const R = 145.5;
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

          {/* soft shadow on the surface behind */}
          <Layer z={-90}>
            <defs><filter id={`${id}-blur`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16" /></filter></defs>
            <circle cx="214" cy="230" r="150" fill="#1e3a8a" opacity="0.16" filter={`url(#${id}-blur)`} />
          </Layer>

          {/* orbits */}
          <Layer z={-44}>
            <g transform="rotate(-20 200 200)">
              <ellipse cx="200" cy="200" rx="192" ry="70" fill="none" stroke="#b9c9f0" strokeWidth="1.5" strokeDasharray="3 7" />
              <circle r="6.5" fill="#1d4ed8">
                <animateMotion dur="9s" repeatCount="indefinite" path="M 8 200 a 192 70 0 1 0 384 0 a 192 70 0 1 0 -384 0" />
              </circle>
            </g>
            <g transform="rotate(28 200 200)">
              <ellipse cx="200" cy="200" rx="178" ry="54" fill="none" stroke="#f3c3ce" strokeWidth="1.5" strokeDasharray="3 7" />
              <circle r="5.5" fill="#e8708a">
                <animateMotion dur="13s" repeatCount="indefinite" path="M 22 200 a 178 54 0 1 1 356 0 a 178 54 0 1 1 -356 0" />
              </circle>
            </g>
          </Layer>

          {/* strap */}
          <Layer z={-24}>
            <defs>
              <linearGradient id={`${id}-strap`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#1e40af" /><stop offset="0.5" stopColor="#3b6ef0" /><stop offset="1" stopColor="#1e40af" />
              </linearGradient>
            </defs>
            <rect x="146" y="-14" width="108" height="170" rx="24" fill={`url(#${id}-strap)`} />
            <rect x="146" y="244" width="108" height="170" rx="24" fill={`url(#${id}-strap)`} />
            <path d="M160 6 V134 M240 6 V134 M160 266 V394 M240 266 V394" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.5" strokeDasharray="5 6" />
          </Layer>

          {/* the side of the case */}
          {EDGE.map((z) => (
            <Layer key={z} z={z}>
              <rect x="342" y="183" width="26" height="34" rx="7" fill="#7f9be0" />
              <circle cx="200" cy="200" r="150" fill="#8ea8e8" />
            </Layer>
          ))}

          {/* bezel and dial */}
          <Layer z={0}>
            <defs>
              <linearGradient id={`${id}-bezel`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ffffff" /><stop offset="0.45" stopColor="#d6e1fb" /><stop offset="1" stopColor="#9db5ee" />
              </linearGradient>
              <radialGradient id={`${id}-dial`} cx="0.42" cy="0.38" r="0.75">
                <stop offset="0" stopColor="#ffffff" /><stop offset="0.7" stopColor="#f4f7ff" /><stop offset="1" stopColor="#dfe8fc" />
              </radialGradient>
            </defs>
            <rect x="342" y="183" width="26" height="34" rx="7" fill={`url(#${id}-bezel)`} />
            <circle cx="200" cy="200" r="150" fill={`url(#${id}-bezel)`} />
            {shown !== null && (
              <g transform="rotate(-90 200 200)">
                <circle cx="200" cy="200" r={R} fill="none" stroke="#1d4ed8" strokeOpacity="0.16" strokeWidth="8" />
                <circle cx="200" cy="200" r={R} fill="none" stroke="#1d4ed8" strokeWidth="8" strokeLinecap="round"
                  strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - shown)} style={{ transition: "stroke-dashoffset 0.3s linear" }} />
              </g>
            )}
            <circle cx="200" cy="200" r="134" fill={`url(#${id}-dial)`} />
            <circle cx="200" cy="200" r="134" fill="none" stroke="#b7c8ef" strokeWidth="1.5" />
          </Layer>

          {/* hour and minute marks */}
          <Layer z={6}>
            {TICKS.map((i) => (i % 5 === 0 ? (
              <rect key={i} x={i === 0 ? 196 : 197.5} y="76" width={i === 0 ? 8 : 5} height="22" rx="2.5" fill={i === 0 ? "#e8708a" : "#0b1b4d"} transform={`rotate(${i * 6} 200 200)`} />
            ) : (
              <line key={i} x1="200" x2="200" y1="78" y2="85" stroke="#a7b5d6" strokeWidth="1.5" strokeLinecap="round" transform={`rotate(${i * 6} 200 200)`} />
            )))}
          </Layer>

          {/* hands */}
          <Layer z={15}>
            <line x1="200" y1="216" x2="200" y2="130" stroke="#0b1b4d" strokeWidth="9" strokeLinecap="round" style={turning(43_200, "--watch-h")} />
            <line x1="200" y1="220" x2="200" y2="98" stroke="#0b1b4d" strokeWidth="6" strokeLinecap="round" style={turning(3600, "--watch-m")} />
          </Layer>
          <Layer z={22}>
            <g style={turning(60, "--watch-s")}>
              <line x1="200" y1="238" x2="200" y2="86" stroke="#e8708a" strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="200" cy="238" r="5" fill="#e8708a" />
            </g>
            <circle cx="200" cy="200" r="9" fill="#0b1b4d" />
            <circle cx="200" cy="200" r="3.5" fill="#e8708a" />
          </Layer>

          {/* glass */}
          <Layer z={30}>
            <circle cx="200" cy="200" r="134" fill="#ffffff" opacity="0.07" />
            <path d="M 96 152 A 116 116 0 0 1 176 88" fill="none" stroke="#ffffff" strokeWidth="13" strokeLinecap="round" opacity="0.6" />
            <path d="M 88 186 A 114 114 0 0 1 90 170" fill="none" stroke="#ffffff" strokeWidth="9" strokeLinecap="round" opacity="0.45" />
          </Layer>
        </div>
      </div>
    </div>
  );
}
