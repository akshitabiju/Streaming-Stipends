"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, CircleCheck, Droplets, Lock, Search, Wallet, Waves, Zap, type LucideIcon } from "lucide-react";
import { Avatar, ProgressBar } from "@/components/dash-visuals";
import { Watch3D } from "@/components/watch";
import { useChainNow, useStreams, useUsdcBalance, useWallet } from "@/lib/hooks";
import {
  progressOf, ratePerSecond, refundableAt, statusOf, streamedAt, withdrawableAt, type Stream, type StreamStatus,
} from "@/lib/stream-math";
import { formatUsdc, formatUsdcLive, shortAddress } from "@/lib/usdc";
import { StreamCard } from "@/components/stream-card";
import { EmptyState, PageHeader, StatusBadge, cx } from "@/components/ui";

const ZERO = BigInt(0);
const sum = (items: Stream[], f: (s: Stream) => bigint) => items.reduce((a, s) => a + f(s), ZERO);

type Filter = "all" | StreamStatus;
type Sort = "newest" | "amount" | "ending";

/**
 * Summary of the wallet's streams: four figures and one bar showing where the money is.
 * It covers "open" streams only (running, still to start, or with money waiting to be
 * withdrawn), so a stream that has ended and been paid out does not inflate the figures.
 * With nothing open, it falls back to all streams.
 */
function Summary({ streams, incoming, now }: { streams: Stream[]; incoming: boolean; now: number }) {
  const live = now > 0;
  const statusNow = (s: Stream) => (live ? statusOf(s, now) : s.canceled ? "canceled" : "streaming");
  const active = streams.filter((s) => statusNow(s) === "streaming");
  const open = streams.filter((s) => {
    const st = statusNow(s);
    const unclaimed = live ? withdrawableAt(s, now) : s.withdrawable;
    return st === "streaming" || st === "scheduled" || unclaimed > ZERO;
  });
  const scope = open.length > 0 ? open : streams;

  const total = sum(scope, (s) => s.deposit);
  const streamed = sum(scope, (s) => (live ? streamedAt(s, now) : s.streamed));
  const waiting = sum(scope, (s) => (live ? withdrawableAt(s, now) : s.withdrawable));
  const taken = sum(scope, (s) => s.withdrawn);
  const locked = total - streamed;
  const perSecond = sum(active, ratePerSecond);
  const flowing = active.length > 0;
  const pct = (v: bigint) => (total > ZERO ? Number((v * BigInt(10_000)) / total) / 100 : 0);
  const headline = incoming ? waiting : streamed;
  const scopeNote = open.length > 0
    ? `${open.length} open stream${open.length === 1 ? "" : "s"}${streams.length > open.length ? ` · ${streams.length - open.length} finished not counted` : ""}`
    : `All ${streams.length} stream${streams.length === 1 ? "" : "s"} finished · lifetime totals`;

  return (
    <section className="card relative overflow-hidden">
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(120deg,#eaf1ff_0%,#ffffff_48%,#fdecf0_100%)]" />

      {/* the live figure, with the watch as its progress dial */}
      <div className="relative grid items-center gap-4 px-5 pt-6 sm:px-8 sm:pt-7 md:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
            <span className={cx("size-2 rounded-full", flowing ? "live-dot bg-accent" : "bg-line-strong")} />
            {incoming ? "Available to withdraw" : "Streamed to recipients"}
          </p>
          <p className="num mt-2 text-[40px] font-semibold leading-none tracking-tight text-accent sm:text-[58px]" aria-live="off">
            {flowing ? formatUsdcLive(headline) : formatUsdc(headline)}
            <span className="ml-2 text-base font-medium tracking-normal text-muted sm:text-lg">USDC</span>
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
            {flowing ? (
              <>
                <span className="num inline-flex items-center gap-1.5 rounded-full bg-sun-soft px-3 py-1 font-semibold text-warn">
                  <Zap className="size-3.5" fill="currentColor" strokeWidth={0} /> +{formatUsdc(perSecond, 2)} every second
                </span>
                <span className="num rounded-full border border-line-strong bg-surface px-3 py-1 text-muted">{formatUsdc(perSecond * BigInt(3600), 2, 2)} / hour</span>
                <span className="num rounded-full border border-line-strong bg-surface px-3 py-1 text-muted">{formatUsdc(perSecond * BigInt(86_400), 2, 2)} / day</span>
              </>
            ) : (
              <span className="text-muted">Nothing is streaming right now.</span>
            )}
          </div>
          <p className="mt-3 text-xs text-faint">{scopeNote} · {active.length} streaming now</p>
        </div>
        <div className="mx-auto w-44 sm:w-52">
          <div className="aspect-square"><Watch3D progress={pct(streamed) / 100} label={`${pct(streamed).toFixed(1)}% of the open streams has unlocked`} /></div>
          <p className="num mt-3 text-center text-xs font-medium text-muted">{pct(streamed).toFixed(1)}% unlocked</p>
        </div>
      </div>

      {/* where the money is: three stops, with dots travelling while money is unlocking */}
      <div className="relative grid gap-2 p-5 sm:p-8 sm:pt-6 md:grid-cols-[1fr_72px_1fr_72px_1fr] md:items-center md:gap-0">
        <Stop icon={Lock} tone="bg-raised text-muted" label="Still locked" value={formatUsdc(locked, 2, 4)} hint={incoming ? "Not earned yet" : "Returns to you on cancel"} />
        <Connector active={flowing} />
        <Stop highlight icon={Droplets} tone="bg-accent text-white" label={incoming ? "Unlocked for you" : "Unlocked, not yet taken"} value={formatUsdc(waiting, 2, 4)} hint={incoming ? "Ready to withdraw" : "Waiting for the recipient"} />
        <Connector active={false} />
        <Stop icon={Wallet} tone="bg-sun-soft text-warn" label={incoming ? "In your wallet" : "Taken by recipients"} value={formatUsdc(taken, 2, 4)} hint="Withdrawn so far" />
      </div>
    </section>
  );
}

/** One place the money can be. */
function Stop({ icon: Icon, tone, label, value, hint, highlight = false }: { icon: LucideIcon; tone: string; label: string; value: string; hint: string; highlight?: boolean }) {
  return (
    <div className={cx("flex items-center gap-3 rounded-xl border bg-surface p-3.5", highlight ? "border-accent/40 shadow-[0_0_0_3px_rgb(29_78_216/0.08)]" : "border-line")}>
      <span className={cx("grid size-10 shrink-0 place-items-center rounded-full", tone)}><Icon className="size-[18px]" /></span>
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p className="num truncate text-lg font-semibold leading-tight">{value}</p>
        <p className="truncate text-[11px] text-faint">{hint}</p>
      </div>
    </div>
  );
}

/** The line between two stops. Dots travel along it while money is moving. */
function Connector({ active }: { active: boolean }) {
  return (
    <div aria-hidden className="relative mx-2 hidden h-6 md:block">
      <span className={cx("absolute inset-x-0 top-1/2 border-t-2 border-dashed", active ? "border-accent/40" : "border-line-strong")} />
      {active && [0, 0.6, 1.2].map((d) => (
        <span key={d} className="absolute top-1/2 -mt-1 -ml-1 size-2 rounded-full bg-accent" style={{ animation: `travel 1.8s linear ${d}s infinite`, opacity: 0 }} />
      ))}
    </div>
  );
}

const COLS = "md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,0.9fr)_minmax(0,1.5fr)_minmax(0,1.1fr)_20px]";

function MobileLabel({ children }: { children: string }) {
  return <span className="mb-0.5 block text-[11px] text-faint md:hidden">{children}</span>;
}

export function StreamList({ kind }: { kind: "incoming" | "outgoing" }) {
  const { address } = useWallet();
  const { streams, loading, error, refetch } = useStreams(kind, address);
  const balance = useUsdcBalance(address);
  const now = useChainNow();
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null | undefined>(undefined); // undefined = not chosen yet
  const incoming = kind === "incoming";

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  // Status changes only when a stream starts or ends, so key the list on whole seconds, not every tick.
  const second = Math.floor(now / 1000);
  const visible = useMemo(() => {
    const at = second * 1000;
    const q = query.trim().toLowerCase().replace(/^#/, "");
    const list = streams.filter((s) => {
      if (filter !== "all" && statusOf(s, at) !== filter) return false;
      if (!q) return true;
      return s.id.toString() === q || s.sender.toLowerCase().includes(q) || s.recipient.toLowerCase().includes(q);
    });
    if (sort === "amount") list.sort((a, b) => (b.deposit > a.deposit ? 1 : b.deposit < a.deposit ? -1 : 0));
    if (sort === "ending") list.sort((a, b) => a.endTime - b.endTime);
    return list;
  }, [streams, filter, sort, query, second]);

  if (!address) return null;

  const changed = async (message: string) => {
    setOpenId((cur) => (cur === undefined ? expanded : cur)); // keep the row the user was working in open
    setToast(message);
    await refetch();
    await balance.refetch();
  };
  const counts = (f: Filter) => (f === "all" ? streams.length : streams.filter((s) => statusOf(s, second * 1000) === f).length);
  // Until the user picks a row, show the first running stream (or the first stream) opened.
  const firstOpen = visible.find((s) => statusOf(s, second * 1000) === "streaming") ?? visible[0];
  const expanded = openId === undefined ? (firstOpen?.id.toString() ?? null) : openId;
  const live = now > 0;
  const tabs = (["all", "streaming", "scheduled", "completed", "canceled"] as Filter[]).filter((f) => f === "all" || counts(f) > 0);

  return (
    <>
      <PageHeader
        title={incoming ? "My streams" : "Outgoing streams"}
        subtitle={incoming
          ? "Stipends streaming to this wallet. Withdraw what has unlocked whenever you like."
          : "Streams you have funded. Cancel one to get back whatever has not unlocked yet."}
      >
        {!incoming && <Link href="/pay/new" className="btn btn-primary">Create streams</Link>}
      </PageHeader>

      {loading ? (
        <div className="space-y-3" aria-busy="true"><div className="skeleton h-24" /><div className="skeleton h-24" /><div className="skeleton h-64" /></div>
      ) : error ? (
        <p role="alert" className="card p-5 text-sm text-danger">
          Could not read your streams from the network. Check your connection, then reload the page.
        </p>
      ) : streams.length === 0 ? (
        <div className="card">
          <EmptyState icon={Waves} title={incoming ? "No streams to this wallet yet" : "You have not funded any streams"}
            body={incoming
              ? "When someone creates a stream for this wallet address, it appears here and starts counting."
              : "Create a single stream, or upload a CSV to pay a whole cohort at once."}>
            {!incoming && <Link href="/pay/new" className="btn btn-primary">Create streams</Link>}
          </EmptyState>
        </div>
      ) : (
        <>
          <Summary streams={streams} incoming={incoming} now={now} />

          <div role="tablist" aria-label="Filter streams" className="mt-8 flex gap-6 overflow-x-auto overflow-y-hidden border-b border-line">
            {tabs.map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
                className={cx("-mb-px shrink-0 border-b-2 pb-2.5 text-sm transition-colors",
                  filter === f ? "border-accent font-medium text-ink" : "border-transparent text-muted hover:text-ink")}>
                {f[0].toUpperCase()}{f.slice(1)} <span className="num ml-1 text-faint">{counts(f)}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
              <input className="input h-9 pl-9" placeholder="Search by stream # or wallet address" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search streams" />
            </div>
            <select className="input h-9 w-44" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort streams">
              <option value="newest">Newest first</option>
              <option value="amount">Largest amount</option>
              <option value="ending">Ending soonest</option>
            </select>
          </div>

          {visible.length === 0 ? (
            <p className="card mt-4 p-6 text-center text-sm text-muted">No streams match. <button type="button" className="font-medium text-accent underline" onClick={() => { setFilter("all"); setQuery(""); }}>Clear filters</button></p>
          ) : (
            <div className="card mt-4 overflow-hidden">
              <div className={cx("hidden gap-4 border-b border-line bg-raised px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-faint md:grid", COLS)}>
                <span>Stream</span>
                <span>{incoming ? "From" : "To"}</span>
                <span>Amount</span>
                <span>Progress</span>
                <span>{incoming ? "Available" : "Refundable"}</span>
                <span />
              </div>
              {visible.map((s, i) => {
                const id = s.id.toString();
                const isOpen = id === expanded;
                const status = live ? statusOf(s, now) : s.canceled ? "canceled" : "streaming";
                const party = incoming ? s.sender : s.recipient;
                const progress = live ? progressOf(s, now) : 0;
                const available = incoming
                  ? (live ? withdrawableAt(s, now) : s.withdrawable)
                  : (live ? refundableAt(s, now) : s.deposit - s.streamed);
                return (
                  <div key={id} className={i > 0 ? "border-t border-line" : undefined}>
                    <button type="button" aria-expanded={isOpen} aria-label={`${isOpen ? "Hide" : "Show"} details for stream #${id}`} onClick={() => setOpenId(isOpen ? null : id)}
                      className={cx("grid w-full grid-cols-2 items-center gap-x-4 gap-y-3 px-4 py-3.5 text-left text-sm transition-colors hover:bg-raised", COLS, isOpen && "bg-raised")}>
                      <span className="col-span-2 flex items-center gap-2.5 md:col-span-1">
                        <span className="num font-semibold">#{id}</span>
                        <StatusBadge status={status} live={status === "streaming"} />
                      </span>
                      <span>
                        <MobileLabel>{incoming ? "From" : "To"}</MobileLabel>
                        <span className="flex items-center gap-2"><Avatar address={party} /><span className="num text-muted">{shortAddress(party)}</span></span>
                      </span>
                      <span>
                        <MobileLabel>Amount</MobileLabel>
                        <span className="num font-medium">{formatUsdc(s.deposit)}</span>
                      </span>
                      <span className="col-span-2 md:col-span-1">
                        <MobileLabel>Progress</MobileLabel>
                        <span className="flex items-center gap-3">
                          <ProgressBar value={progress} className="flex-1" live={status === "streaming"} />
                          <span className="num w-12 text-right text-xs text-muted">{(progress * 100).toFixed(1)}%</span>
                        </span>
                      </span>
                      <span>
                        <MobileLabel>{incoming ? "Available" : "Refundable"}</MobileLabel>
                        <span className="num font-medium">{status === "streaming" ? formatUsdcLive(available) : formatUsdc(available)}</span>
                      </span>
                      <ChevronDown className={cx("size-4 justify-self-end text-faint transition-transform", isOpen && "rotate-180")} />
                    </button>
                    {isOpen && (
                      <div className="border-t border-line bg-raised/60 p-4 sm:p-5">
                        <StreamCard stream={s} role={incoming ? "recipient" : "sender"} account={address} now={now} onChanged={changed} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {toast && (
        <div role="status" className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-lg lg:bottom-8"
          style={{ animation: "toast-in 0.25s ease-out" }}>
          <CircleCheck className="size-4 text-[#7fb0ff]" /> {toast}
        </div>
      )}
    </>
  );
}
