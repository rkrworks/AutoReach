"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Database,
  FileText,
  Lock,
  LogOut,
  Send,
  Users,
} from "lucide-react";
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
      <div className="mx-auto flex min-h-[70vh] max-w-md items-center px-4">
        <form onSubmit={handleLogin} className="surface-card w-full space-y-4 p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white">Operator Login</h1>
            <p className="mt-1 text-xs text-zinc-400">
              Enter your <code className="font-mono text-zinc-200">DASHBOARD_PASSCODE</code> to access the Command Center.
            </p>
          </div>
          <input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Passcode"
            className="surface-input"
            required
          />
          {authError && <p className="text-xs text-rose-400">{authError}</p>}
          <button type="submit" className="btn-primary w-full">Unlock Command Center</button>
        </form>
      </div>
    );
  }

  const pct = stats ? Math.min(100, (stats.sentToday / Math.max(1, stats.dailyLimit)) * 100) : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      {/* Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Outreach Command Center</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-2.5 py-0.5 text-zinc-300">
              <Database className="h-3 w-3 text-emerald-400" />
              store: {stats?.storageMode || "loading"}
            </span>
            {auth.demoMode && (
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-amber-300">
                Demo Mode (set DASHBOARD_PASSCODE to lock)
              </span>
            )}
            {stats?.dryRun && (
              <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-sky-300">
                DRY_RUN=true
              </span>
            )}
          </div>
        </div>
        {!auth.demoMode && (
          <button type="button" onClick={() => void handleLogout()} className="btn-secondary text-xs">
            <LogOut className="h-3.5 w-3.5" />
            Lock
          </button>
        )}
      </div>

      {/* Quota Bar */}
      {stats && (
        <div className="surface-card grid gap-4 p-4 sm:grid-cols-12 sm:items-center">
          <div className="sm:col-span-6">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">Daily Safety Quota</span>
              <span className="font-mono text-zinc-100">
                {stats.sentToday} / {stats.dailyLimit} sent today
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-obsidian">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center sm:col-span-6">
            {[
              ["Pending", stats.pending, "text-zinc-100"],
              ["Sent", stats.sent, "text-emerald-400"],
              ["Retry", stats.retry, "text-amber-300"],
              ["Failed", stats.failed, "text-rose-400"],
            ].map(([label, val, cls]) => (
              <div key={String(label)} className="rounded-lg border border-line bg-obsidian/70 py-2">
                <p className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</p>
                <p className={`font-mono text-base font-semibold ${cls}`}>{val}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="inline-flex rounded-lg border border-line bg-panel p-1">
          {(
            [
              ["leads", "Leads Manager", Users],
              ["template", "Template Studio", FileText],
              ["dispatch", "Dispatch Console", Send],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                tab === key ? "bg-emerald-500 text-obsidian" : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
        {toast && <span className="font-mono text-xs text-emerald-300">{toast}</span>}
      </div>

      {loading && !stats ? (
        <div className="surface-card p-10 text-center font-mono text-xs text-zinc-500">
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
              sampleLead={leads[0]}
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
  );
}
