"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowDownToLine, ArrowUpFromLine, CirclePlus, Droplets, LogOut, TriangleAlert, Wallet, type LucideIcon } from "lucide-react";
import { useConnect, useConnectors, useDisconnect, useSwitchChain } from "wagmi";
import { chain, FAUCET_URL, IS_LOCAL, isConfigured, LOCAL_ACCOUNT_KEY, LOCAL_ACCOUNT_LABELS } from "@/lib/config";
import { useMounted, useUsdcBalance, useWallet } from "@/lib/hooks";
import { explainError, mintTestUsdc } from "@/lib/tx";
import { formatUsdc, shortAddress } from "@/lib/usdc";
import { Logo, cx } from "@/components/ui";

type NavItem = { href: string; label: string; short: string; icon: LucideIcon };
const NAV: NavItem[] = [
  { href: "/streams", label: "My streams", short: "Incoming", icon: ArrowDownToLine },
  { href: "/pay", label: "Outgoing streams", short: "Outgoing", icon: ArrowUpFromLine },
  { href: "/pay/new", label: "Create streams", short: "Create", icon: CirclePlus },
];

/** Connect buttons. In local mode a built-in test wallet is offered first. */
export function ConnectButtons({ large = false }: { large?: boolean }) {
  const mounted = useMounted();
  const connectors = useConnectors();
  const { mutate: connect, isPending, error } = useConnect();
  const hasInjected = mounted && typeof window !== "undefined" && "ethereum" in window;
  const size = large ? "btn-lg" : "";

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap gap-2">
        {connectors.map((c) => {
          const isMock = c.id === "mock";
          if (!isMock && !hasInjected) return null;
          return (
            <button key={c.uid} type="button" disabled={isPending} onClick={() => connect({ connector: c, chainId: chain.id })}
              className={cx("btn", size, isMock || !IS_LOCAL ? "btn-primary" : "btn-ghost")}>
              <Wallet className="size-4" />
              {isMock ? "Use local test wallet" : isPending ? "Connecting…" : "Connect wallet"}
            </button>
          );
        })}
        {mounted && !hasInjected && !IS_LOCAL && (
          <a className={cx("btn btn-primary", size)} href="https://metamask.io/download" target="_blank" rel="noreferrer">
            <Wallet className="size-4" /> Install MetaMask
          </a>
        )}
      </div>
      {mounted && !hasInjected && !IS_LOCAL && (
        <p className="text-xs text-muted">No wallet found in this browser. Install MetaMask, then reload this page.</p>
      )}
      {error && <p className="text-xs text-danger">{explainError(error)}</p>}
    </div>
  );
}

function LocalAccountSwitcher() {
  const stored = typeof window === "undefined" ? "0" : (window.localStorage.getItem(LOCAL_ACCOUNT_KEY) ?? "0");
  return (
    <select aria-label="Test account" className="input h-9 w-44 text-xs" defaultValue={stored}
      onChange={(e) => {
        window.localStorage.setItem(LOCAL_ACCOUNT_KEY, e.target.value);
        window.location.reload(); // the wallet config is built once, at page load
      }}>
      {LOCAL_ACCOUNT_LABELS.map((label, i) => <option key={label} value={i}>{label}</option>)}
    </select>
  );
}

function WalletMenu() {
  const { connected, address, wrongChain, connectorName } = useWallet();
  const balance = useUsdcBalance(address);
  const { mutate: disconnect } = useDisconnect();
  const [minting, setMinting] = useState(false);
  if (!connected || !address) return null;
  const usingMock = connectorName === "Mock Connector";

  return (
    <div className="flex items-center gap-2">
      {usingMock && <LocalAccountSwitcher />}
      {!wrongChain && isConfigured && (
        <span className="num hidden rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium sm:inline">
          {balance.data === undefined ? "…" : formatUsdc(balance.data)} USDC
        </span>
      )}
      {IS_LOCAL && isConfigured && !wrongChain && (
        <button type="button" className="btn btn-ghost btn-sm hidden md:inline-flex" disabled={minting} title="Mint 1,000 MockUSDC (local chain only)"
          onClick={async () => {
            setMinting(true);
            try { await mintTestUsdc(address, BigInt(1_000_000_000)); await balance.refetch(); } catch { /* shown on next action */ }
            setMinting(false);
          }}>
          <Droplets className="size-3.5" /> {minting ? "Minting…" : "Get test USDC"}
        </button>
      )}
      <span className="num whitespace-nowrap rounded-lg bg-raised px-3 py-1.5 text-xs font-medium text-ink" title={address}>{shortAddress(address)}</span>
      <button type="button" aria-label="Disconnect wallet" title="Disconnect" onClick={() => disconnect()}
        className="grid size-8 place-items-center rounded-lg border border-line text-muted transition-colors hover:border-line-strong hover:text-ink">
        <LogOut className="size-4" />
      </button>
    </div>
  );
}

/** What stands between the visitor and the dashboard, if anything. */
function Gate({ children }: { children: ReactNode }) {
  const { mounted, connected, wrongChain } = useWallet();
  const { mutate: switchChain, isPending, error } = useSwitchChain();

  if (!mounted) return <div className="skeleton h-64" aria-busy="true" />;

  if (!isConfigured) {
    return (
      <Notice title="The contract address is not set yet">
        <p>
          Deploy the <code>StipendStream</code> contract, then put its address in <code>.env.local</code> as{" "}
          <code>NEXT_PUBLIC_STREAM_ADDRESS</code> and restart the site. The README has the exact commands.
        </p>
      </Notice>
    );
  }
  if (!connected) {
    return (
      <div className="card mx-auto mt-6 max-w-lg p-8 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-xl bg-accent-soft text-accent"><Wallet className="size-6" /></span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight">Connect your wallet</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
          Your wallet is your account here. Connect it to see the streams you receive and the ones you fund on {chain.name}.
        </p>
        <div className="mt-6 flex justify-center"><ConnectButtons /></div>
      </div>
    );
  }
  if (wrongChain) {
    return (
      <Notice title={`Your wallet is on a different network`}>
        <p>This site works on <strong>{chain.name}</strong>. Switch networks to continue.</p>
        <button type="button" className="btn btn-primary mt-4" disabled={isPending} onClick={() => switchChain({ chainId: chain.id })}>
          {isPending ? "Switching…" : `Switch to ${chain.name}`}
        </button>
        {error && <p className="mt-2 text-xs text-danger">{explainError(error)}</p>}
      </Notice>
    );
  }
  return <>{children}</>;
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="card mx-auto mt-6 max-w-lg p-6">
      <p className="flex items-center gap-2 text-sm font-semibold text-warn"><TriangleAlert className="size-4" /> {title}</p>
      <div className="mt-2 text-sm leading-relaxed text-muted [&_code]:rounded [&_code]:bg-raised [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[12px] [&_code]:text-ink">{children}</div>
    </div>
  );
}

const isCurrent = (pathname: string, href: string) => pathname === href;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-[240px] shrink-0 flex-col border-r border-line bg-surface px-3 py-5 lg:flex">
        <div className="px-3 pb-6"><Logo href="/" /></div>
        <nav className="flex flex-1 flex-col gap-0.5" aria-label="Main">
          {NAV.map((item) => {
            const active = isCurrent(pathname, item.href);
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
                className={cx("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                  active ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-raised hover:text-ink")}>
                <item.icon className="size-[18px]" /> {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-1 px-3 text-xs text-faint">
          <p className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-neon" /> {chain.name}</p>
          {!IS_LOCAL && (
            <a href={FAUCET_URL} target="_blank" rel="noreferrer" className="block text-accent hover:underline">Get testnet USDC ↗</a>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface px-4 sm:px-6 lg:h-16 lg:px-8">
          <span className="lg:hidden"><Logo href="/" compact /></span>
          <p className="hidden text-sm text-muted lg:block">Testnet only — no real money</p>
          <WalletMenu />
        </header>
        <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">
          <Gate>{children}</Gate>
        </main>
      </div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {NAV.map((item) => {
          const active = isCurrent(pathname, item.href);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
              className={cx("flex flex-col items-center gap-1 py-2.5 text-[11px]", active ? "text-accent" : "text-muted")}>
              <item.icon className="size-5" /> {item.short}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
