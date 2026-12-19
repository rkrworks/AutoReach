"use client";

import { useState } from "react";
import { Eye, Play, ShieldCheck } from "lucide-react";
import type { DispatchPreview, QuotaStats, SendLog } from "@/lib/types";

interface DispatchConsoleProps {
  stats: QuotaStats;
  logs: SendLog[];
  onDispatched: (payload: { message: string; logs?: SendLog[]; stats?: QuotaStats }) => void;
}

export function DispatchConsole({ stats, logs, onDispatched }: DispatchConsoleProps) {
  const [limit, setLimit] = useState(Math.min(3, Math.max(1, stats.remainingToday || 1)));
  const [previews, setPreviews] = useState<DispatchPreview[]>([]);
  const [busy, setBusy] = useState<"dry" | "live" | null>(null);
  const [output, setOutput] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runDispatch(dryRun: boolean) {
    setBusy(dryRun ? "dry" : "live");
    setError(null);
    setOutput(null);
    try {
      const res = await fetch("/api/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun, limit }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Dispatch failed");
      if (dryRun) setPreviews(data.previews || []);
      const msg = data.message || (dryRun ? "Dry run complete." : "Live dispatch finished.");
      setOutput(msg);
      onDispatched({ message: msg, logs: data.logs, stats: data.stats });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div
        className="ar-panel"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <img className="ic ic-28 ic-land" src="/assets/icons/gmail.svg" alt="Gmail" width="28" height="22" />
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>Manual dispatch</h2>
            <p className="ar-mono" style={{ margin: "2px 0 0", fontSize: 13, color: "var(--muted)" }}>
              Remaining {stats.remainingToday}/{stats.dailyLimit} today · {stats.pending} pending in queue
            </p>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              minHeight: 44,
              padding: "0 12px",
              borderRadius: "var(--r-sm)",
              border: "1px solid var(--line)",
              background: "var(--bg)",
              fontSize: 13,
              color: "var(--muted)",
            }}
          >
            Batch
            <input
              type="number"
              min={1}
              max={10}
              value={limit}
              onChange={(e) => setLimit(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
              style={{
                width: 44,
                background: "transparent",
                border: 0,
                color: "var(--ink)",
                fontFamily: "var(--font-mono)",
                fontSize: 14,
                textAlign: "center",
              }}
            />
          </label>

          <button
            type="button"
            className="btn btn--secondary"
            disabled={busy !== null}
            onClick={() => void runDispatch(true)}
          >
            <Eye size={15} />
            {busy === "dry" ? "Rendering..." : "Preview dry run"}
          </button>

          <button
            type="button"
            className="btn btn--primary"
            disabled={busy !== null || stats.remainingToday === 0}
            onClick={() => void runDispatch(false)}
          >
            <Play size={15} />
            {busy === "live" ? "Sending..." : "Send live batch"}
          </button>
        </div>
      </div>

      {output && (
        <div
          className="ar-badge ar-badge--ok"
          style={{ borderRadius: 8, padding: "12px 16px", gap: 8 }}
        >
          <ShieldCheck size={16} />
          {output}
        </div>
      )}

      {error && (
        <div
          className="ar-badge ar-badge--risk"
          style={{ borderRadius: 8, padding: "12px 16px" }}
        >
          {error}
        </div>
      )}

      {previews.length > 0 && (
        <div style={{ display: "grid", gap: 12 }}>
          <h3 className="ar-mono" style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
            Dry-run payloads ({previews.length})
          </h3>
          {previews.map((p) => (
            <div key={p.leadId} className="ar-panel">
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  gap: 8,
                  paddingBottom: 10,
                  borderBottom: "1px solid var(--line)",
                  fontSize: 13,
                  fontFamily: "var(--font-mono)",
                }}
              >
                <span style={{ color: "var(--accent)" }}>To: {p.to}</span>
                <span style={{ color: "var(--muted)" }}>{p.company}</span>
              </div>
              <p style={{ margin: "10px 0 0", fontWeight: 500, color: "var(--ink)" }}>{p.subject}</p>
              <pre
                style={{
                  margin: "8px 0 0",
                  whiteSpace: "pre-wrap",
                  fontFamily: "var(--font-text)",
                  fontSize: 14,
                  lineHeight: 1.6,
                  color: "#c9d2e0",
                }}
              >
                {p.body}
              </pre>
            </div>
          ))}
        </div>
      )}

      <div className="ar-panel" style={{ padding: 0, overflowX: "auto" }}>
        <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--line)" }}>
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>
            Recent dispatch logs ({logs.length})
          </h3>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 13, fontFamily: "var(--font-mono)" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid var(--line)", background: "var(--bg)", color: "var(--muted)" }}>
              <th style={{ padding: "10px 16px", fontWeight: 500 }}>Timestamp</th>
              <th style={{ padding: "10px 16px", fontWeight: 500 }}>Recipient</th>
              <th style={{ padding: "10px 16px", fontWeight: 500 }}>Status</th>
              <th style={{ padding: "10px 16px", fontWeight: 500 }}>Detail</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ padding: "24px 16px", textAlign: "center", color: "var(--muted)" }}>
                  No dispatch logs recorded yet.
                </td>
              </tr>
            ) : (
              logs.slice(0, 30).map((log) => (
                <tr key={log.id} style={{ borderBottom: "1px solid var(--line)" }}>
                  <td style={{ padding: "10px 16px", color: "var(--muted)", whiteSpace: "nowrap" }}>
                    {log.sentAt.replace("T", " ").slice(0, 19)}
                  </td>
                  <td style={{ padding: "10px 16px", color: "var(--ink)" }}>{log.email}</td>
                  <td style={{ padding: "10px 16px" }}>
                    <span
                      className={
                        log.status === "sent"
                          ? "ar-badge ar-badge--ok"
                          : log.status === "retry"
                            ? "ar-badge ar-badge--warn"
                            : "ar-badge ar-badge--risk"
                      }
                    >
                      {log.status}
                    </span>
                  </td>
                  <td style={{ padding: "10px 16px", color: "var(--muted)" }}>{log.error || "OK"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
