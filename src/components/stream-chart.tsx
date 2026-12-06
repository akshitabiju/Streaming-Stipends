"use client";

import { useRef, useState } from "react";
import { formatDateTime, streamedAt, type Stream } from "@/lib/stream-math";
import { formatUsdc } from "@/lib/usdc";

const W = 600;
const H = 120;
const PAD = 6;

/**
 * The stream drawn as a line: time left to right, unlocked amount bottom to
 * top. The filled part is what has unlocked so far; the darker band at the
 * bottom is what was already withdrawn. Move the pointer (or a finger) across
 * it to read the unlocked amount at any moment, past or future.
 */
export function StreamChart({ stream: s, now }: { stream: Stream; now: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null); // 0..1 across the chart

  const start = s.startTime * 1000;
  const end = s.endTime * 1000;
  const span = Math.max(1, end - start);
  // A canceled stream never reached its original total: scale to what it did reach.
  const top = s.deposit > BigInt(0) ? s.deposit : BigInt(1);

  const x = (t: number) => PAD + ((Math.min(Math.max(t, start), end) - start) / span) * (W - PAD * 2);
  const y = (amount: bigint) => H - PAD - (Number((amount * BigInt(10_000)) / top) / 10_000) * (H - PAD * 2);

  const nowT = Math.min(Math.max(now || start, start), end);
  const nowAmount = now > 0 ? streamedAt(s, now) : s.streamed;
  const baseline = H - PAD;

  const hoverT = hover === null ? null : start + hover * span;
  // "What would have unlocked at that time" ignores the cancel flag only for times before the cancel.
  const hoverAmount = hoverT === null ? null : streamedAt({ ...s, canceled: false }, hoverT);

  function move(clientX: number) {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    setHover(Math.min(1, Math.max(0, (clientX - box.left) / box.width)));
  }

  return (
    <div className="relative mt-4 select-none">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-28 w-full touch-none cursor-crosshair rounded-xl bg-raised/60"
        role="img" aria-label={`Stream ${s.id} unlock chart: ${formatUsdc(nowAmount)} of ${formatUsdc(s.deposit)} USDC unlocked`}
        onPointerMove={(e) => move(e.clientX)} onPointerDown={(e) => move(e.clientX)} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={`fill-${s.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2563eb" stopOpacity="0.28" />
            <stop offset="1" stopColor="#2563eb" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        {/* full schedule */}
        <path d={`M${x(start)},${baseline} L${x(end)},${y(s.deposit)}`} stroke="#74809a" strokeWidth="1.5" strokeDasharray="4 5" fill="none" vectorEffect="non-scaling-stroke" />
        {/* unlocked so far */}
        <path d={`M${x(start)},${baseline} L${x(nowT)},${y(nowAmount)} L${x(nowT)},${baseline} Z`} fill={`url(#fill-${s.id})`} />
        <path d={`M${x(start)},${baseline} L${x(nowT)},${y(nowAmount)}`} stroke="#1d4ed8" strokeWidth="2.5" fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {/* already withdrawn */}
        {s.withdrawn > BigInt(0) && (
          <rect x={PAD} y={y(s.withdrawn)} width={x(nowT) - PAD} height={baseline - y(s.withdrawn)} fill="#2563eb" fillOpacity="0.28" />
        )}
        {/* now */}
        <line x1={x(nowT)} x2={x(nowT)} y1={PAD} y2={baseline} stroke="#2563eb" strokeWidth="1" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
        {hoverT !== null && (
          <line x1={x(hoverT)} x2={x(hoverT)} y1={PAD} y2={baseline} stroke="#0f172a" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        )}
      </svg>

      {/* markers are HTML so they stay round while the SVG stretches */}
      <span aria-hidden className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-accent shadow-sm"
        style={{ left: `${(x(nowT) / W) * 100}%`, top: `${(y(nowAmount) / H) * 100}%` }} />

      {hoverT !== null && hoverAmount !== null && (
        <div className="pointer-events-none absolute -top-2 z-10 -translate-y-full whitespace-nowrap rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs shadow-lg"
          style={{ left: `${Math.min(86, Math.max(14, hover! * 100))}%`, transform: "translate(-50%, -100%)" }}>
          <p className="text-muted">{formatDateTime(Math.floor(hoverT / 1000))}{hoverT > (now || 0) ? " · projected" : ""}</p>
          <p className="num font-semibold">{formatUsdc(hoverAmount, 2)} USDC unlocked</p>
        </div>
      )}

      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-faint">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-[#1d4ed8]" /> Unlocked</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[#2563eb]/30" /> Withdrawn</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0 w-4 border-t border-dashed border-faint" /> Schedule</span>
        <span className="ml-auto hidden sm:inline">Move across the chart to see any moment</span>
      </div>
    </div>
  );
}
