"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, LogOut } from "lucide-react";
import type { Lead, QuotaStats, SendLog, TemplateConfig } from "@/lib/types";
import { LeadsManager } from "./LeadsManager";
import { TemplateStudio } from "./TemplateStudio";
import { DispatchConsole } from "./DispatchConsole";

type WorkspaceTab = "leads" | "template" | "dispatch";

interface DashboardShellProps {
  initialAuth: { authenticated: boolean; demoMode: boolean };
}

export function DashboardShell({ initialAuth }: DashboardShellProps) {
  const [auth, setAuth] = useState(initialAuth);
  const [passcode, setPasscode] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [tab, setTab] = useState<WorkspaceTab>("leads");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [logs, setLogs] = useState<SendLog[]>([]);
  const [template, setTemplate] = useState<TemplateConfig | null>(null);
  const [stats, setStats] = useState<QuotaStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3500);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [leadsRes, tplRes] = await Promise.all([fetch("/api/leads"), fetch("/api/template")]);
      if (leadsRes.status === 401 || tplRes.status === 401) {
        setAuth({ authenticated: false, demoMode: false });
        return;
      }
      const leadsData = await leadsRes.json();
      const tplData = await tplRes.json();
      setLeads(leadsData.leads || []);
      setLogs(leadsData.logs || []);
      setStats(leadsData.stats || null);
      setTemplate(tplData.template || null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (auth.authenticated) void loadAll();
  }, [auth.authenticated, loadAll]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error || "Invalid passcode");
      return;
    }
    setPasscode("");
    setAuth({ authenticated: true, demoMode: Boolean(data.demoMode) });
  }

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    setAuth({ authenticated: false, demoMode: false });
  }

  if (!auth.authenticated) {
    return (
      <main id="top" className="ar-dash-shell" style={{ display: "grid", placeItems: "center" }}>
        <div className="wrap" style={{ maxWidth: 440 }}>
          <form onSubmit={handleLogin} className="ar-panel" style={{ display: "grid", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Lock size={20} style={{ color: "var(--accent)" }} />
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 500 }}>Operator login</h1>
            </div>
            <p style={{ margin: 0, fontSize: 14, color: "var(--muted)" }}>
              Enter your DASHBOARD_PASSCODE to open the AutoReach Command Center.
            </p>
            <div>
              <label htmlFor="dash-pass" className="ar-field-label">
                Passcode
              </label>
              <input
                id="dash-pass"
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className="ar-input"
                required
              />
            </div>
            {authError && (
              <p className="ar-badge ar-badge--risk" style={{ borderRadius: 8 }}>
                {authError}
              </p>
            )}
            <button type="submit" className="btn btn--primary" style={{ width: "100%" }}>
              Unlock Command Center
            </button>
          </form>
        </div>
      </main>
    );
  }

  const pct = stats ? Math.min(100, (stats.sentToday / Math.max(1, stats.dailyLimit)) * 100) : 0;

  return (
    <main id="top" className="ar-dash-shell">
      <div className="wrap" style={{ display: "grid", gap: 24 }}>
        {/* Header */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 16,
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: 32, fontWeight: 500, letterSpacing: "-0.028em" }}>
              Command Center
            </h1>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
              <span className="ar-badge">
                <img
                  className={`ic ic-16 ${stats?.storageMode === "demo" || !stats?.storageMode ? "ar-ic-light" : ""}`}
                  src={
                    stats?.storageMode === "upstash-redis"
                      ? "/assets/icons/upstash.svg"
                      : stats?.storageMode === "fedora-bridge"
                        ? "/assets/icons/fedora.svg"
                        : "/assets/icons/ui-database.svg"
                  }
                  alt=""
                  width="16"
                  height="16"
                />
                store: {stats?.storageMode || "loading"}
              </span>
              {auth.demoMode && (
                <span className="ar-badge ar-badge--warn">
                  Demo mode (set DASHBOARD_PASSCODE to lock)
                </span>
              )}
              {stats?.dryRun && <span className="ar-badge ar-badge--accent">DRY_RUN=true</span>}
            </div>
          </div>

          {!auth.demoMode && (
            <button type="button" className="btn btn--secondary" onClick={() => void handleLogout()}>
              <LogOut size={15} />
              Lock console
            </button>
          )}
        </div>

        {/* Daily Quota Strip */}
        {stats && (
          <div
            className="ar-panel"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 24,
              alignItems: "center",
            }}
          >
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                <span style={{ color: "var(--muted)" }}>Daily safety quota</span>
                <span className="ar-mono" style={{ color: "var(--ink)" }}>
                  {stats.sentToday} / {stats.dailyLimit} sent today
                </span>
              </div>
              <div
                style={{
                  height: 6,
                  borderRadius: 99,
                  background: "var(--bg)",
                  marginTop: 10,
                  overflow: "hidden",
                }}
              >
                <div style={{ width: `${pct}%`, height: "100%", background: "var(--accent)" }} />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, textAlign: "center" }}>
              {[
                ["Pending", stats.pending, "var(--ink)"],
                ["Sent", stats.sent, "#6ee7b7"],
                ["Retry", stats.retry, "#fcd34d"],
                ["Failed", stats.failed, "#fca5a5"],
              ].map(([label, val, color]) => (
                <div
                  key={String(label)}
                  style={{
                    borderRadius: 8,
                    border: "1px solid var(--line)",
                    background: "var(--bg)",
                    padding: "10px 8px",
                  }}
                >
                  <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>{label}</p>
                  <p
                    className="ar-mono"
                    style={{ margin: "2px 0 0", fontSize: 18, fontWeight: 500, color: String(color) }}
                  >
                    {val}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Workspace Switcher */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            borderBottom: "1px solid var(--line)",
            paddingBottom: 16,
          }}
        >
          <div className="ar-seg" role="tablist" aria-label="Dashboard workspaces">
            {(
              [
                ["leads", "Leads manager"],
                ["template", "Template studio"],
                ["dispatch", "Dispatch console"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={tab === key ? "is-active" : ""}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {toast && (
            <span className="ar-mono" style={{ fontSize: 13, color: "var(--accent)" }}>
              {toast}
            </span>
          )}
        </div>

        {loading && !stats ? (
          <div className="ar-panel ar-mono" style={{ textAlign: "center", padding: 48, color: "var(--muted)" }}>
            Loading AutoReach state...
          </div>
        ) : (
          <>
            {tab === "leads" && (
              <LeadsManager
                leads={leads}
                onRefresh={loadAll}
                onChanged={(nextLeads, msg) => {
                  setLeads(nextLeads);
                  void loadAll();
                  if (msg) notify(msg);
                }}
              />
            )}
            {tab === "template" && template && (
              <TemplateStudio
                template={template}
                leads={leads}
                onSaved={(next, msg) => {
                  setTemplate(next);
                  void loadAll();
                  notify(msg);
                }}
              />
            )}
            {tab === "dispatch" && stats && (
              <DispatchConsole
                stats={stats}
                logs={logs}
                onDispatched={({ message, logs: nextLogs, stats: nextStats }) => {
                  if (nextLogs) setLogs(nextLogs);
                  if (nextStats) setStats(nextStats);
                  notify(message);
                  void loadAll();
                }}
              />
            )}
          </>
        )}
      </div>
    </main>
  );
}
