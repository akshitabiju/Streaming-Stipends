import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { Providers } from "@/components/providers";

export const metadata: Metadata = { title: "Dashboard" };

// The dashboard is wallet-driven: there is no server-side session. The wallet
// address is the account, and every balance is read from the contract.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Providers>
      <AppShell>{children}</AppShell>
    </Providers>
  );
}
