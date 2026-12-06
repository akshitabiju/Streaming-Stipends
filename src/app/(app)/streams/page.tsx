import type { Metadata } from "next";
import { StreamList } from "@/components/stream-list";

export const metadata: Metadata = { title: "My streams" };

// The page body is only rendered once a wallet is connected (in the browser),
// so there is nothing to validate for instant navigation at build time.
export const instant = false;

export default function StreamsPage() {
  return <StreamList kind="incoming" />;
}
