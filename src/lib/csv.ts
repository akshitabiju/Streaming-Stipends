// Parses the bulk-create CSV:
//
//   recipient,amount,duration[,start]
//   0x70997970C51812dc3A010C7d01b50e0d17dc79C8,300,30d
//   0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC,125.50,12h,2026-12-01T09:00
//
//   amount    USDC, up to 6 decimals
//   duration  a number + s / m / h / d / w  (e.g. 30d, 12h, 45m)
//   start     optional date-time; blank = start as soon as the transaction confirms
//
// Every row is validated before anything is sent to the chain; the contract
// would reject a bad row too, but that would cost gas and fail the whole batch.

import { getAddress, isAddress } from "viem";
import { parseDuration } from "./stream-math";
import { parseUsdc } from "./usdc";

export const MAX_BATCH = 100; // keeps one transaction comfortably inside the block gas limit

export type CsvRow = {
  line: number;
  recipient: string;
  amount: string;
  duration: string;
  start: string;
  error: string | null;
  /** Present only when the row is valid. */
  parsed?: { recipient: `0x${string}`; deposit: bigint; durationSeconds: number; startTime: number };
};

export type CsvResult = { rows: CsvRow[]; valid: number; total: bigint; fatal: string | null };

function splitLine(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === "," || c === ";" || c === "\t") { cells.push(cell); cell = ""; }
    else cell += c;
  }
  cells.push(cell);
  return cells.map((v) => v.trim());
}

export function parseStreamCsv(text: string, nowSeconds: number): CsvResult {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  const rows: CsvRow[] = [];
  let total = BigInt(0);

  lines.forEach((raw, index) => {
    if (!raw.trim()) return;
    const [recipient = "", amount = "", duration = "", start = ""] = splitLine(raw);
    // header row: first cell is a word rather than an address
    if (rows.length === 0 && !recipient.startsWith("0x") && /recipient|address|wallet/i.test(recipient)) return;

    const row: CsvRow = { line: index + 1, recipient, amount, duration, start, error: null };
    const deposit = parseUsdc(amount);
    const durationSeconds = parseDuration(duration);
    let startTime = 0;
    if (start) {
      const ms = Date.parse(start);
      startTime = Number.isNaN(ms) ? -1 : Math.floor(ms / 1000);
    }

    if (!isAddress(recipient)) row.error = "Not a valid wallet address";
    else if (deposit === null) row.error = "Amount must be a number with up to 6 decimals";
    else if (deposit === BigInt(0)) row.error = "Amount must be more than 0";
    else if (durationSeconds === null) row.error = "Duration must look like 30d, 12h, 45m or 90s";
    else if (startTime === -1) row.error = "Start is not a recognisable date (try 2026-12-01T09:00)";
    else if (startTime !== 0 && startTime + durationSeconds <= nowSeconds) row.error = "This stream would already be over";
    else {
      row.parsed = { recipient: getAddress(recipient), deposit, durationSeconds, startTime };
      total += deposit;
    }
    rows.push(row);
  });

  const valid = rows.filter((r) => r.parsed).length;
  const fatal =
    rows.length === 0 ? "The file has no rows. Expected: recipient,amount,duration"
    : rows.length > MAX_BATCH ? `That is ${rows.length} rows. One batch can hold at most ${MAX_BATCH}; split the file.`
    : null;
  return { rows, valid, total, fatal };
}

export const SAMPLE_CSV = `recipient,amount,duration,start
0x70997970C51812dc3A010C7d01b50e0d17dc79C8,300,30d,
0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC,125.50,14d,
0x90F79bf6EB2c4f870365E785982E1f101E93b906,18,10m,
`;
