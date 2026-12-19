import Link from "next/link";
import { ArrowUpRight, Github, Terminal } from "lucide-react";

interface NavbarProps {
  active?: "home" | "dashboard";
}

export function Navbar({ active = "home" }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-obsidian/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-zinc-100 hover:text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
            <Terminal className="h-4 w-4" />
          </span>
          <span className="font-semibold tracking-tight">AutoReach</span>
          <span className="hidden rounded border border-line bg-panel px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline">
            v2.0
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {active === "home" ? (
            <>
              <a href="#architecture" className="hidden px-3 py-1.5 text-sm text-zinc-400 hover:text-zinc-100 md:inline">
                Architecture
              </a>
              <a href="#pacing" className="hidden px-3 py-1.5 text-sm text-zinc-400 hover:text-zinc-100 md:inline">
                Pacing
              </a>
              <a href="#fedora" className="hidden px-3 py-1.5 text-sm text-zinc-400 hover:text-zinc-100 md:inline">
                Fedora Setup
              </a>
            </>
          ) : (
            <Link href="/" className="px-3 py-1.5 text-sm text-zinc-400 hover:text-zinc-100">
              Showcase
            </Link>
          )}
          <a
            href="https://github.com/rkrworks/AutoReach"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-zinc-400 hover:bg-panelSoft hover:text-zinc-100 transition"
            aria-label="GitHub repository"
          >
            <Github className="h-4 w-4" />
            <span className="hidden sm:inline">Source</span>
          </a>
          {active === "home" ? (
            <Link href="/dashboard" className="btn-primary ml-1 px-3.5 py-1.5 text-sm">
              Command Center
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <span className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Command Center
            </span>
          )}
        </nav>
      </div>
    </header>
  );
}
