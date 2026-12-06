"use client";

// An interactive, wallet-free simulation of one stream, for the landing page.
// It uses the same formula as the contract (deposit * elapsed / duration,
// rounded down) so what visitors play with is what the contract does.
// Nothing here touches a blockchain.

import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, Ban, Pause, Play, RotateCcw } from "lucide-react";
import { formatDuration } from "@/lib/stream-math";
import { formatUsdc } from "@/lib/usdc";
import { CoinTrack, Jar } from "@/components/money";

const UNIT = BigInt(1_000_000);
const PLAY_SECONDS = 14; // a full stream plays back in this many real seconds

type Sim = { elapsed: number; withdrawn: bigint; canceledAt: number | null };
const START: Sim = { elapsed: 0, withdrawn: BigInt(0), canceledAt: null };

function Vessel({ label, sub, amount, fill, back, tone, highlight = false }: { label: string; sub: string; amount: bigint; fill: number; back?: number; tone: "blue" | "pink" | "navy"; highlight?: boolean }) {
  return (
    <div className="flex-1 text-center">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-faint">{label}</p>
      <Jar fill={fill} back={back} tone={tone} highlight={highlight} />
      <p className="num mt-3 text-lg font-semibold sm:text-2xl">{formatUsdc(amount)}</p>
      <p className="text-xs text-muted">{sub}</p>
    </div>
  );
}

export function StreamSimulator() {
  const [amount, setAmount] = useState(300);
  const [days, setDays] = useState(30);
  const [sim, setSim] = useState<Sim>(START);
  const [playing, setPlaying] = useState(false);
  const [pulse, setPulse] = useState<null | "withdraw" | "cancel">(null); // a short burst of coins after an action
  const last = useRef(0);

  const duration = days * 86_400;
  const deposit = BigInt(amount) * UNIT;
  const ended = sim.elapsed >= duration;
  const stopAt = sim.canceledAt ?? duration;
  const effective = Math.min(sim.elapsed, stopAt);

  // The contract's formula.
  const unlocked = effective >= duration ? deposit : (deposit * BigInt(Math.floor(effective))) / BigInt(duration);
  const withdrawable = unlocked - sim.withdrawn;
  const refunded = sim.canceledAt === null ? BigInt(0) : deposit - unlocked;
  const stillLocked = deposit - unlocked - refunded;
  const streaming = playing && sim.canceledAt === null && !ended;

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    last.current = performance.now();
    const step = (now: number) => {
      const dt = (now - last.current) / 1000;
      last.current = now;
      setSim((s) => {
        const next = Math.min(duration, s.elapsed + (dt * duration) / PLAY_SECONDS);
        return { ...s, elapsed: next };
      });
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, duration]);

  useEffect(() => {
    if (!pulse) return;
    const t = setTimeout(() => setPulse(null), 1700);
    return () => clearTimeout(t);
  }, [pulse]);

  const finished = ended || sim.canceledAt !== null;
  const reset = () => { setPlaying(false); setPulse(null); setSim(START); };

  return (
    <div className="card overflow-hidden">
      <div className="grid gap-6 border-b border-line p-5 sm:grid-cols-2 sm:p-7">
        <div>
          <div className="flex items-baseline justify-between">
            <label className="label mb-0" htmlFor="sim-amount">Stipend amount</label>
            <span className="num text-sm font-semibold">{amount.toLocaleString("en-US")} USDC</span>
          </div>
          <input id="sim-amount" type="range" min={50} max={2000} step={50} value={amount} className="range mt-3"
            onChange={(e) => { setAmount(Number(e.target.value)); reset(); }} />
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label className="label mb-0" htmlFor="sim-days">Streamed over</label>
            <span className="num text-sm font-semibold">{days} day{days === 1 ? "" : "s"}</span>
          </div>
          <input id="sim-days" type="range" min={1} max={90} step={1} value={days} className="range mt-3"
            onChange={(e) => { setDays(Number(e.target.value)); reset(); }} />
        </div>
        <p className="num text-sm text-muted sm:col-span-2">
          That is <span className="font-semibold text-accent">{formatUsdc(deposit / BigInt(duration), 2)} USDC every second</span>
          {" · "}{formatUsdc((deposit * BigInt(3600)) / BigInt(duration))} per hour · {formatUsdc(deposit / BigInt(days))} per day
        </p>
      </div>

      <div className="flex items-center justify-center gap-1 p-5 sm:gap-3 sm:p-7">
        <Vessel tone="pink" label="Payer" sub={sim.canceledAt === null ? "refund on cancel" : "got the refund"} amount={refunded} fill={Number(refunded) / Number(deposit)} />
        <CoinTrack className="w-8 shrink-0 sm:w-16" active={pulse === "cancel"} reverse tone="pink" />
        <Vessel highlight tone="blue" label="Stream contract" sub="unlocked, not yet withdrawn" amount={withdrawable} fill={Number(withdrawable) / Number(deposit)} back={Number(withdrawable + stillLocked) / Number(deposit)} />
        <CoinTrack className="w-8 shrink-0 sm:w-16" active={pulse === "withdraw"} />
        <Vessel tone="navy" label="Recipient wallet" sub="withdrawn" amount={sim.withdrawn} fill={Number(sim.withdrawn) / Number(deposit)} />
      </div>

      <div className="border-t border-line p-5 sm:p-7">
        <div className="flex items-center justify-between text-xs text-muted">
          <span>Day 0</span>
          <span className="num font-medium text-ink">
            {sim.canceledAt !== null ? `Canceled after ${formatDuration(sim.canceledAt)}` : ended ? "Fully unlocked" : `${formatDuration(sim.elapsed)} elapsed`}
          </span>
          <span>Day {days}</span>
        </div>
        <input type="range" aria-label="Time" min={0} max={duration} step={Math.max(1, Math.floor(duration / 1000))} value={sim.elapsed} className="range mt-2"
          disabled={sim.canceledAt !== null}
          onChange={(e) => { setPlaying(false); setSim((s) => ({ ...s, elapsed: Math.max(Number(e.target.value), 0), withdrawn: BigInt(0) })); }} />

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-primary" disabled={finished} onClick={() => setPlaying(!playing)}>
            {streaming ? <Pause className="size-4" /> : <Play className="size-4" fill="currentColor" />}
            {streaming ? "Pause time" : ended ? "Stream finished" : sim.canceledAt !== null ? "Stream canceled" : sim.elapsed > 0 ? "Resume time" : "Start the stream"}
          </button>
          <button type="button" className="btn btn-ghost" disabled={withdrawable === BigInt(0)}
            onClick={() => { setPulse("withdraw"); setSim((s) => ({ ...s, withdrawn: s.withdrawn + withdrawable })); }}>
            <ArrowDownToLine className="size-4" /> Withdraw {withdrawable > BigInt(0) ? formatUsdc(withdrawable) : ""}
          </button>
          <button type="button" className="btn btn-danger" disabled={finished || sim.elapsed === 0}
            onClick={() => { setPlaying(false); setPulse("cancel"); setSim((s) => ({ ...s, canceledAt: s.elapsed })); }}>
            <Ban className="size-4" /> Cancel as payer
          </button>
          <button type="button" className="btn btn-ghost ml-auto" onClick={reset}><RotateCcw className="size-4" /> Reset</button>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-faint">
          A simulation running in your browser with the contract&rsquo;s own formula. Time is sped up; no wallet or network is involved.
          {sim.canceledAt !== null && " After a cancel, the recipient keeps what had unlocked and the payer gets the rest back — the two always add up to the original amount."}
        </p>
      </div>
    </div>
  );
}
