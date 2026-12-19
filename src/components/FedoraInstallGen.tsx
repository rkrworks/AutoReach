"use client";

import { useState } from "react";
import { Check, Copy, Terminal } from "lucide-react";

type Tab = "commands" | "service" | "timer";

export function FedoraInstallGen() {
  const [user, setUser] = useState("kaushik");
  const [dir, setDir] = useState("/home/kaushik/AutoReach/fedora-agent");
  const [schedule, setSchedule] = useState("hourly");
  const [enableBridge, setEnableBridge] = useState(true);
  const [tab, setTab] = useState<Tab>("commands");
  const [copied, setCopied] = useState(false);

  const cleanDir = dir.trim().replace(/\/+$/, "") || `/home/${user}/AutoReach/fedora-agent`;

  const serviceUnit = `[Unit]
Description=AutoReach Daily Outreach Email Agent
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
WorkingDirectory=${cleanDir}
ExecStart=/usr/bin/python3 ${cleanDir}/run.py run
Environment=PYTHONUNBUFFERED=1
Nice=10

[Install]
WantedBy=default.target`;

  const timerUnit = `[Unit]
Description=Run AutoReach (${schedule}) — strict 10/day quota via SQLite

[Timer]
OnCalendar=${schedule}
RandomizedDelaySec=12m
Persistent=true
Unit=autoreach.service

[Install]
WantedBy=timers.target`;

  const commands = [
    `git clone https://github.com/rkrworks/AutoReach.git`,
    `cd ${cleanDir}`,
    `./install_fedora.sh`,
    `python3 run.py test-smtp`,
    `python3 run.py run --dry-run`,
    enableBridge ? `python3 run.py serve --port 8765` : `# Optional: python3 run.py serve --port 8765`,
    `sudo loginctl enable-linger "${user || "your-user"}"`,
  ].join("\n");

  const activeContent = tab === "service" ? serviceUnit : tab === "timer" ? timerUnit : commands;

  async function copyActive() {
    await navigator.clipboard.writeText(activeContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section id="fedora" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <div className="mb-8">
        <p className="font-mono text-xs uppercase tracking-widest text-emerald-400">
          Zero-Dependency Linux Daemon
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Fedora systemd Setup Generator
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-zinc-400">
          Generate exact user-level unit files with <code className="font-mono text-zinc-200">Persistent=true</code> so dual-boot laptops catch up automatically after rebooting from Windows.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="surface-card space-y-4 p-5 lg:col-span-4">
          <div>
            <label className="text-xs text-zinc-400">Linux Username</label>
            <input
              value={user}
              onChange={(e) => setUser(e.target.value)}
              className="surface-input mt-1 font-mono"
              placeholder="kaushik"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400">Agent Directory</label>
            <input
              value={dir}
              onChange={(e) => setDir(e.target.value)}
              className="surface-input mt-1 font-mono text-xs"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400">systemd OnCalendar Cadence</label>
            <select
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
              className="surface-input mt-1 font-mono"
            >
              <option value="hourly">hourly (recommended for drip)</option>
              <option value="daily">daily (single batch catch-up)</option>
              <option value="*-*-* 10:00:00">*-*-* 10:00:00 (10 AM local)</option>
            </select>
          </div>
          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-line bg-obsidian/70 px-3 py-2.5 text-xs">
            <span className="text-zinc-300">Include HTTP Bridge command</span>
            <input
              type="checkbox"
              checked={enableBridge}
              onChange={(e) => setEnableBridge(e.target.checked)}
              className="h-4 w-4 accent-emerald-500"
            />
          </label>
        </div>

        <div className="surface-card flex flex-col overflow-hidden lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-obsidian/70 px-4 py-2.5">
            <div className="flex items-center gap-1">
              {(
                [
                  ["commands", "install.sh"],
                  ["service", "autoreach.service"],
                  ["timer", "autoreach.timer"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs transition ${
                    tab === key ? "bg-panelSoft text-emerald-300 border border-lineBright" : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={copyActive}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-1 text-xs text-zinc-200 hover:border-lineBright transition"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="flex-1 overflow-x-auto bg-obsidian p-5 font-mono text-xs leading-6 text-zinc-200">
            {activeContent}
          </pre>
          <div className="flex items-center gap-2 border-t border-line bg-panel/60 px-4 py-2 font-mono text-[11px] text-zinc-400">
            <Terminal className="h-3.5 w-3.5 text-emerald-400" />
            Pure Python 3 stdlib — zero pip installs required on Fedora.
          </div>
        </div>
      </div>
    </section>
  );
}
