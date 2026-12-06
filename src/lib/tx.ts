// Every transaction the site can send. Each function simulates the call first
// (so a contract rejection is reported before the wallet is asked to sign),
// sends it, and waits for it to be mined.

import { getConnection, readContract, signTypedData, simulateContract, waitForTransactionReceipt } from "wagmi/actions";
import { BaseError, ContractFunctionRevertedError, encodeFunctionData, parseSignature, UserRejectedRequestError } from "viem";
import { chain, STREAM_ADDRESS, USDC_ADDRESS, wagmiConfig as config } from "./config";
import { erc20Abi } from "./erc20-abi";
import { stipendStreamAbi } from "./stream-abi";

type Address = `0x${string}`;
export type NewStream = { recipient: Address; deposit: bigint; durationSeconds: number; startTime: number };
export type Progress = (step: string) => void;

const stream = { address: STREAM_ADDRESS, abi: stipendStreamAbi, chainId: chain.id } as const;
const usdc = { address: USDC_ADDRESS, abi: erc20Abi, chainId: chain.id } as const;

const wait = (hash: Address) => waitForTransactionReceipt(config, { hash, chainId: chain.id });

type Eip1193 = { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };

/**
 * Makes sure the wallet has authorised this site for `account` and is on the
 * right network. Wallets can end up connected-but-not-authorised (MetaMask then
 * answers 4100); asking again is harmless when permission already exists.
 */
async function wallet(account: Address): Promise<Eip1193> {
  const provider = (await getConnection(config).connector?.getProvider()) as Eip1193 | undefined;
  if (!provider) throw new Error("WALLET_NOT_FOUND");
  const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
  if (!accounts.some((a) => a.toLowerCase() === account.toLowerCase())) throw new Error("WRONG_ACCOUNT");
  const current = Number((await provider.request({ method: "eth_chainId" })) as string);
  if (current !== chain.id) {
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: `0x${chain.id.toString(16)}` }] });
  }
  return provider;
}

/**
 * Sends one transaction in the plainest way a wallet understands
 * (eth_sendTransaction with from / to / data) and waits for it to be mined.
 * The wallet estimates gas and fees itself.
 */
async function submit(account: Address, to: Address, data: `0x${string}`) {
  const provider = await wallet(account);
  const hash = (await provider.request({ method: "eth_sendTransaction", params: [{ from: account, to, data }] })) as Address;
  return wait(hash);
}

/** The latest block's timestamp: end times are computed from chain time, not the PC clock. */
async function chainNow(): Promise<number> {
  const { getBlock } = await import("wagmi/actions");
  return Number((await getBlock(config, { chainId: chain.id })).timestamp);
}

/**
 * Create one or many streams in a single transaction.
 *
 * With `usePermit` the payer signs an EIP-2612 message (free, no gas) and the
 * contract takes its allowance from that signature: one transaction in total.
 * Otherwise a normal `approve` transaction is sent first when needed.
 */
export async function createStreams(account: Address, items: NewStream[], usePermit: boolean, onStep: Progress) {
  const total = items.reduce((sum, i) => sum + i.deposit, BigInt(0));
  const balance = await readContract(config, { ...usdc, functionName: "balanceOf", args: [account] });
  if (balance < total) throw new Error("INSUFFICIENT_USDC");

  const now = await chainNow();
  const batch = items.map((i) => ({
    recipient: i.recipient,
    deposit: i.deposit,
    startTime: i.startTime, // 0 = start when the transaction is mined
    endTime: (i.startTime || now) + i.durationSeconds,
  }));

  if (usePermit) {
    await wallet(account);
    onStep("Sign the USDC permit in your wallet (no gas)…");
    const [nonce, name, version] = await Promise.all([
      readContract(config, { ...usdc, functionName: "nonces", args: [account] }),
      readContract(config, { ...usdc, functionName: "name" }),
      readContract(config, { ...usdc, functionName: "version" }),
    ]);
    const deadline = BigInt(now + 30 * 60);
    const signature = await signTypedData(config, {
      account,
      domain: { name, version, chainId: chain.id, verifyingContract: USDC_ADDRESS },
      types: {
        Permit: [
          { name: "owner", type: "address" },
          { name: "spender", type: "address" },
          { name: "value", type: "uint256" },
          { name: "nonce", type: "uint256" },
          { name: "deadline", type: "uint256" },
        ],
      },
      primaryType: "Permit",
      message: { owner: account, spender: STREAM_ADDRESS, value: total, nonce, deadline },
    });
    const { r, s, yParity } = parseSignature(signature);

    onStep("Confirm the transaction in your wallet…");
    const args = [batch, total, deadline, yParity + 27, r, s] as const;
    await simulateContract(config, { ...stream, account, functionName: "createBatchWithPermit", args });
    return submit(account, STREAM_ADDRESS, encodeFunctionData({ abi: stipendStreamAbi, functionName: "createBatchWithPermit", args }));
  }

  const allowance = await readContract(config, { ...usdc, functionName: "allowance", args: [account, STREAM_ADDRESS] });
  if (allowance < total) {
    onStep("Step 1 of 2 — approve the USDC amount in your wallet…");
    await simulateContract(config, { ...usdc, account, functionName: "approve", args: [STREAM_ADDRESS, total] });
    await submit(account, USDC_ADDRESS, encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [STREAM_ADDRESS, total] }));
  }
  onStep("Confirm the transaction in your wallet…");
  await simulateContract(config, { ...stream, account, functionName: "createBatch", args: [batch] });
  return submit(account, STREAM_ADDRESS, encodeFunctionData({ abi: stipendStreamAbi, functionName: "createBatch", args: [batch] }));
}

export async function withdrawMax(account: Address, id: bigint) {
  await simulateContract(config, { ...stream, account, functionName: "withdrawMax", args: [id] });
  return submit(account, STREAM_ADDRESS, encodeFunctionData({ abi: stipendStreamAbi, functionName: "withdrawMax", args: [id] }));
}

/** Withdraw part of the unlocked balance. The contract rejects more than is unlocked. */
export async function withdrawAmount(account: Address, id: bigint, amount: bigint) {
  await simulateContract(config, { ...stream, account, functionName: "withdraw", args: [id, amount] });
  return submit(account, STREAM_ADDRESS, encodeFunctionData({ abi: stipendStreamAbi, functionName: "withdraw", args: [id, amount] }));
}

export type NftMetadata = { name: string; description: string; image: string; attributes: Array<{ trait_type: string; value: string | number }> };

/** Reads the stream NFT's on-chain metadata (a base64 data URI holding JSON + an SVG). */
export async function readNftMetadata(id: bigint): Promise<NftMetadata> {
  const uri = await readContract(config, { ...stream, functionName: "tokenURI", args: [id] });
  const json = atob(uri.slice(uri.indexOf(",") + 1));
  return JSON.parse(json) as NftMetadata;
}

export async function cancelStream(account: Address, id: bigint) {
  await simulateContract(config, { ...stream, account, functionName: "cancel", args: [id] });
  return submit(account, STREAM_ADDRESS, encodeFunctionData({ abi: stipendStreamAbi, functionName: "cancel", args: [id] }));
}

/** Transfer the stream NFT: the new owner becomes the recipient. */
export async function transferStream(account: Address, id: bigint, to: Address) {
  await simulateContract(config, { ...stream, account, functionName: "transferFrom", args: [account, to, id] });
  return submit(account, STREAM_ADDRESS, encodeFunctionData({ abi: stipendStreamAbi, functionName: "transferFrom", args: [account, to, id] }));
}

/** Local chain only: mint MockUSDC to yourself. */
export async function mintTestUsdc(account: Address, amount: bigint) {
  await simulateContract(config, { ...usdc, account, functionName: "mint", args: [account, amount] });
  return submit(account, USDC_ADDRESS, encodeFunctionData({ abi: erc20Abi, functionName: "mint", args: [account, amount] }));
}

const CONTRACT_ERRORS: Record<string, string> = {
  ZeroAddress: "A recipient address is empty.",
  ZeroDeposit: "Every stream needs an amount greater than 0.",
  InvalidTimeRange: "The end time must be after the start time and in the future.",
  EmptyBatch: "There are no streams to create.",
  StreamDoesNotExist: "That stream does not exist.",
  NotRecipient: "Only the owner of this stream can withdraw from it.",
  NotSender: "Only the wallet that funded this stream can cancel it.",
  AlreadyCanceled: "This stream was already canceled.",
  AlreadyFullyStreamed: "This stream has finished, so there is nothing left to cancel.",
  ZeroAmount: "Nothing has unlocked yet.",
  AmountExceedsWithdrawable: "That is more than has unlocked so far.",
  ERC721InvalidReceiver: "That address cannot receive a stream.",
  ERC20InsufficientBalance: "Not enough USDC in your wallet.",
  ERC20InsufficientAllowance: "The USDC approval was too small. Try again.",
};

/** Turns wallet / RPC / contract errors into one sentence a person can act on. */
export function explainError(e: unknown): string {
  if (e instanceof Error && e.message === "INSUFFICIENT_USDC") return "Not enough USDC in your wallet for this total.";
  if (e instanceof Error && e.message === "WALLET_NOT_FOUND") return "Wallet not found. Reload the page and connect again.";
  if (e instanceof Error && e.message === "WRONG_ACCOUNT") return "Your wallet is on a different account than the one connected here. Switch back, or disconnect and reconnect.";
  // Errors thrown by the wallet itself (EIP-1193): { code, message }
  const w = e as { code?: number; message?: string };
  if (w?.code === 4001) return "You rejected the request in your wallet.";
  if (w?.code === 4100) return "Your wallet has not authorised this site. Disconnect localhost in MetaMask, reload, connect again and retry.";
  if (typeof w?.code === "number" && /insufficient funds/i.test(w.message ?? "")) return "Not enough ETH in your wallet to pay the network fee.";
  if (e instanceof BaseError) {
    if (e.walk((err) => err instanceof UserRejectedRequestError)) return "You rejected the request in your wallet.";
    const revert = e.walk((err) => err instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) {
      const name = revert.data?.errorName ?? "";
      return CONTRACT_ERRORS[name] ?? `The contract rejected this${name ? ` (${name})` : ""}.`;
    }
    if (/insufficient funds/i.test(e.message)) return "Not enough ETH in your wallet to pay the network fee.";
    if (/chain|network/i.test(e.shortMessage)) return `Switch your wallet to ${chain.name} and try again.`;
    return e.shortMessage;
  }
  if (typeof w?.code === "number" && w.message) return `Wallet error ${w.code}: ${w.message}`;
  return "Something went wrong. Please try again.";
}
