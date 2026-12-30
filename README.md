<div align="center">

# Streaming Stipends

**Pay by the second. Not by the month.**

Real-time, per-second stipend streaming on an Ethereum Layer 2.<br/>
Programmable money for interns and teaching assistants: trust-minimized, non-custodial, Sablier-style.

### [🔗 Try it live: streaming-stipends.vercel.app](https://streaming-stipends.vercel.app)

![Solidity](https://img.shields.io/badge/Solidity-0.8.28-363636?logo=solidity)
![Foundry](https://img.shields.io/badge/Foundry-tested-orange)
![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![wagmi](https://img.shields.io/badge/wagmi-3-1c1c1c)
![Base Sepolia](https://img.shields.io/badge/Base-Sepolia-0052FF?logo=coinbase)
![USDC](https://img.shields.io/badge/Circle-testnet%20USDC-2775CA)
![ERC-721](https://img.shields.io/badge/streams-ERC--721%20NFTs-8A2BE2)
![EIP-2612](https://img.shields.io/badge/approvals-EIP--2612%20permit-1d4ed8)
![Tests](https://img.shields.io/badge/tests-24%20passing%20%2B%20fuzzing-brightgreen)

<img src="docs/screenshots/landing.png" alt="Landing page: Pay by the second. Not by the month." width="100%" />

</div>

A payer locks USDC in a smart contract; it unlocks to the recipient continuously between a
start and an end time. Recipients withdraw whenever they like, and payers can cancel and get
back whatever has not unlocked.

## ✨ Highlights

- ⏱️ **Per-second accrual.** Money streams in real time; the balance ticks up every second, with no pay-day to wait for.
- 🔐 **Trust-minimized escrow.** Funds sit in an open smart contract with the rules written in code, not in anyone's promise.
- 🙅 **Non-custodial frontend.** The website never holds funds or private keys; your wallet signs every move.
- 📦 **Batch payroll from a CSV.** Fund up to 100 interns in a single on-chain transaction.
- ✍️ **Gasless approvals.** An EIP-2612 permit signature replaces the separate approval transaction: one confirm instead of two.
- 🎟️ **Streams as NFTs.** Every stream is an ERC-721 token with fully on-chain metadata and art; transfer it and the income follows.
- ↩️ **Cancel with a fair refund.** The recipient keeps every second they earned; the unstreamed rest returns to the payer.
- 🧮 **Precision-first maths.** Integer-only USDC (6 decimals), always rounded down, so the contract can never owe more than it holds.
- 🧪 **Fuzz-tested invariants.** 24 Foundry tests, including randomized fuzzing proving money is never created or lost.
- ⚡ **Live, reactive dashboard.** Real-time balances, animated money flow, interactive unlock charts.
- 🌐 **Layer 2 speed.** Runs on Base Sepolia (an Ethereum L2) with Circle's testnet USDC.

> Built as a student project. Testnet only, with tests but no professional audit.

## Screenshots

| Recipient dashboard | Payer dashboard |
|---|---|
| <img src="docs/screenshots/dashboard-incoming.png" alt="My streams: the live balance ticks up, money flows from the locked jar to the unlocked jar" /> | <img src="docs/screenshots/dashboard-outgoing.png" alt="Outgoing streams: a table of streams with a chart and a cancel-and-refund button" /> |
| Live balance ticking every second. Money drains from **Still locked** into **Unlocked for you**. | Every stream you funded, with progress, a live refund figure, an unlock chart and **Cancel and refund**. |

| Create a stream | How it works |
|---|---|
| <img src="docs/screenshots/create-stream.png" alt="Create streams: form with a live preview of how the money will unlock" /> | <img src="docs/screenshots/how-it-works.png" alt="How it works: fund, stream, withdraw" /> |
| One stream, or a whole CSV in one transaction, with a live preview of what unlocks after a minute, an hour and a day. | Fund, stream, withdraw, each step animated on the landing page. |

<img src="docs/screenshots/features.png" alt="Features: streams by the second, withdraw any time, cancel and refund, bulk CSV, live balances, one-step funding, streams are NFTs, rules in a contract" width="100%" />

*Dashboard screenshots were taken on a local test chain with sample streams; the landing page is the live site.*

> **Testnet only.** This runs on Base Sepolia with Circle's testnet USDC, which has no monetary
> value. The contract has automated tests but has **not been audited**; do not use it with real funds.

## What it does

| Brief | Where it lives |
|---|---|
| Stream USDC by the second | `StipendStream.sol`: `streamed = deposit × elapsed ÷ duration` |
| Create streams in bulk from a CSV | `createBatch` / `createBatchWithPermit` + the CSV tab on **Create streams** |
| Recipients withdraw any time | `withdraw`, `withdrawMax` + **My streams** |
| Payers cancel and get back the unstreamed balance | `cancel` + **Outgoing streams** |
| A dashboard ticks balances live | Live counters, charts and a progress ring, anchored to block time |
| ERC-20 permit | One-transaction funding with an EIP-2612 signature |
| Batch transactions | Up to 100 streams in one transaction, one token transfer |
| Stretch: each stream is an NFT | ERC-721 with on-chain metadata; transfer it and the new owner gets paid |

**Stack:** Solidity 0.8.28 · Foundry · OpenZeppelin 5 · Next.js 16 · React 19 · TypeScript · wagmi 3 · viem 2 ·
Tailwind CSS 4 · Circle testnet USDC · Base Sepolia.

## How the money logic works

- **Per-second maths.** `streamed = deposit × (now − start) ÷ (end − start)`, in integer arithmetic,
  rounded **down**. The contract can never owe more than it holds.
- **No dust.** At or after the end time, `streamed` equals the deposit exactly.
- **Conservation.** On cancel, `refund = deposit − streamed`. Recipient plus payer always add up to
  exactly the original deposit (fuzz-tested).
- **USDC has 6 decimals.** Amounts are integers in the smallest unit (1 USDC = 1,000,000). The
  frontend uses `bigint` throughout; no floating point touches an amount.
- **The contract is the clock.** Withdraw and cancel are computed at the block's timestamp. The
  ticking numbers on screen are a display estimate, anchored to the latest block's time.
- **Streams are NFTs.** The owner of token `id` is the recipient of stream `id`. Transferring the
  token transfers the right to withdraw, including anything already unlocked but not withdrawn.
- **Permit.** `createBatchWithPermit` takes the allowance from a signed EIP-2612 message, so the
  payer sends one transaction. The permit call is wrapped in `try/catch`, so a front-run permit
  cannot make the transaction fail.
- **Safety.** Reentrancy guard on every state-changing function, checks-effects-interactions,
  `SafeERC20`, `_mint` (no recipient callback), custom errors.

## Project layout

```
contracts/
  src/StipendStream.sol     the stream contract (ERC-721)
  src/StreamMetadata.sol    on-chain tokenURI (JSON + SVG)
  src/MockUSDC.sol          stand-in for USDC — tests and local chain only
  test/StipendStream.t.sol  24 tests, including fuzz tests
  script/Deploy.s.sol       deploys to Base Sepolia or a local chain
src/
  app/page.tsx              landing page with an interactive simulator
  app/(app)/streams         recipient dashboard
  app/(app)/pay             payer dashboard
  app/(app)/pay/new         create one stream or a CSV batch
  lib/tx.ts                 every transaction the site sends
  lib/stream-math.ts        display-side mirror of the contract's formula
  lib/csv.ts                CSV parsing and validation
  lib/config.ts             chain, addresses, wallet connectors
```

## Prerequisites

- Node.js 20.9+
- [Foundry](https://getfoundry.sh) (`forge`, `anvil`, `cast`)
- For Base Sepolia: a browser wallet such as MetaMask, with a little Base Sepolia ETH (for fees)
  and testnet USDC from <https://faucet.circle.com> (choose Base Sepolia)

```bash
npm install
npm run contracts:build     # compile the contracts and generate the frontend ABI
npm run contracts:test      # run the Foundry tests
```

## Run it locally (no wallet extension needed)

Three terminals:

```bash
npm run chain          # 1. a local blockchain (anvil), one block per second
npm run deploy:local   # 2. deploys MockUSDC + StipendStream and prints their addresses
```

Put the two printed addresses into `.env.local`:

```
NEXT_PUBLIC_CHAIN=local
NEXT_PUBLIC_STREAM_ADDRESS=<StipendStream address>
NEXT_PUBLIC_USDC_ADDRESS=<MockUSDC address>
```

```bash
npm run dev            # 3. http://localhost:3000
```

In local mode the site offers a **local test wallet** backed by anvil's well-known test accounts,
with a switcher for "payer", "intern" and "TA". Those keys are public; they exist only on your
machine's chain. Restarting anvil wipes the chain, so redeploy after a restart.

## Deploy to Base Sepolia

**Easiest: from the browser.** Set `NEXT_PUBLIC_CHAIN=base-sepolia` in `.env.local`, run
`npm run dev`, open `http://localhost:3000/deploy`, connect MetaMask and click
**Deploy StipendStream**. The wallet signs the deployment, so no private key is exported.
Put the address it shows into `.env.local` as `NEXT_PUBLIC_STREAM_ADDRESS` and restart.

This project's contract is deployed at
[`0x682bCE3787637E920e887A80FCcFA5503ef4f72D`](https://sepolia.basescan.org/address/0x682bCE3787637E920e887A80FCcFA5503ef4f72D)
on Base Sepolia.

**Alternative: from the command line with Foundry.**

1. **Import your deployer key into Foundry's encrypted keystore** (you are prompted for the key
   and a password; nothing is written to a file in this project):

   ```bash
   cast wallet import deployer --interactive
   ```

   Use a wallet you keep only for testing. Never paste a private key into chat, a commit or a
   `.env` file.

2. **Deploy** (asks for the keystore password):

   ```bash
   npm run deploy:base-sepolia
   ```

   It prints the `StipendStream` address. The script uses Circle's testnet USDC at
   `0x036CbD53842c5426634e7929541eC2318f3dCF7e`
   ([source](https://developers.circle.com/stablecoins/usdc-contract-addresses)).

3. **Point the site at it** in `.env.local`:

   ```
   NEXT_PUBLIC_CHAIN=base-sepolia
   NEXT_PUBLIC_STREAM_ADDRESS=<your deployed address>
   ```

4. `npm run dev`, connect MetaMask, and the site asks to switch to Base Sepolia.

Optional: verify the source on BaseScan with `forge verify-contract` (needs an Etherscan API key).

## CSV format

```
recipient,amount,duration,start
0x70997970C51812dc3A010C7d01b50e0d17dc79C8,300,30d,
0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC,125.50,14d,2026-12-01T09:00
```

| Column | Meaning |
|---|---|
| `recipient` | Wallet address |
| `amount` | USDC, up to 6 decimals |
| `duration` | A number plus `s`, `m`, `h`, `d` or `w` — e.g. `30d`, `12h`, `45m` |
| `start` | Optional date-time. Blank = starts when the transaction confirms |

A header row is optional. Commas, semicolons or tabs work as separators. Every row is validated
in the browser first; nothing is sent while any row is invalid. Up to 100 rows per batch.

## Hosting the website

The site is a standard Next.js app with only public configuration, so any Next.js host works.
These steps use [Vercel](https://vercel.com), which makes Next.js:

1. Put the project in a GitHub repository (private is fine).
2. In Vercel choose **Add New → Project**, import the repository and keep the detected Next.js
   settings (build command `npm run build`).
3. Add two environment variables before the first deploy:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_CHAIN` | `base-sepolia` |
   | `NEXT_PUBLIC_STREAM_ADDRESS` | the deployed `StipendStream` address (see above) |

4. Deploy. To use the dashboard, a visitor needs a wallet on Base Sepolia with a little test ETH
   (for fees) and test USDC from Circle's faucet.

The build does not need Foundry: the contract ABI and bytecode are committed as
`src/lib/stream-abi.ts` and `src/lib/stream-bytecode.ts`. An `amplify.yml` for AWS Amplify is also
included; it has not been tested.

## Testing

**Contract — `npm run contracts:test`** (24 tests, all passing):

- per-second accrual is exact (0.05 USDC/s for an hour = 180 USDC), rounds down, leaves no dust
- create: locks funds, mints the NFT, rejects bad input and missing allowance
- withdraw: partial and max, only by the owner or an approved operator, never more than unlocked
- cancel: refunds the unstreamed part, recipient keeps the rest, works before start, cannot repeat
- batch: one transfer for many streams, all-or-nothing on a bad row
- permit: works with no prior approval, survives a front-run permit, rejects a bad signature
- NFT: transfer moves the right to withdraw; payer can still cancel; on-chain tokenURI
- fuzz (512 runs each): conservation of funds, monotonic unlocking; multi-stream solvency

**Frontend, on a local chain, through the UI:** create a 3-stream CSV batch with permit, live
balances, withdraw, transfer a stream NFT, cancel with refund, NFT viewer.

**On Base Sepolia:** the contract is deployed (address above) and answers correctly
(`name`, `token`, `nextStreamId`). With a MetaMask wallet, a stream of 1 USDC over 10 minutes was
created with permit, ticked live in the dashboard, and was withdrawn in full after it ended;
balances were confirmed on-chain (wallet back to 20 USDC, contract holding 0).

**Not yet verified:** cancelling a stream, CSV batch create and NFT transfer on Base Sepolia
(all three verified on the local chain, as is partial-amount withdraw), the plain approve path
through the UI, and a hosted deployment.

## Known limitations

- Not audited. Testnet use only.
- The live figures are estimates between blocks; the amount you actually receive is whatever the
  contract computes when your transaction is mined (always at least what was shown a moment earlier).
- A batch is limited to 100 rows in the UI to stay well inside the block gas limit.
- The payer of a stream is fixed; only the recipient side (the NFT) is transferable.
- `streamsOwnedBy` and `streamsSentBy` return full arrays; fine for a demo, but a wallet with
  thousands of streams would need pagination or an indexer.
