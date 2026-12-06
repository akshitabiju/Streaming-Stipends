// Small presentational pieces for the dashboard. Nothing here reads or changes an
// amount; every figure is passed in already computed.

import { cx } from "@/components/ui";

/** A small coloured disc derived from a wallet address, so parties are recognisable at a glance. */
export function Avatar({ address, size = 20 }: { address: string; size?: number }) {
  const n = Number.parseInt(address.slice(2, 10), 16) || 0;
  const a = 215 + (n % 40); // stays inside the blue family
  const b = 330 + ((n >> 9) % 30); // with a touch of the pink accent
  return (
    <span aria-hidden className="inline-block shrink-0 rounded-full"
      style={{ width: size, height: size, background: `linear-gradient(135deg, hsl(${a} 75% 58%), hsl(${b % 360} 70% 70%))` }} />
  );
}

/** A thin progress bar. `value` is 0..1. */
export function ProgressBar({ value, className, live = false }: { value: number; className?: string; live?: boolean }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className={cx("h-1.5 w-full overflow-hidden rounded-full bg-line", className)} role="presentation">
      <div className={cx("h-full rounded-full bg-accent", live && "bar-live")} style={{ width: `${pct}%` }} />
    </div>
  );
}

export type Segment = { label: string; pct: number; className: string; value: string };

/** One bar split into labelled segments, with a legend below. Percentages should add up to ~100. */
export function SegmentedBar({ segments }: { segments: Segment[] }) {
  return (
    <div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-line" role="img"
        aria-label={segments.map((s) => `${s.label} ${s.value} USDC`).join(", ")}>
        {segments.map((s) => (
          <div key={s.label} className={cx("h-full transition-[width] duration-200 ease-linear", s.className)} style={{ width: `${Math.max(0, s.pct)}%` }} />
        ))}
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        {segments.map((s) => (
          <div key={s.label} className="flex items-baseline gap-2">
            <span aria-hidden className={cx("size-2.5 shrink-0 translate-y-[1px] rounded-sm", s.className)} />
            <dt className="text-muted">{s.label}</dt>
            <dd className="num ml-auto font-medium sm:ml-0">{s.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
