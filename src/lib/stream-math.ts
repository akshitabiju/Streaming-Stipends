// Client-side mirror of the contract's stream maths, used ONLY to make the
// numbers on screen tick between refreshes. The contract is the source of
// truth: every withdraw / cancel is computed on-chain at the block's time.

export type Stream = {
  id: bigint;
  sender: `0x${string}`;
  recipient: `0x${string}`;
  startTime: number; // unix seconds
  endTime: number;
  canceled: boolean;
  deposit: bigint;
  withdrawn: bigint;
  streamed: bigint; // as of the block the data was read at
  withdrawable: bigint;
};

export type StreamStatus = "scheduled" | "streaming" | "completed" | "canceled";

export function statusOf(s: Stream, nowMs: number): StreamStatus {
  if (s.canceled) return "canceled";
  if (nowMs >= s.endTime * 1000) return "completed";
  if (nowMs < s.startTime * 1000) return "scheduled";
  return "streaming";
}

/**
 * Amount unlocked at `nowMs`. Same formula as the contract
 * (deposit * elapsed / duration, rounded down) but with millisecond
 * resolution so the display moves smoothly within each second.
 */
export function streamedAt(s: Stream, nowMs: number): bigint {
  const start = s.startTime * 1000;
  const end = s.endTime * 1000;
  if (s.canceled || nowMs >= end) return s.deposit;
  if (nowMs <= start) return BigInt(0);
  return (s.deposit * BigInt(Math.floor(nowMs - start))) / BigInt(end - start);
}

export function withdrawableAt(s: Stream, nowMs: number): bigint {
  const v = streamedAt(s, nowMs) - s.withdrawn;
  return v > BigInt(0) ? v : BigInt(0);
}

/** What the payer would get back by cancelling at `nowMs`. */
export function refundableAt(s: Stream, nowMs: number): bigint {
  return s.canceled ? BigInt(0) : s.deposit - streamedAt(s, nowMs);
}

/** Units per second (rounded down) — for display such as "0.05 USDC / sec". */
export function ratePerSecond(s: Stream): bigint {
  const duration = s.endTime - s.startTime;
  return duration > 0 ? s.deposit / BigInt(duration) : BigInt(0);
}

export function progressOf(s: Stream, nowMs: number): number {
  if (s.deposit === BigInt(0)) return s.canceled ? 0 : 1;
  return Number((streamedAt(s, nowMs) * BigInt(10_000)) / s.deposit) / 10_000;
}

const UNITS: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86_400, w: 604_800 };

/** "30d" | "12h" | "45m" | "90s" | "2w" -> seconds, or null. */
export function parseDuration(input: string): number | null {
  const m = /^(\d{1,6})\s*([smhdw])$/i.exec(input.trim());
  if (!m) return null;
  const seconds = Number(m[1]) * UNITS[m[2].toLowerCase()];
  return seconds > 0 && seconds <= 10 * 365 * 86_400 ? seconds : null;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86_400);
  const h = Math.floor((s % 86_400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return h > 0 ? `${d}d ${h}h` : `${d}d`;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const formatDateTime = (unixSeconds: number) => dateFmt.format(new Date(unixSeconds * 1000));
