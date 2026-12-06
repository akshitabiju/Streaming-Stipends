import { createConfig, http, injected, mock } from "wagmi";
import { baseSepolia, foundry } from "wagmi/chains";
import { isAddress, zeroAddress } from "viem";

// Which chain the site talks to. Set at build time:
//   NEXT_PUBLIC_CHAIN=base-sepolia  (default) Circle testnet USDC on Base Sepolia
//   NEXT_PUBLIC_CHAIN=local         a local anvil node with MockUSDC, for development
export const IS_LOCAL = process.env.NEXT_PUBLIC_CHAIN === "local";
export const chain = IS_LOCAL ? foundry : baseSepolia;

/** Circle testnet USDC on Base Sepolia — https://developers.circle.com/stablecoins/usdc-contract-addresses */
const BASE_SEPOLIA_USDC = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";

const address = (v: string | undefined) => (v && isAddress(v) ? (v as `0x${string}`) : undefined);

/** The deployed StipendStream contract. Unset until you deploy and fill in .env.local. */
export const STREAM_ADDRESS = address(process.env.NEXT_PUBLIC_STREAM_ADDRESS) ?? zeroAddress;
export const USDC_ADDRESS = address(process.env.NEXT_PUBLIC_USDC_ADDRESS) ?? (IS_LOCAL ? zeroAddress : BASE_SEPOLIA_USDC);
export const isConfigured = STREAM_ADDRESS !== zeroAddress && USDC_ADDRESS !== zeroAddress;

export const EXPLORER = IS_LOCAL ? null : "https://sepolia.basescan.org";
export const FAUCET_URL = "https://faucet.circle.com";

// anvil's well-known default accounts. Their keys are public test keys; they are
// offered as a "local test wallet" ONLY when NEXT_PUBLIC_CHAIN=local.
const ANVIL_ACCOUNTS = [
  "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
  "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
] as const;

export const LOCAL_ACCOUNT_LABELS = ["Account 1 (payer)", "Account 2 (intern)", "Account 3 (TA)"];
export const LOCAL_ACCOUNT_KEY = "stipend.localAccount";

/** Local mode: which test account is active. Chosen in the UI, remembered in the browser. */
function localAccounts() {
  let index = 0;
  try {
    index = Number(globalThis.localStorage?.getItem(LOCAL_ACCOUNT_KEY) ?? 0) % ANVIL_ACCOUNTS.length || 0;
  } catch {
    // storage unavailable (server render, private mode): use the first account
  }
  const active = ANVIL_ACCOUNTS[index];
  return [active, ...ANVIL_ACCOUNTS.filter((a) => a !== active)] as [`0x${string}`, ...`0x${string}`[]];
}

export const wagmiConfig = createConfig({
  chains: [chain],
  connectors: IS_LOCAL ? [mock({ accounts: localAccounts(), features: { reconnect: true, defaultConnected: true } }), injected()] : [injected()],
  transports: { [baseSepolia.id]: http(), [foundry.id]: http("http://127.0.0.1:8545") },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
