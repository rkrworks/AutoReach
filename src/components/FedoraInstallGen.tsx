"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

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
Description=Run AutoReach (${schedule}) - 10/day quota via SQLite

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
    enableBridge
      ? `python3 run.py serve --port 8765`
      : `# Optional bridge: python3 run.py serve --port 8765`,
    `sudo loginctl enable-linger "${user || "your-user"}"`,
  ].join("\n");

  const activeContent = tab === "service" ? serviceUnit : tab === "timer" ? timerUnit : commands;

  async function copyActive() {
    await navigator.clipboard.writeText(activeContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section className="section" id="setup" aria-labelledby="setup-h" style={{ ["--h" as string]: 1 }}>
      <div className="wrap">
        <div style={{ marginBottom: 32 }}>
          <h2 id="setup-h">
            Run it on Fedora Linux. <span className="muted">Zero pip packages required.</span>
          </h2>
          <p style={{ margin: "12px 0 0", color: "var(--muted)", maxWidth: "58ch" }}>
            Generate user-level systemd unit files with Persistent=true so dual-boot laptops catch up after rebooting from Windows.
          </p>
        </div>

        <div className="ar-tool-grid">
          <div className="ar-panel" style={{ display: "grid", gap: 16, alignContent: "start" }}>
            <div>
              <label htmlFor="fed-user" className="ar-field-label">
                Linux username
              </label>
              <input
                id="fed-user"
                value={user}
                onChange={(e) => setUser(e.target.value)}
                className="ar-input ar-mono"
                placeholder="kaushik"
              />
            </div>

            <div>
              <label htmlFor="fed-dir" className="ar-field-label">
                Agent directory
              </label>
              <input
                id="fed-dir"
                value={dir}
                onChange={(e) => setDir(e.target.value)}
                className="ar-input ar-mono"
                style={{ fontSize: 13 }}
              />
            </div>

            <div>
              <label htmlFor="fed-cal" className="ar-field-label">
                OnCalendar schedule
              </label>
              <select
                id="fed-cal"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                className="ar-input ar-mono"
              >
                <option value="hourly">hourly (recommended for drip)</option>
                <option value="daily">daily (single batch catch-up)</option>
                <option value="*-*-* 10:00:00">*-*-* 10:00:00 (10 AM local)</option>
              </select>
            </div>

            <label
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                minHeight: 44,
                padding: "8px 12px",
                borderRadius: "var(--r-sm)",
                border: "1px solid var(--line)",
                background: "var(--bg)",
                fontSize: 14,
                color: "var(--ink)",
                cursor: "pointer",
              }}
            >
              <span>Include HTTP bridge command</span>
              <input
                type="checkbox"
                checked={enableBridge}
                onChange={(e) => setEnableBridge(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: "#5ab9fc" }}
              />
            </label>

            <div className="ar-stack-strip" style={{ marginTop: 8 }}>
              <span className="ar-stack-chip">
                <img className="ic ic-20" src="/assets/icons/fedora.svg" alt="Fedora" width="20" height="20" />
                Fedora
              </span>
              <span className="ar-stack-chip">
                <img className="ic ic-20" src="/assets/icons/python.svg" alt="Python" width="20" height="20" />
                Python 3
              </span>
              <span className="ar-stack-chip">
                <img className="ic ic-20" src="/assets/icons/linux-tux.svg" alt="Linux" width="17" height="20" />
                systemd
              </span>
            </div>
          </div>

          <div
            className="ar-panel"
            style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 16 }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div className="ar-seg" role="tablist" aria-label="Generated files">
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
                    role="tab"
                    aria-selected={tab === key}
                    className={tab === key ? "is-active" : ""}
                    onClick={() => setTab(key)}
                    style={{ fontFamily: "var(--font-mono)", fontSize: 13 }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void copyActive()}
                className="btn btn--secondary"
                style={{ minHeight: 40, height: 40, padding: "0 14px", fontSize: 14 }}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? "Copied" : "Copy file"}
              </button>
            </div>

            <pre className="ar-code" style={{ flex: 1 }}>
              {activeContent}
            </pre>

            <p style={{ margin: 0, fontSize: 14, color: "var(--muted)" }}>
              Runs strictly from Python 3 standard library. Optional local bridge binds to 127.0.0.1:8765.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
