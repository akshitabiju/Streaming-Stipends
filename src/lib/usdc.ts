// USDC amounts. Everything is a bigint in the token's smallest unit
// (6 decimals: 1 USDC = 1_000_000). No floating point touches an amount.

export const USDC_DECIMALS = 6;
const UNIT = BigInt(1_000_000);
const grouping = new Intl.NumberFormat("en-US");

/** 1234567890n -> "1,234.56789" (trailing zeros trimmed, at least `min` decimals). */
export function formatUsdc(value: bigint, min = 2, max = USDC_DECIMALS): string {
  const negative = value < BigInt(0);
  const abs = negative ? -value : value;
  const whole = abs / UNIT;
  let frac = (abs % UNIT).toString().padStart(USDC_DECIMALS, "0").slice(0, max);
  while (frac.length > min && frac.endsWith("0")) frac = frac.slice(0, -1);
  return `${negative ? "-" : ""}${grouping.format(whole)}${frac ? `.${frac}` : ""}`;
}

/** Fixed 6 decimals, for the live ticking figures (digits must not jump around). */
export const formatUsdcLive = (value: bigint) => formatUsdc(value, USDC_DECIMALS);

/** "250" | "250.5" | "1,000.123456" -> units, or null if not a valid USDC amount. */
export function parseUsdc(input: string): bigint | null {
  const s = input.trim().replace(/,/g, "");
  if (!/^\d{1,12}(\.\d{1,6})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  return BigInt(whole) * UNIT + BigInt(frac.padEnd(USDC_DECIMALS, "0"));
}

export const shortAddress = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
