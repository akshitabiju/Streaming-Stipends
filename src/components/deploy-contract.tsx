"use client";

// One-click deployment of StipendStream from the browser wallet.
// The wallet signs the deployment itself, so no private key is ever exported,
// typed into a terminal or stored in a file.

import { useState } from "react";
import Link from "next/link";
import { CircleCheck, Copy, ExternalLink, Rocket } from "lucide-react";
import { useBalance, useSwitchChain } from "wagmi";
import { getConnection, waitForTransactionReceipt } from "wagmi/actions";
import { encodeDeployData, formatEther } from "viem";
import { chain, EXPLORER, isConfigured, STREAM_ADDRESS, USDC_ADDRESS, wagmiConfig } from "@/lib/config";
import { useWallet } from "@/lib/hooks";
import { stipendStreamAbi } from "@/lib/stream-abi";
import { stipendStreamBytecode } from "@/lib/stream-bytecode";
import { explainError } from "@/lib/tx";
import { ConnectButtons } from "@/components/app-shell";
import { Logo } from "@/components/ui";

const STORAGE_KEY = "stipend.deployedAddress";

type Eip1193 = { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };

export function DeployContract() {
  const { mounted, connected, address, wrongChain } = useWallet();
  const { mutate: switchChain, isPending: switching } = useSwitchChain();
  const eth = useBalance({ address, chainId: chain.id, query: { enabled: Boolean(address) } });
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deployed, setDeployed] = useState<{ address: string; hash: string } | null>(null);
  const [copied, setCopied] = useState(false);

  async function deploy() {
    if (!address || step) return;
    setError(null);
    try {
      // Talk to the wallet directly, in the plainest way possible:
      //   1. ask it (again) for permission to use the account,
      //   2. make sure it is on the right network,
      //   3. send one transaction whose data is the contract's creation code.
      const provider = (await getConnection(wagmiConfig).connector?.getProvider()) as Eip1193 | undefined;
      if (!provider) throw new Error("Wallet not found. Reload the page and connect again.");

      setStep("Approve the connection in your wallet…");
      const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
      const from = accounts.find((a) => a.toLowerCase() === address.toLowerCase()) ?? accounts[0];
      if (!from) throw new Error("The wallet did not share an account. Unlock MetaMask and try again.");

      const walletChain = Number((await provider.request({ method: "eth_chainId" })) as string);
      if (walletChain !== chain.id) {
        setStep(`Approve switching to ${chain.name}…`);
        await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: `0x${chain.id.toString(16)}` }] });
      }

      setStep("Confirm the deployment in your wallet…");
      const data = encodeDeployData({ abi: stipendStreamAbi, bytecode: stipendStreamBytecode, args: [USDC_ADDRESS] });
      const hash = (await provider.request({ method: "eth_sendTransaction", params: [{ from, data }] })) as `0x${string}`;

      setStep("Waiting for the network to confirm…");
      const receipt = await waitForTransactionReceipt(wagmiConfig, { hash, chainId: chain.id });
      if (!receipt.contractAddress) throw new Error("The transaction was mined but created no contract.");
      window.localStorage.setItem(STORAGE_KEY, receipt.contractAddress);
      setDeployed({ address: receipt.contractAddress, hash });
    } catch (e) {
      // Show the wallet's own code and message too, so a failure can be diagnosed from a screenshot.
      const raw = e as { code?: number; message?: string; shortMessage?: string };
      const detail = raw?.code !== undefined ? ` (wallet code ${raw.code}: ${raw.message ?? ""})` : "";
      setError(
        raw?.code === 4001 ? "You rejected the request in your wallet."
        : raw?.code === 4100 ? `MetaMask says this site is not authorised for your account. In MetaMask, disconnect localhost:3000, reload this page, connect again and retry.${detail}`
        : e instanceof Error && !(raw?.shortMessage) ? `${e.message}${detail}`
        : `${explainError(e)}${detail}`,
      );
    } finally {
      setStep(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl px-5 py-10">
      <Logo />
      <h1 className="mt-10 text-4xl font-semibold leading-tight tracking-tight">
        Deploy the <span className="text-accent">contract.</span>
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        This publishes the StipendStream contract to <strong className="text-ink">{chain.name}</strong> from your wallet. It is done once.
        It costs a tiny amount of test ETH and uses Circle&rsquo;s testnet USDC at <span className="num">{USDC_ADDRESS.slice(0, 10)}…</span>
      </p>

      <div className="card mt-6 p-5 sm:p-6">
        {!mounted ? (
          <div className="skeleton h-24" />
        ) : isConfigured && !deployed ? (
          <>
            <p className="flex items-center gap-2 text-sm font-semibold text-accent"><CircleCheck className="size-4" /> A contract address is already configured</p>
            <p className="num mt-2 break-all text-sm">{STREAM_ADDRESS}</p>
            <Link href="/streams" className="btn btn-primary mt-4">Open the app</Link>
          </>
        ) : deployed ? (
          <>
            <p className="flex items-center gap-2 text-sm font-semibold text-accent"><CircleCheck className="size-4" /> Deployed</p>
            <p className="mt-3 text-xs text-muted">Contract address</p>
            <p className="num mt-1 break-all text-base font-semibold">{deployed.address}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary"
                onClick={async () => { await navigator.clipboard.writeText(deployed.address).catch(() => {}); setCopied(true); }}>
                <Copy className="size-4" /> {copied ? "Copied" : "Copy address"}
              </button>
              {EXPLORER && (
                <a className="btn btn-ghost" href={`${EXPLORER}/address/${deployed.address}`} target="_blank" rel="noreferrer">
                  View on BaseScan <ExternalLink className="size-3.5" />
                </a>
              )}
            </div>
            <p className="mt-4 rounded-lg bg-accent-soft px-3 py-2.5 text-sm leading-relaxed text-accent">
              Last step: put this address in <code>.env.local</code> as <code>NEXT_PUBLIC_STREAM_ADDRESS</code> and restart the site.
            </p>
          </>
        ) : !connected ? (
          <>
            <p className="text-sm font-medium">1. Connect the wallet that holds your test ETH</p>
            <div className="mt-3"><ConnectButtons /></div>
          </>
        ) : wrongChain ? (
          <>
            <p className="text-sm font-medium">2. Switch your wallet to {chain.name}</p>
            <button type="button" className="btn btn-primary mt-3" disabled={switching} onClick={() => switchChain({ chainId: chain.id })}>
              {switching ? "Switching…" : `Switch to ${chain.name}`}
            </button>
          </>
        ) : (
          <>
            <p className="text-sm font-medium">3. Deploy</p>
            <p className="mt-1 text-xs text-muted">
              Wallet <span className="num">{address?.slice(0, 6)}…{address?.slice(-4)}</span> · balance{" "}
              <span className="num">{eth.data ? Number(formatEther(eth.data.value)).toFixed(6) : "…"} ETH</span>
            </p>
            <button type="button" className="btn btn-primary btn-lg mt-4" disabled={Boolean(step)} onClick={deploy}>
              <Rocket className="size-4" /> {step ? "Working…" : "Deploy StipendStream"}
            </button>
            {step && <p role="status" className="mt-3 rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">{step}</p>}
          </>
        )}
        {error && <p role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
      </div>

      <p className="mt-4 text-xs leading-relaxed text-faint">
        Your wallet signs the deployment directly. No private key leaves it. Prefer the command line? See the README for the Foundry route.
      </p>
    </div>
  );
}
