import Link from "next/link";
import {
  ArrowDownToLine, ArrowRight, Ban, Check, ChevronDown, Clock, FileSpreadsheet, Gem, PenLine, ShieldCheck, Waves,
} from "lucide-react";
import { HeroVisual } from "@/components/hero";
import { StepArt } from "@/components/money";
import { StreamSimulator } from "@/components/simulator";
import { Logo } from "@/components/ui";

const CONTRACT = process.env.NEXT_PUBLIC_STREAM_ADDRESS;
const ON_TESTNET = (process.env.NEXT_PUBLIC_CHAIN ?? "base-sepolia") !== "local";
const CONTRACT_URL = CONTRACT && ON_TESTNET ? `https://sepolia.basescan.org/address/${CONTRACT}` : null;

const FEATURES = [
  { icon: Waves, title: "Streams by the second", body: "A deposit unlocks continuously between a start and an end time. There is no pay-day to wait for." },
  { icon: ArrowDownToLine, title: "Withdraw any time", body: "Recipients take whatever has unlocked, whenever they like. Nobody has to approve it." },
  { icon: Ban, title: "Cancel and refund", body: "A payer can stop a stream. The recipient keeps what unlocked; the rest goes back to the payer." },
  { icon: FileSpreadsheet, title: "Bulk create from CSV", body: "Upload a sheet of wallets and amounts and fund a whole cohort in one transaction." },
  { icon: Clock, title: "Live balances", body: "The dashboard updates in real time, anchored to the blockchain's clock." },
  { icon: PenLine, title: "One-step funding", body: "Approve with a signed permit instead of sending a separate approval transaction." },
  { icon: Gem, title: "Streams are NFTs", body: "Each stream is a token. Transfer it and the new owner receives the stipend." },
  { icon: ShieldCheck, title: "Rules in a contract", body: "The money sits in an open smart contract, not with this website." },
];

const STEPS = [
  { n: "1", t: "Fund", v: "A payer locks USDC in the contract and chooses how long it should take to unlock. One stream, or a whole CSV of them." },
  { n: "2", t: "Stream", v: "The contract releases the money at a steady rate, second by second. Nobody presses a button; time does the work." },
  { n: "3", t: "Withdraw", v: "The recipient collects whatever has unlocked, whenever they like. If the payer cancels, the rest goes back." },
];

const FAQ = [
  { q: "Is this real money?", a: "No. It runs on Base Sepolia, a test network, with Circle's testnet USDC, which has no monetary value." },
  { q: "Can the payer take back money that has already unlocked?", a: "No. Cancelling returns only the part that has not unlocked yet. Unlocked money stays with the recipient, with no expiry, until they withdraw it." },
  { q: "Does the money reach the recipient's wallet automatically?", a: "No. Unlocked money waits in the contract until the recipient clicks Withdraw and confirms in their wallet. There is no deadline." },
  { q: "What do I need to use it?", a: "A wallet such as MetaMask set to Base Sepolia, a little test ETH for network fees, and test USDC from Circle's faucet." },
  { q: "Who holds the funds?", a: "The smart contract. This website never holds funds or private keys; it only reads the contract and passes your requests to your wallet." },
  { q: "Has the contract been audited?", a: "No. It has 24 automated tests but no professional audit, so it is for testnet use only." },
];

const PAYERS = ["Lock a stipend once, up front", "Fund a whole cohort from one CSV file", "Cancel any time and get back what has not unlocked", "See what has been paid and what is still locked"];
const RECIPIENTS = ["Watch your pay build up every second", "Withdraw whenever you like, with no approval", "Unlocked money has no expiry", "Your stream is a token you can transfer"];

function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-2.5">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5 text-sm text-muted">
          <Check className="mt-0.5 size-4 shrink-0 text-accent" /> {t}
        </li>
      ))}
    </ul>
  );
}

export default function LandingPage() {
  return (
    <div className="bg-surface text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5 sm:px-8">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm text-muted md:flex" aria-label="Sections">
            <a href="#how" className="transition-colors hover:text-ink">How it works</a>
            <a href="#try" className="transition-colors hover:text-ink">Simulator</a>
            <a href="#features" className="transition-colors hover:text-ink">Features</a>
            <a href="#faq" className="transition-colors hover:text-ink">FAQ</a>
            {CONTRACT_URL && <a href={CONTRACT_URL} target="_blank" rel="noreferrer" className="transition-colors hover:text-ink">Contract</a>}
          </nav>
          <Link href="/streams" className="btn btn-primary btn-sm">Open app</Link>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-[1120px] items-center gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[1.25fr_1fr] lg:py-20">
          <div>
            <p className="text-sm font-semibold text-accent">Stipend streaming for interns and teaching assistants</p>
            <h1 className="mt-4 text-[40px] font-semibold leading-[1.06] tracking-tight sm:text-5xl lg:text-[54px]">
              Pay by the second.
              <br />
              <span className="text-accent">Not by the month.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
              Streaming Stipends lets a payer lock USDC for interns and teaching assistants. It unlocks every second, the recipient withdraws any time, and the payer can cancel for a refund of whatever has not unlocked.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/streams" className="btn btn-primary btn-lg">Open app <ArrowRight className="size-4" /></Link>
              <a href="#how" className="btn btn-ghost btn-lg">See how it works</a>
            </div>
            <p className="mt-5 text-xs text-faint">Runs on Base Sepolia with Circle testnet USDC. No real money.</p>
          </div>
          <HeroVisual />
        </section>

        {/* Built with */}
        <div className="border-y border-line bg-bg">
          <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-center gap-x-8 gap-y-2 px-5 py-4 text-sm font-medium text-muted sm:px-8">
            <span className="text-xs font-semibold uppercase tracking-wide text-faint">Built with</span>
            {["Solidity", "Foundry", "wagmi", "Next.js", "Circle USDC", "Base"].map((t) => <span key={t}>{t}</span>)}
          </div>
        </div>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-[1120px] scroll-mt-20 px-5 py-16 sm:px-8 lg:py-20">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">How it works</h2>
          <p className="mt-3 max-w-xl text-muted">The contract enforces the schedule. Nobody has to trust a promise, and nobody has to press a button.</p>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n}>
                <div className="rounded-xl border border-line bg-surface px-4 py-3"><StepArt step={Number(s.n) as 1 | 2 | 3} /></div>
                <p className="mt-5 flex items-center gap-2.5 text-lg font-semibold">
                  <span className="grid size-7 place-items-center rounded-full bg-accent text-xs font-semibold text-white">{s.n}</span>
                  {s.t}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.v}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Simulator */}
        <section id="try" className="scroll-mt-20 border-y border-line bg-bg">
          <div className="mx-auto max-w-[1120px] px-5 py-16 sm:px-8 lg:py-20">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Try a stream without a wallet</h2>
                <p className="mt-3 max-w-xl text-muted">Choose an amount and a period, start the stream, then withdraw as the recipient or cancel as the payer, and see who ends up with what.</p>
              </div>
            </div>
            <StreamSimulator />
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-[1120px] scroll-mt-20 px-5 py-16 sm:px-8 lg:py-20">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">What it does</h2>
          <ul className="mt-10 grid gap-x-8 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <li key={f.title} className="border-t border-line pt-5">
                <f.icon className="size-5 text-accent" />
                <p className="mt-3 text-[15px] font-semibold">{f.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Audiences */}
        <section className="border-y border-line bg-bg">
          <div className="mx-auto grid max-w-[1120px] gap-6 px-5 py-16 sm:px-8 md:grid-cols-2 lg:py-20">
            <div className="card p-6 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-wide text-accent">For payers</p>
              <h3 className="mt-2 text-xl font-semibold tracking-tight">Departments, labs and companies</h3>
              <CheckList items={PAYERS} />
            </div>
            <div className="card p-6 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-wide text-warn">For recipients</p>
              <h3 className="mt-2 text-xl font-semibold tracking-tight">Interns and teaching assistants</h3>
              <CheckList items={RECIPIENTS} />
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-[760px] scroll-mt-20 px-5 py-16 sm:px-8 lg:py-20">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Questions</h2>
          <div className="mt-8 divide-y divide-line border-y border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-1">
                <summary className="flex items-center justify-between gap-4 py-4 text-[15px] font-medium">
                  {f.q}
                  <ChevronDown className="faq-chevron size-4 shrink-0 text-faint transition-transform" />
                </summary>
                <p className="pb-5 pr-8 text-sm leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Call to action */}
        <section className="px-5 pb-16 sm:px-8 lg:pb-20">
          <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-6 rounded-2xl bg-accent px-7 py-10 text-white sm:px-12">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Create your first stream</h2>
              <p className="mt-2 text-sm text-[#dbe6ff]">Connect a wallet to fund a stream or to collect one.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/streams" className="btn btn-lg bg-white text-accent hover:bg-[#eaf1ff]">Open app</Link>
              <Link href="/pay/new" className="btn btn-lg border-white/40 text-white hover:bg-white/10">Create a stream</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-bg">
        <div className="mx-auto grid max-w-[1120px] gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">Stipends that stream by the second, with the rules held in a smart contract.</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-faint">Product</p>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              <li><Link href="/streams" className="hover:text-ink">My streams</Link></li>
              <li><Link href="/pay" className="hover:text-ink">Outgoing streams</Link></li>
              <li><Link href="/pay/new" className="hover:text-ink">Create streams</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-faint">Resources</p>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {CONTRACT_URL && <li><a href={CONTRACT_URL} target="_blank" rel="noreferrer" className="hover:text-ink">Smart contract on BaseScan</a></li>}
              <li><a href="https://faucet.circle.com" target="_blank" rel="noreferrer" className="hover:text-ink">Circle testnet USDC faucet</a></li>
              <li><a href="#faq" className="hover:text-ink">FAQ</a></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-line">
          <p className="mx-auto max-w-[1120px] px-5 py-5 text-xs leading-relaxed text-faint sm:px-8">
            © 2026 Streaming Stipends. Testnet only: testnet USDC has no monetary value. The contract has automated tests but has not been professionally audited.
          </p>
        </div>
      </footer>
    </div>
  );
}
