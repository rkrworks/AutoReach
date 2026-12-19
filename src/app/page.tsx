import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Cpu,
  Database,
  Mail,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { PacingSimulator } from "@/components/PacingSimulator";
import { FedoraInstallGen } from "@/components/FedoraInstallGen";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-obsidian">
      <Navbar active="home" />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-line/70">
          <div className="bg-grid-subtle pointer-events-none absolute inset-0 opacity-60" />
          <div className="pointer-events-none absolute left-1/2 top-0 h-[360px] w-[720px] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[120px]" />

          <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Fedora systemd + Next.js 15 + Vercel Cron
            </div>

            <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-6xl">
              Cold outreach built like{" "}
              <span className="text-emerald-400">systems software.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">
              AutoReach pairs a zero-dependency Python/SQLite Fedora Linux daemon with an authenticated Next.js 15 Command Center. Strict 10/day quotas, anti-spam jitter, spam-score linting, and pluggable cloud or local dispatch.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/dashboard" className="btn-primary px-5 py-2.5">
                Launch Command Center
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#fedora" className="btn-secondary px-5 py-2.5">
                <Terminal className="h-4 w-4 text-emerald-400" />
                Fedora Setup Generator
              </a>
            </div>

            {/* Compact telemetry strip */}
            <div className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Daily Safety Cap", value: "10 / day", icon: ShieldCheck },
                { label: "Python Dependencies", value: "0 external", icon: Cpu },
                { label: "Cloud Cron (IST)", value: "10:00 AM", icon: Clock },
                { label: "Storage Modes", value: "Redis · SQLite · Demo", icon: Database },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="surface-card flex items-center gap-3.5 px-4 py-3.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-obsidian text-emerald-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-zinc-500">{stat.label}</p>
                      <p className="font-mono text-sm font-medium text-zinc-100">{stat.value}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Architecture */}
        <section id="architecture" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mb-10">
            <p className="font-mono text-xs uppercase tracking-widest text-emerald-400">
              Hybrid Architecture
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              One outreach engine, two runtimes.
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div className="surface-card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <Terminal className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-white">Fedora Linux Agent</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Pure stdlib Python runner in <code className="font-mono text-zinc-200">fedora-agent/</code> with SQLite deduplication, lockfile safety, desktop notifications, and an optional <code className="font-mono text-zinc-200">serve</code> HTTP bridge on port 8765.
              </p>
            </div>

            <div className="surface-card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
                <Zap className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-white">Command Center UI</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Authenticated Next.js 15 dashboard with HMAC session cookies, instant Demo Mode, drag-and-drop CSV lead ingestion, Fedora CSV export, and real-time spam-risk template linting.
              </p>
            </div>

            <div className="surface-card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400">
                <Mail className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-white">Cloud Cron Dispatch</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Vercel Cron triggers <code className="font-mono text-zinc-200">/api/cron/daily</code> at 04:30 UTC (10:00 AM IST), protected by <code className="font-mono text-zinc-200">CRON_SECRET</code>, backed by Upstash Redis and Nodemailer Gmail SMTP.
              </p>
            </div>
          </div>
        </section>

        <div className="border-t border-line/60 bg-dot-subtle">
          <PacingSimulator />
        </div>

        <div className="border-t border-line/60">
          <FedoraInstallGen />
        </div>
      </main>

      <footer className="border-t border-line bg-panel/50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-xs text-zinc-500 sm:flex-row sm:px-6">
          <span>AutoReach · Built by Kaushik Ram Ravuru</span>
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="hover:text-zinc-200">Dashboard</Link>
            <a href="https://github.com/rkrworks/AutoReach" target="_blank" rel="noreferrer" className="hover:text-zinc-200">
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
