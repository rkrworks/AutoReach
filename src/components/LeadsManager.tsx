"use client";

import { useMemo, useRef, useState } from "react";
import {
  Download,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import type { Lead, LeadStatus } from "@/lib/types";

interface LeadsManagerProps {
  leads: Lead[];
  onChanged: (nextLeads: Lead[], message?: string) => void;
  onRefresh: () => Promise<void>;
}

const STATUS_STYLE: Record<LeadStatus, string> = {
  pending: "border-zinc-700 bg-zinc-800/70 text-zinc-300",
  sent: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  retry: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  failed: "border-rose-500/40 bg-rose-500/10 text-rose-300",
};

function escapeCsv(val: string) {
  if (/[",\n]/.test(val)) return `"${val.replace(/"/g, '""')}"`;
  return val;
}

export function LeadsManager({ leads, onChanged, onRefresh }: LeadsManagerProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", company: "", role: "", hook: "" });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((l) => {
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (!q) return true;
      return `${l.name} ${l.email} ${l.company} ${l.role} ${l.hook}`.toLowerCase().includes(q);
    });
  }, [leads, query, statusFilter]);

  async function importCsvText(csv: string) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "CSV import failed");
      onChanged(data.leads, `Imported ${data.added} new, ${data.duplicates} duplicate(s), ${data.invalid} invalid.`);
    } catch (err) {
      setNotice((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    await importCsvText(await file.text());
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lead: form }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not add lead");
      setForm({ name: "", email: "", company: "", role: "", hook: "" });
      setShowAdd(false);
      onChanged(data.leads, data.added ? "Lead added to queue." : "Duplicate or invalid email skipped.");
    } catch (err) {
      setNotice((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/leads?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) onChanged(data.leads, "Lead removed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResetFailed() {
    setBusy(true);
    try {
      const res = await fetch("/api/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset-failed" }),
      });
      const data = await res.json();
      if (res.ok) onChanged(data.leads, `Re-queued ${data.resetCount} lead(s).`);
    } finally {
      setBusy(false);
    }
  }

  function exportFedoraCsv() {
    const header = "name,email,company,role,hook";
    const rows = leads.map((l) =>
      [l.name, l.email, l.company, l.role, l.hook].map(escapeCsv).join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n") + "\n"], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "contacts.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handleFile(e.dataTransfer.files[0]);
        }}
        className={`surface-card flex flex-col items-start justify-between gap-4 border-dashed p-4 transition sm:flex-row sm:items-center ${
          dragOver ? "border-emerald-400 bg-emerald-500/10" : "border-lineBright"
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-obsidian text-emerald-400">
            <Upload className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-100">Drop CSV to bulk import & deduplicate</p>
            <p className="text-xs text-zinc-500">Columns: name, email, company, role, hook</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="btn-secondary text-xs">
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </button>
          <button type="button" onClick={exportFedoraCsv} className="btn-secondary text-xs">
            <Download className="h-3.5 w-3.5" />
            Export Fedora CSV
          </button>
          <button type="button" onClick={() => setShowAdd((v) => !v)} className="btn-primary text-xs">
            <Plus className="h-3.5 w-3.5" />
            Add Lead
          </button>
        </div>
      </div>

      {notice && <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">{notice}</p>}

      {showAdd && (
        <form onSubmit={handleAdd} className="surface-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <input className="surface-input" placeholder="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className="surface-input" placeholder="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input className="surface-input" placeholder="Company" required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
          <input className="surface-input" placeholder="Role" required value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />
          <input className="surface-input" placeholder="Personal hook" required value={form.hook} onChange={(e) => setForm({ ...form, hook: e.target.value })} />
          <button type="submit" disabled={busy} className="btn-primary">Save</button>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search leads by name, company, email..."
            className="surface-input pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="surface-input w-auto font-mono text-xs">
            <option value="all">all ({leads.length})</option>
            <option value="pending">pending</option>
            <option value="sent">sent</option>
            <option value="retry">retry</option>
            <option value="failed">failed</option>
          </select>
          <button type="button" onClick={handleResetFailed} disabled={busy} className="btn-secondary text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Failed
          </button>
          <button type="button" onClick={() => void onRefresh()} disabled={busy} className="btn-secondary text-xs">
            Refresh
          </button>
        </div>
      </div>

      <div className="surface-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-obsidian/60 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
            <tr>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Company / Role</th>
              <th className="hidden px-4 py-3 md:table-cell">Hook</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-xs text-zinc-500">
                  No matching leads. Import a CSV or add a lead above.
                </td>
              </tr>
            ) : (
              filtered.map((lead) => (
                <tr key={lead.id} className="hover:bg-panelSoft/50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-zinc-100">{lead.name}</p>
                    <p className="font-mono text-xs text-zinc-400">{lead.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-zinc-200">{lead.company}</p>
                    <p className="text-xs text-zinc-500">{lead.role}</p>
                  </td>
                  <td className="hidden max-w-xs truncate px-4 py-3 text-xs text-zinc-400 md:table-cell">
                    {lead.hook}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[11px] ${STATUS_STYLE[lead.status]}`}>
                      {lead.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void handleDelete(lead.id)}
                      className="rounded p-1.5 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400 transition"
                      aria-label={`Delete ${lead.email}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
