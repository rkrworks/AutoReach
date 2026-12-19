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
      if (dryRun) {
        setPreviews(data.previews || []);
      }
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
    <div className="space-y-5">
      <div className="surface-card flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center">
        <div>
          <h3 className="text-sm font-semibold text-white">Manual Dispatch Controls</h3>
          <p className="mt-1 text-xs text-zinc-400">
            Remaining daily quota:{" "}
            <span className="font-mono text-emerald-300">
              {stats.remainingToday}/{stats.dailyLimit}
            </span>
            {" · "}Pending in queue:{" "}
            <span className="font-mono text-zinc-200">{stats.pending}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-lg border border-line bg-obsidian px-3 py-1.5 text-xs">
            <span className="text-zinc-400">Batch</span>
            <input
              type="number"
              min={1}
              max={10}
              value={limit}
              onChange={(e) => setLimit(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
              className="w-12 bg-transparent text-center font-mono text-zinc-100 focus:outline-none"
            />
          </div>
          <button type="button" onClick={() => void runDispatch(true)} disabled={busy !== null} className="btn-secondary text-xs">
            <Eye className="h-3.5 w-3.5" />
            {busy === "dry" ? "Rendering..." : "Dry-Run Preview"}
          </button>
          <button
            type="button"
            onClick={() => void runDispatch(false)}
            disabled={busy !== null || stats.remainingToday === 0}
            className="btn-primary text-xs"
          >
            <Play className="h-3.5 w-3.5" />
            {busy === "live" ? "Sending..." : "Send Live Batch"}
          </button>
        </div>
      </div>

      {output && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          {output}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {previews.length > 0 && (
        <div className="space-y-3">
          <h4 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
            Dry-Run Output ({previews.length})
          </h4>
          {previews.map((p) => (
            <div key={p.leadId} className="surface-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2 text-xs">
                <span className="font-mono text-emerald-300">To: {p.to}</span>
                <span className="text-zinc-500">{p.company}</span>
              </div>
              <p className="mt-2 text-sm font-medium text-white">{p.subject}</p>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-zinc-400">
                {p.body}
              </pre>
            </div>
          ))}
        </div>
      )}

      <div className="surface-card overflow-x-auto">
        <div className="border-b border-line px-4 py-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Recent Dispatch Logs ({logs.length})
          </h4>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-line bg-obsidian/60 font-mono text-[11px] text-zinc-500">
            <tr>
              <th className="px-4 py-2.5">Timestamp</th>
              <th className="px-4 py-2.5">Recipient</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Detail</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60 font-mono">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-zinc-500">
                  No send logs recorded yet.
                </td>
              </tr>
            ) : (
              logs.slice(0, 30).map((log) => (
                <tr key={log.id}>
                  <td className="whitespace-nowrap px-4 py-2.5 text-zinc-400">
                    {log.sentAt.replace("T", " ").slice(0, 19)}
                  </td>
                  <td className="px-4 py-2.5 text-zinc-200">{log.email}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={
                        log.status === "sent"
                          ? "text-emerald-400"
                          : log.status === "retry"
                            ? "text-amber-300"
                            : "text-rose-400"
                      }
                    >
                      {log.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-zinc-500">{log.error || "OK"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
