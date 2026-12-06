import type { Metadata } from "next";
import { DeployContract } from "@/components/deploy-contract";
import { Providers } from "@/components/providers";

export const metadata: Metadata = { title: "Deploy" };

export default function DeployPage() {
  return (
    <Providers>
      <DeployContract />
    </Providers>
  );
}
