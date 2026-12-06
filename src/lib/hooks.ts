"use client";

import { useSyncExternalStore } from "react";
import { useBlock, useConnection, useReadContract } from "wagmi";
import { useWallNow } from "@/components/tick";
import { chain, isConfigured, STREAM_ADDRESS, USDC_ADDRESS } from "./config";
import { erc20Abi } from "./erc20-abi";
import { stipendStreamAbi } from "./stream-abi";
import type { Stream } from "./stream-math";

const noop = () => () => {};
/** False during server render and the first client render, true afterwards (avoids hydration mismatches). */
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

/** The connected wallet, and whether it is on the chain this site uses. */
export function useWallet() {
  const mounted = useMounted();
  const c = useConnection();
  const connected = mounted && c.isConnected && Boolean(c.address);
  return {
    mounted,
    connected,
    address: connected ? c.address : undefined,
    wrongChain: connected && c.chainId !== chain.id,
    connectorName: c.connector?.name,
  };
}

/**
 * "Now" according to the blockchain, in milliseconds, advancing smoothly.
 * The latest block's timestamp is the anchor; between refreshes it is advanced
 * by how much time has passed on this device since that block was fetched. Only
 * a difference of device-clock readings is used, so a PC clock that is set to
 * the wrong time does not skew the display. Returns 0 until a block is known.
 */
export function useChainNow(): number {
  const wall = useWallNow();
  const { data: block, dataUpdatedAt } = useBlock({ chainId: chain.id, query: { refetchInterval: 12_000 } });
  if (!block || wall === 0) return 0;
  return Number(block.timestamp) * 1000 + Math.max(0, wall - dataUpdatedAt);
}

export function useStreams(kind: "incoming" | "outgoing", address: `0x${string}` | undefined) {
  const enabled = Boolean(address) && isConfigured;
  const ids = useReadContract({
    address: STREAM_ADDRESS, abi: stipendStreamAbi, chainId: chain.id,
    functionName: kind === "incoming" ? "streamsOwnedBy" : "streamsSentBy",
    args: address ? [address] : undefined,
    query: { enabled, refetchInterval: 15_000 },
  });
  const list = useReadContract({
    address: STREAM_ADDRESS, abi: stipendStreamAbi, chainId: chain.id,
    functionName: "getStreams",
    args: ids.data ? [ids.data] : undefined,
    query: { enabled: enabled && Boolean(ids.data?.length), refetchInterval: 15_000 },
  });

  const streams: Stream[] = (ids.data?.length ? (list.data ?? []) : []).map((s) => ({
    id: s.id, sender: s.sender, recipient: s.recipient, startTime: s.startTime, endTime: s.endTime,
    canceled: s.canceled, deposit: s.deposit, withdrawn: s.withdrawn, streamed: s.streamed, withdrawable: s.withdrawable,
  }));
  streams.sort((a, b) => Number(b.id - a.id)); // newest first

  return {
    streams,
    loading: enabled && (ids.isLoading || (Boolean(ids.data?.length) && list.isLoading)),
    error: ids.error ?? list.error,
    refetch: async () => {
      await ids.refetch();
      await list.refetch();
    },
  };
}

export function useUsdcBalance(address: `0x${string}` | undefined) {
  return useReadContract({
    address: USDC_ADDRESS, abi: erc20Abi, chainId: chain.id, functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(address) && isConfigured, refetchInterval: 15_000 },
  });
}
