"use client";

// The landing page's signature visual: a crisp watch on a navy panel, with a small
// product card overlapping it. The card is an illustration of what the dashboard
// shows; it is labelled as an example and its numbers are not live data.

import { useEffect, useState } from "react";
import { ProgressBar } from "@/components/dash-visuals";
import { StatusBadge } from "@/components/ui";

const TICKS = Array.from({ length: 60 }, (_, i) => i);

function Watch() {
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full" role="img" aria-label="A watch face whose second hand is moving">
      <defs>
        <filter id="watch-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      {/* strap */}
      <rect x="140" y="-10" width="120" height="160" rx="26" fill="#2b4fb8" />
      <rect x="140" y="250" width="120" height="160" rx="26" fill="#2b4fb8" />
      <rect x="152" y="14" width="96" height="116" rx="18" fill="none" stroke="#5b83e6" strokeWidth="2" strokeDasharray="5 6" />
      <rect x="152" y="270" width="96" height="116" rx="18" fill="none" stroke="#5b83e6" strokeWidth="2" strokeDasharray="5 6" />
      {/* soft shadow under the case */}
      <ellipse cx="204" cy="226" rx="150" ry="146" fill="#000000" opacity="0.3" filter="url(#watch-shadow)" />
      {/* crown */}
      <rect x="344" y="186" width="22" height="28" rx="5" fill="#b9caf5" />
      {/* case and face */}
      <circle cx="200" cy="200" r="152" fill="#dbe6ff" />
      <circle cx="200" cy="200" r="140" fill="#c4d4fa" />
      <circle cx="200" cy="200" r="130" fill="#ffffff" />
      <path d="M 82 150 A 130 130 0 0 1 150 84" fill="none" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" opacity="0.7" transform="translate(0 0)" />
      {/* minute and hour marks */}
      {TICKS.map((i) => {
        const hour = i % 5 === 0;
        return (
          <line key={i} x1="200" x2="200" y1={hour ? 76 : 80} y2={hour ? 92 : 88} stroke={hour ? "#0b1b4d" : "#9aa8c9"}
            strokeWidth={hour ? 3.5 : 1.5} strokeLinecap="round" transform={`rotate(${i * 6} 200 200)`} />
        );
      })}
      <g fontFamily="inherit" fontWeight="600" fill="#0b1b4d" textAnchor="middle" fontSize="24">
        <text x="200" y="128">12</text>
        <text x="288" y="209">3</text>
        <text x="200" y="291">6</text>
        <text x="112" y="209">9</text>
      </g>
      <text x="200" y="164" textAnchor="middle" fontSize="9.5" fontWeight="600" letterSpacing="2.4" fill="#74809a">STREAMING STIPENDS</text>
      <text x="200" y="250" textAnchor="middle" fontSize="9.5" fontWeight="600" letterSpacing="2.4" fill="#74809a">PAY BY THE SECOND</text>
      {/* hands: 10:10 */}
      <line x1="200" y1="200" x2="200" y2="140" stroke="#0b1b4d" strokeWidth="9" strokeLinecap="round" transform="rotate(305 200 200)" />
      <line x1="200" y1="200" x2="200" y2="108" stroke="#0b1b4d" strokeWidth="6" strokeLinecap="round" transform="rotate(60 200 200)" />
      {/* second hand: one full turn a minute */}
      <g style={{ transformBox: "view-box", transformOrigin: "200px 200px", animation: "sweep 60s linear infinite" }}>
        <line x1="200" y1="224" x2="200" y2="82" stroke="#e8708a" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="200" cy="224" r="5" fill="#e8708a" />
      </g>
      <circle cx="200" cy="200" r="9" fill="#0b1b4d" />
      <circle cx="200" cy="200" r="3.5" fill="#e8708a" />
    </svg>
  );
}

const RATE = 300 / (30 * 86_400); // USDC per second for the example stream

/** A small illustration of a stream card. Its number ticks at the example's real rate. */
function ExampleCard() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const id = window.setInterval(() => setElapsed((performance.now() - start) / 1000), 100);
    return () => window.clearInterval(id);
  }, []);
  const unlocked = 142 + RATE * elapsed;

  return (
    <div className="w-full max-w-[330px] rounded-xl border border-line bg-surface p-4 shadow-[0_12px_32px_rgb(11_27_77/0.18)]">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-muted">Stream #1042</p>
        <StatusBadge status="streaming" live />
      </div>
      <p className="mt-3 text-xs text-muted">Available to withdraw</p>
      <p className="num mt-0.5 text-[28px] font-semibold leading-none tracking-tight text-ink" aria-hidden>
        {unlocked.toFixed(6)} <span className="text-sm font-medium text-muted">USDC</span>
      </p>
      <ProgressBar value={unlocked / 300} className="mt-4" />
      <div className="num mt-2 flex justify-between text-xs text-muted">
        <span>{((unlocked / 300) * 100).toFixed(1)}% unlocked</span>
        <span>of 300.00 USDC</span>
      </div>
      <p className="mt-3 border-t border-line pt-2.5 text-[11px] text-faint">Illustrative example, not live data</p>
    </div>
  );
}

export function HeroVisual() {
  return (
    <div className="relative pb-10 lg:pb-0">
      <div className="relative mx-auto aspect-square w-full max-w-[520px] overflow-hidden rounded-[28px] bg-forest lg:ml-auto">
        <div aria-hidden className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "40px 40px" }} />
        <div className="absolute right-[5%] top-[5%] w-[76%]"><Watch /></div>
      </div>
      <div className="absolute -bottom-2 left-3 sm:left-6 lg:-bottom-4 lg:-left-8">
        <ExampleCard />
      </div>
    </div>
  );
}
