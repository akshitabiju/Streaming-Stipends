"use client";

import { useState } from "react";
import { isAddress } from "viem";
import { ArrowDownToLine, Ban, Check, ChevronDown, Copy, ExternalLink, Gem, Send, X } from "lucide-react";
import { EXPLORER, STREAM_ADDRESS } from "@/lib/config";
import {
  formatDateTime, formatDuration, progressOf, ratePerSecond, refundableAt, statusOf, streamedAt, withdrawableAt, type Stream,
} from "@/lib/stream-math";
import { cancelStream, explainError, readNftMetadata, transferStream, withdrawAmount, withdrawMax, type NftMetadata } from "@/lib/tx";
import { formatUsdc, formatUsdcLive, parseUsdc, shortAddress } from "@/lib/usdc";
import { Avatar } from "@/components/dash-visuals";
import { StreamChart } from "@/components/stream-chart";
import { cx } from "@/components/ui";

type Panel = null | "partial" | "transfer" | "cancel" | "nft";
type Props = {
  stream: Stream;
  role: "recipient" | "sender";
  account: `0x${string}`;
  now: number;
  onChanged: (message: string) => Promise<void> | void;
};

function CopyAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" title={`Copy ${address}`} className="num inline-flex items-center gap-1 font-medium text-ink hover:text-accent"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(address);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // clipboard blocked: the full address is still in the tooltip
        }
      }}>
      {shortAddress(address)} {copied ? <Check className="size-3 text-accent" /> : <Copy className="size-3 text-faint" />}
    </button>
  );
}

/** One party of the stream: an avatar and either "You" or the copyable address. */
function Party({ label, address, you }: { label: string; address: string; you: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-faint">{label}</span>
      <Avatar address={address} size={16} />
      {you ? <span className="font-semibold text-ink">You</span> : <CopyAddress address={address} />}
    </span>
  );
}

/** The detail of one stream: live figures, an interactive chart, and the actions this wallet may take. */
export function StreamCard({ stream: s, role, account, now, onChanged }: Props) {
  const [busy, setBusy] = useState<null | "withdraw" | "cancel" | "transfer">(null);
  const [error, setError] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [to, setTo] = useState("");
  const [partial, setPartial] = useState("");
  const [nft, setNft] = useState<NftMetadata | "loading" | "error" | null>(null);

  // Until the chain time is known, show the figures exactly as read from the contract.
  const live = now > 0;
  const status = live ? statusOf(s, now) : s.canceled ? "canceled" : "streaming";
  const streamed = live ? streamedAt(s, now) : s.streamed;
  const withdrawable = live ? withdrawableAt(s, now) : s.withdrawable;
  const refundable = live ? refundableAt(s, now) : s.deposit - s.streamed;
  const progress = live ? progressOf(s, now) : 0;
  const streaming = status === "streaming";
  const remaining = live ? Math.max(0, s.endTime - Math.floor(now / 1000)) : 0;
  const perSecond = ratePerSecond(s);

  async function run(kind: "withdraw" | "cancel" | "transfer", action: () => Promise<unknown>, message: string) {
    if (busy) return;
    setBusy(kind);
    setError(null);
    try {
      await action();
      setPanel(null);
      setTo("");
      setPartial("");
      await onChanged(message);
    } catch (e) {
      setError(explainError(e));
    } finally {
      setBusy(null);
    }
  }

  const toggle = (p: Panel) => { setError(null); setPanel(panel === p ? null : p); };
  const toValid = isAddress(to) && to.toLowerCase() !== account.toLowerCase();
  const partialUnits = parseUsdc(partial);
  const partialProblem =
    !partial.trim() ? null
    : partialUnits === null || partialUnits === BigInt(0) ? "Enter an amount in USDC (up to 6 decimals)."
    : partialUnits > withdrawable ? "That is more than has unlocked so far."
    : null;

  async function openNft() {
    toggle("nft");
    if (nft && nft !== "error") return;
    setNft("loading");
    try {
      setNft(await readNftMetadata(s.id));
    } catch {
      setNft("error");
    }
  }

  return (
    <article>
      <p className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted">
        <Party label="Payer" address={s.sender} you={role === "sender"} />
        <Party label="Recipient" address={s.recipient} you={role === "recipient"} />
        <span>Stream #{s.id.toString()}</span>
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="text-xs text-muted">{role === "recipient" ? "Unlocked so far" : "Streamed to recipient"}</p>
          <p className={cx("num mt-1 text-[28px] font-semibold leading-none tracking-tight sm:text-[34px]", streaming && "text-accent")} aria-live="off">
            {streaming ? formatUsdcLive(streamed) : formatUsdc(streamed)}
          </p>
          <p className="mt-1.5 text-xs text-muted">
            of <span className="num font-medium text-ink">{formatUsdc(s.deposit)}</span> USDC · <span className="num">{(progress * 100).toFixed(2)}%</span>
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-2 text-xs">
          {[
            [role === "recipient" ? "Withdrawable" : "Refund if canceled", formatUsdcLive(role === "recipient" ? withdrawable : refundable)],
            ["Withdrawn", formatUsdc(s.withdrawn)],
            ["Rate", s.canceled ? "—" : `${formatUsdc(perSecond * BigInt(3600), 2, 4)} / hour`],
            [streaming ? "Time left" : status === "scheduled" ? "Starts" : "Ended", streaming ? formatDuration(remaining) : formatDateTime(status === "scheduled" ? s.startTime : s.endTime)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-line bg-surface px-3 py-2">
              <dt className="text-faint">{k}</dt>
              <dd className="num mt-0.5 truncate font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <StreamChart stream={s} now={now} />

      {error && <p role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        {role === "recipient" && (
          <>
            <button type="button" className="btn btn-primary" disabled={busy !== null || withdrawable === BigInt(0)}
              onClick={() => run("withdraw", () => withdrawMax(account, s.id), `Withdrew ${formatUsdc(withdrawable)} USDC from stream #${s.id}`)}>
              <ArrowDownToLine className="size-4" />
              {busy === "withdraw" && panel !== "partial" ? "Withdrawing…" : withdrawable === BigInt(0) ? (status === "completed" || status === "canceled" ? "Fully withdrawn" : "Nothing to withdraw yet") : "Withdraw all unlocked"}
            </button>
            <button type="button" className="btn btn-ghost" disabled={busy !== null || withdrawable === BigInt(0)} aria-expanded={panel === "partial"} onClick={() => toggle("partial")}>
              Choose amount <ChevronDown className={cx("size-4 transition-transform", panel === "partial" && "rotate-180")} />
            </button>
            <button type="button" className="btn btn-ghost" disabled={busy !== null} aria-expanded={panel === "transfer"} onClick={() => toggle("transfer")}>
              <Send className="size-4" /> Transfer
            </button>
          </>
        )}
        {role === "sender" && !s.canceled && status !== "completed" && (
          <button type="button" className="btn btn-danger" disabled={busy !== null} aria-expanded={panel === "cancel"} onClick={() => toggle("cancel")}>
            <Ban className="size-4" /> Cancel and refund
          </button>
        )}
        <button type="button" className="btn btn-ghost" aria-expanded={panel === "nft"} onClick={openNft}>
          <Gem className="size-4" /> View NFT
        </button>
        {EXPLORER && (
          <a href={`${EXPLORER}/nft/${STREAM_ADDRESS}/${s.id}`} target="_blank" rel="noreferrer" className="btn btn-ghost">
            Explorer <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>

      {panel === "partial" && (
        <form className="mt-3 rounded-lg border border-line bg-surface p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (partialUnits && !partialProblem) void run("withdraw", () => withdrawAmount(account, s.id, partialUnits), `Withdrew ${formatUsdc(partialUnits)} USDC from stream #${s.id}`);
          }}>
          <label className="label" htmlFor={`amt-${s.id}`}>Amount to withdraw (USDC)</label>
          <div className="flex gap-2">
            <input id={`amt-${s.id}`} className="input num" inputMode="decimal" placeholder="0.00" value={partial} onChange={(e) => setPartial(e.target.value)} />
            <button type="button" className="btn btn-ghost shrink-0" onClick={() => setPartial(formatUsdc(withdrawable, 0).replace(/,/g, ""))}>Max</button>
            <button type="submit" className="btn btn-primary shrink-0" disabled={!partialUnits || Boolean(partialProblem) || busy !== null}>
              {busy === "withdraw" ? "Withdrawing…" : "Withdraw"}
            </button>
          </div>
          <p className={cx("mt-2 text-xs", partialProblem ? "text-danger" : "text-muted")}>
            {partialProblem ?? `Up to ${formatUsdc(withdrawable, 2)} USDC is unlocked right now. The rest keeps streaming.`}
          </p>
        </form>
      )}

      {panel === "transfer" && (
        <form className="mt-3 rounded-lg border border-line bg-surface p-4"
          onSubmit={(e) => { e.preventDefault(); if (toValid) void run("transfer", () => transferStream(account, s.id, to as `0x${string}`), `Stream #${s.id} transferred to ${shortAddress(to)}`); }}>
          <div className="flex items-center justify-between">
            <label className="label mb-0" htmlFor={`to-${s.id}`}>Send this stream NFT to</label>
            <button type="button" aria-label="Close" onClick={() => setPanel(null)} className="text-muted hover:text-ink"><X className="size-4" /></button>
          </div>
          <div className="mt-2 flex gap-2">
            <input id={`to-${s.id}`} className="input num" placeholder="0x…" value={to} onChange={(e) => setTo(e.target.value.trim())} />
            <button type="submit" className="btn btn-primary shrink-0" disabled={!toValid || busy !== null}>{busy === "transfer" ? "Sending…" : "Transfer"}</button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            The new owner receives everything that has not been withdrawn yet, including what is already unlocked. Withdraw first if you want to keep it. This cannot be undone.
          </p>
        </form>
      )}

      {panel === "cancel" && (
        <div className="mt-3 rounded-lg border border-sun/40 bg-sun-soft p-4">
          <p className="text-sm">
            Cancel stream #{s.id.toString()}? The recipient keeps what has unlocked, and about{" "}
            <span className="num font-semibold">{formatUsdc(refundable)} USDC</span> returns to your wallet. This cannot be undone.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn border-warn bg-warn text-white hover:bg-[#9a2540]" disabled={busy !== null}
              onClick={() => run("cancel", () => cancelStream(account, s.id), `Stream #${s.id} canceled · about ${formatUsdc(refundable)} USDC refunded`)}>
              {busy === "cancel" ? "Canceling…" : "Yes, cancel the stream"}
            </button>
            <button type="button" className="btn btn-ghost" disabled={busy !== null} onClick={() => setPanel(null)}>Keep streaming</button>
          </div>
        </div>
      )}

      {panel === "nft" && (
        <div className="mt-3 grid gap-4 rounded-lg border border-line bg-surface p-4 sm:grid-cols-[180px_1fr]">
          {nft === "loading" || nft === null ? (
            <div className="skeleton h-44 sm:col-span-2" />
          ) : nft === "error" ? (
            <p className="text-sm text-danger sm:col-span-2">Could not read the NFT metadata from the contract.</p>
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- an on-chain SVG data URI, not a remote image */}
              <img src={nft.image} alt={nft.name} className="w-full max-w-[180px] rounded-lg" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">{nft.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{nft.description}</p>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  {nft.attributes.filter((a) => typeof a.value === "string").map((a) => (
                    <div key={a.trait_type} className="rounded-lg bg-raised px-3 py-2">
                      <dt className="text-faint">{a.trait_type}</dt>
                      <dd className="num mt-0.5 font-semibold">{a.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-[11px] text-faint">Image and details are generated by the contract itself. Owned by <span className="num">{shortAddress(s.recipient)}</span>.</p>
              </div>
            </>
          )}
        </div>
      )}
    </article>
  );
}
