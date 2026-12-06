import type { Metadata } from "next";
import { CreateStreams } from "@/components/create-streams";

export const metadata: Metadata = { title: "Create streams" };

// The page body is only rendered once a wallet is connected (in the browser),
// so there is nothing to validate for instant navigation at build time.
export const instant = false;

export default function NewStreamsPage() {
  return <CreateStreams />;
}
