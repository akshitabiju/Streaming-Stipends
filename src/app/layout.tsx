import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Streaming Stipends — Pay by the Second", template: "%s · Streaming Stipends" },
  description:
    "Stream USDC stipends by the second on Base Sepolia: create streams in bulk, withdraw any time, cancel and refund, with live balances.",
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* The site has one designed light theme. This asks the Dark Reader extension not to recolour it. */}
        <meta name="darkreader-lock" />
        <meta name="darkreader" content="streaming-stipends-light" />
        {/* Chrome's automatic dark mode must not recolour it either. */}
        <meta name="color-scheme" content="only light" />
      </head>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>{children}</body>
    </html>
  );
}
