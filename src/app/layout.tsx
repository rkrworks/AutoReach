import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });

export const metadata: Metadata = {
  title: "AutoReach — Hybrid Linux & Cloud Outreach Engine",
  description:
    "Zero-dependency Fedora systemd email daemon paired with a Next.js 15 Outreach Command Center, strict 10/day quota enforcement, and Vercel Cron dispatch.",
  openGraph: {
    title: "AutoReach — Hybrid Linux & Cloud Outreach Engine",
    description:
      "Automated cold-outreach engine running locally via Fedora systemd or in the cloud via Vercel Cron & Upstash Redis.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable}`}>
      <body className="min-h-screen bg-obsidian text-zinc-100">{children}</body>
    </html>
  );
}
