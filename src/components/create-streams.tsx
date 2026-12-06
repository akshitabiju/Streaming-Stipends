"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { getAddress, isAddress } from "viem";
import { CircleCheck, ExternalLink, FileSpreadsheet, Upload, UserRound, Wallet } from "lucide-react";
import { EXPLORER } from "@/lib/config";
import { MAX_BATCH, parseStreamCsv, SAMPLE_CSV } from "@/lib/csv";
import { useUsdcBalance, useWallet } from "@/lib/hooks";
import { formatDuration, parseDuration } from "@/lib/stream-math";
import { createStreams, explainError, type NewStream } from "@/lib/tx";
import { formatUsdc, parseUsdc, shortAddress } from "@/lib/usdc";
import { CoinTrack, Jar } from "@/components/money";
import { RangeToggle } from "@/components/range-toggle";
import { Card, CardHeader, PageHeader } from "@/components/ui";

type Done = { hash: string; count: number; total: bigint };

function Submit({ items, total, disabledReason }: { items: NewStream[]; total: bigint; disabledReason: string | null }) {
  const { address } = useWallet();
  const balance = useUsdcBalance(address);
  const [usePermit, setUsePermit] = useState(true);
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  const short = balance.data !== undefined && balance.data < total;
  const reason = disabledReason ?? (short ? `You need ${formatUsdc(total)} USDC but have ${formatUsdc(balance.data!)}.` : null);

  async function submit() {
    if (!address || step || reason) return;
    setError(null);
    setDone(null);
    setStep("Preparing…");
    try {
      const receipt = await createStreams(address, items, usePermit, setStep);
      setDone({ hash: receipt.transactionHash, count: items.length, total });
      await balance.refetch();
    } catch (e) {
      setError(explainError(e));
    } finally {
      setStep(null);
    }
  }

  return (
    <div className="border-t border-line p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-muted">Total to lock</p>
          <p className="num text-2xl font-semibold">{formatUsdc(total)} <span className="text-sm font-medium text-muted">USDC</span></p>
          <p className="mt-0.5 text-xs text-faint">
            Wallet balance: <span className="num">{balance.data === undefined ? "…" : formatUsdc(balance.data)}</span> USDC
          </p>
        </div>
        <button type="button" className="btn btn-primary h-11 px-6" disabled={Boolean(step) || Boolean(reason) || items.length === 0} onClick={submit}>
          {step ? "Working…" : items.length > 1 ? `Create ${items.length} streams` : "Create stream"}
        </button>
      </div>

      <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm">
        <input type="checkbox" className="mt-0.5 size-4 accent-[#2563eb]" checked={usePermit} onChange={(e) => setUsePermit(e.target.checked)} disabled={Boolean(step)} />
        <span>
          Approve with a signature (permit)
          <span className="block text-xs text-muted">
            One transaction instead of two: you sign a free message and the contract uses it to pull the USDC. Untick to use a normal approval transaction.
          </span>
        </span>
      </label>

      {reason && items.length > 0 && <p className="mt-3 text-sm text-warn">{reason}</p>}
      {step && <p role="status" className="mt-3 rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">{step}</p>}
      {error && <p role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
      {done && (
        <div role="status" className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-accent/30 bg-accent-soft px-3 py-2.5 text-sm text-accent">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CircleCheck className="size-4" /> {done.count} stream{done.count === 1 ? "" : "s"} created · {formatUsdc(done.total)} USDC locked
          </span>
          <Link href="/pay" className="underline underline-offset-2">View outgoing streams</Link>
          {EXPLORER && (
            <a href={`${EXPLORER}/tx/${done.hash}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
              Transaction <ExternalLink className="size-3" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}

/** A small moving picture of the stream being set up, with what the recipient will have at three moments. */
function StreamPreview({ deposit, seconds }: { deposit: bigint | null; seconds: number | null }) {
  const ready = deposit !== null && seconds !== null && seconds > 0;
  const at = (t: number) => (ready ? formatUsdc(t >= seconds ? deposit : (deposit * BigInt(t)) / BigInt(seconds), 2, 4) : "—");
  return (
    <div className="border-t border-line bg-raised/60 p-5">
      <p className="text-sm font-semibold">Preview</p>
      <div className="mt-3 grid items-center gap-5 sm:grid-cols-[auto_1fr]">
        <div className="flex items-center justify-center gap-2">
          <div className="text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-xl bg-ink text-white"><Wallet className="size-5" /></span>
            <p className="mt-1.5 text-[11px] text-faint">You</p>
          </div>
          <CoinTrack active={ready} className="w-16" />
          <div className="w-[84px] text-center">
            <Jar small fill={0} loop={ready} highlight={ready} />
            <p className="mt-1.5 text-[11px] text-faint">Recipient</p>
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-2 text-xs">
          {([["After 1 minute", 60], ["After 1 hour", 3600], ["After 1 day", 86_400]] as const).map(([k, t]) => (
            <div key={k} className="rounded-lg border border-line bg-surface px-3 py-2">
              <dt className="text-faint">{k}</dt>
              <dd className="num mt-0.5 truncate font-semibold">{at(t)}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mt-3 text-xs text-muted">
        {ready ? "This is how much will have unlocked for the recipient at each point, once you create the stream." : "Fill in the form to see how the money will unlock."}
      </p>
    </div>
  );
}

function SingleForm() {
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [length, setLength] = useState("30");
  const [unit, setUnit] = useState("d");
  const [start, setStart] = useState("");

  const deposit = parseUsdc(amount);
  const durationSeconds = parseDuration(`${length}${unit}`);
  const startMs = start ? Date.parse(start) : 0;
  const problem =
    !recipient ? "Enter the recipient's wallet address."
    : !isAddress(recipient) ? "That is not a valid wallet address."
    : deposit === null || deposit === BigInt(0) ? "Enter an amount in USDC (up to 6 decimals)."
    : durationSeconds === null ? "Enter a duration, e.g. 30 days."
    : Number.isNaN(startMs) ? "The start date is not valid."
    : null;

  const items: NewStream[] = problem
    ? []
    : [{ recipient: getAddress(recipient), deposit: deposit!, durationSeconds: durationSeconds!, startTime: startMs ? Math.floor(startMs / 1000) : 0 }];
  const perSecond = !problem ? deposit! / BigInt(durationSeconds!) : null;

  return (
    <>
      <div className="grid gap-4 p-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="recipient">Recipient wallet address</label>
          <input id="recipient" className="input num" placeholder="0x…" value={recipient} onChange={(e) => setRecipient(e.target.value.trim())} />
        </div>
        <div>
          <label className="label" htmlFor="amount">Total amount (USDC)</label>
          <input id="amount" className="input num" inputMode="decimal" placeholder="300" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="length">Stream over</label>
          <div className="flex gap-2">
            <input id="length" className="input num" inputMode="numeric" value={length} onChange={(e) => setLength(e.target.value.replace(/\D/g, ""))} />
            <select aria-label="Duration unit" className="input w-32" value={unit} onChange={(e) => setUnit(e.target.value)}>
              <option value="m">minutes</option><option value="h">hours</option><option value="d">days</option><option value="w">weeks</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="start">Start (optional)</label>
          <input id="start" type="datetime-local" className="input" value={start} onChange={(e) => setStart(e.target.value)} />
          <p className="mt-1 text-xs text-faint">Leave blank to start as soon as the transaction confirms.</p>
        </div>
        <div className="rounded-xl bg-raised px-4 py-3 text-sm">
          <p className="text-xs text-muted">Rate</p>
          <p className="num mt-0.5 font-semibold">{perSecond === null ? "—" : `${formatUsdc(perSecond, 2)} USDC / second`}</p>
          <p className="mt-0.5 text-xs text-faint">{durationSeconds ? `Fully unlocked after ${formatDuration(durationSeconds)}` : " "}</p>
        </div>
      </div>
      <StreamPreview deposit={problem ? null : deposit} seconds={problem ? null : durationSeconds} />
      <Submit items={items} total={deposit ?? BigInt(0)} disabledReason={problem} />
    </>
  );
}

function CsvForm() {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  // Parsed against the device clock; the contract re-checks every row at the block's time.
  const result = useMemo(() => (text.trim() ? parseStreamCsv(text, Math.floor(new Date().getTime() / 1000)) : null), [text]);

  const items: NewStream[] = result ? result.rows.flatMap((r) => (r.parsed ? [r.parsed] : [])) : [];
  const invalid = result ? result.rows.length - result.valid : 0;
  const problem = !result ? "Upload or paste a CSV first."
    : result.fatal ? result.fatal
    : invalid > 0 ? `Fix the ${invalid} row${invalid === 1 ? "" : "s"} marked below before creating. Nothing is sent while any row is invalid.`
    : null;

  return (
    <>
      <div className="p-5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="btn btn-ghost cursor-pointer">
            <Upload className="size-4" /> Choose CSV file
            <input type="file" accept=".csv,text/csv,text/plain" className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setFileName(file.name);
                setText(await file.text());
                e.target.value = "";
              }} />
          </label>
          <button type="button" className="btn btn-ghost" onClick={() => { setFileName("sample.csv"); setText(SAMPLE_CSV); }}>Load sample</button>
          {text && <button type="button" className="btn btn-ghost" onClick={() => { setText(""); setFileName(null); }}>Clear</button>}
          {fileName && <span className="text-xs text-muted">{fileName}</span>}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Columns: <code className="rounded bg-raised px-1 py-0.5 text-ink">recipient,amount,duration,start</code>. Duration is a number plus
          s, m, h, d or w (for example <span className="num">30d</span>). Start is optional. Up to {MAX_BATCH} rows per batch, all created in one transaction.
        </p>
        <label className="label mt-4" htmlFor="csv-text">Or paste the rows here</label>
        <textarea id="csv-text" className="input num h-28 py-2 font-mono text-xs leading-relaxed" spellCheck={false}
          placeholder={"0x70997970C51812dc3A010C7d01b50e0d17dc79C8,300,30d"} value={text}
          onChange={(e) => { setText(e.target.value); setFileName(null); }} />
      </div>

      {result && result.rows.length > 0 && (
        <div className="table-wrap border-t border-line">
          <table className="table">
            <thead>
              <tr><th>Row</th><th>Recipient</th><th className="right">Amount (USDC)</th><th>Duration</th><th>Start</th><th>Check</th></tr>
            </thead>
            <tbody>
              {result.rows.slice(0, MAX_BATCH).map((r) => (
                <tr key={r.line}>
                  <td className="num text-faint">{r.line}</td>
                  <td className="num" title={r.recipient}>{r.parsed ? shortAddress(r.parsed.recipient) : r.recipient || "—"}</td>
                  <td className="right num font-medium">{r.parsed ? formatUsdc(r.parsed.deposit) : r.amount || "—"}</td>
                  <td className="num">{r.parsed ? formatDuration(r.parsed.durationSeconds) : r.duration || "—"}</td>
                  <td className="text-muted">{r.start || "On confirmation"}</td>
                  <td>{r.error ? <span className="text-danger">{r.error}</span> : <span className="inline-flex items-center gap-1 text-accent"><CircleCheck className="size-3.5" /> OK</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Submit items={problem ? [] : items} total={result?.total ?? BigInt(0)} disabledReason={problem} />
    </>
  );
}

export function CreateStreams() {
  const [mode, setMode] = useState<"single" | "csv">("single");
  return (
    <>
      <PageHeader title="Create streams" subtitle="Lock USDC for a recipient and let it unlock second by second." />
      <Card>
        <CardHeader title={mode === "single" ? "One stream" : "Many streams from a CSV"} hint="The USDC is held by the contract, not by this website">
          <RangeToggle value={mode} onChange={setMode} options={[{ value: "single", label: "Single", icon: UserRound }, { value: "csv", label: "CSV batch", icon: FileSpreadsheet }]} />
        </CardHeader>
        {mode === "single" ? <SingleForm /> : <CsvForm />}
      </Card>
    </>
  );
}
