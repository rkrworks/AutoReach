"use client";

import { useMemo, useRef, useState } from "react";
import { Download, Plus, RotateCcw, Search, Trash2, Upload } from "lucide-react";
import type { Lead, LeadStatus } from "@/lib/types";

interface LeadsManagerProps {
  leads: Lead[];
  onChanged: (nextLeads: Lead[], message?: string) => void;
  onRefresh: () => Promise<void>;
}

const BADGE_CLASS: Record<LeadStatus, string> = {
  pending: "ar-badge ar-badge--accent",
  sent: "ar-badge ar-badge--ok",
  retry: "ar-badge ar-badge--warn",
  failed: "ar-badge ar-badge--risk",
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
      onChanged(
        data.leads,
        `Imported ${data.added} new, ${data.duplicates} duplicate(s), ${data.invalid} invalid.`
      );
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
    <div style={{ display: "grid", gap: 16 }}>
      {/* CSV Dropzone & Primary Actions */}
      <div
        className="ar-panel"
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
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          borderStyle: "dashed",
          borderColor: dragOver ? "var(--accent)" : "var(--line)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <img
            className="ic ic-24"
            src="/assets/icons/ui-file-spreadsheet.svg"
            alt=""
            width="24"
            height="24"
            style={{ filter: "invert(0.85)" }}
          />
          <div>
            <p style={{ margin: 0, fontSize: 15, fontWeight: 500, color: "var(--ink)" }}>
              Drop a contacts.csv file to bulk import
            </p>
            <p className="ar-mono" style={{ margin: "2px 0 0", fontSize: 13, color: "var(--muted)" }}>
              Columns: name, email, company, role, hook
            </p>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            style={{ display: "none" }}
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            className="btn btn--secondary"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={15} />
            Import CSV
          </button>
          <button type="button" className="btn btn--secondary" onClick={exportFedoraCsv}>
            <Download size={15} />
            Export CSV
          </button>
          <button type="button" className="btn btn--primary" onClick={() => setShowAdd((v) => !v)}>
            <Plus size={15} />
            Add lead
          </button>
        </div>
      </div>

      {notice && (
        <p className="ar-badge ar-badge--warn" style={{ borderRadius: 8, padding: "10px 14px" }}>
          {notice}
        </p>
      )}

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="ar-panel"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 12,
            alignItems: "end",
          }}
        >
          <div>
            <label htmlFor="lead-name" className="ar-field-label">Name</label>
            <input id="lead-name" className="ar-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label htmlFor="lead-email" className="ar-field-label">Email</label>
            <input id="lead-email" type="email" className="ar-input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label htmlFor="lead-company" className="ar-field-label">Company</label>
            <input id="lead-company" className="ar-input" required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
          </div>
          <div>
            <label htmlFor="lead-role" className="ar-field-label">Role</label>
            <input id="lead-role" className="ar-input" required value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />
          </div>
          <div>
            <label htmlFor="lead-hook" className="ar-field-label">Personal hook</label>
            <input id="lead-hook" className="ar-input" required value={form.hook} onChange={(e) => setForm({ ...form, hook: e.target.value })} />
          </div>
          <button type="submit" disabled={busy} className="btn btn--primary" style={{ minHeight: 44 }}>
            Save lead
          </button>
        </form>
      )}

      {/* Search & Filter Toolbar */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
        <div style={{ position: "relative", flex: "1 1 240px" }}>
          <Search
            size={16}
            style={{
              position: "absolute",
              left: 12,
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--muted)",
              pointerEvents: "none",
            }}
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, company, or email"
            className="ar-input"
            style={{ paddingLeft: 38 }}
            aria-label="Search leads"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="ar-input ar-mono"
          style={{ width: "auto", minWidth: 140 }}
          aria-label="Filter by status"
        >
          <option value="all">all ({leads.length})</option>
          <option value="pending">pending</option>
          <option value="sent">sent</option>
          <option value="retry">retry</option>
          <option value="failed">failed</option>
        </select>
        <button type="button" onClick={handleResetFailed} disabled={busy} className="btn btn--secondary">
          <RotateCcw size={15} />
          Reset failed
        </button>
        <button type="button" onClick={() => void onRefresh()} disabled={busy} className="btn btn--secondary">
          Refresh list
        </button>
      </div>

      {/* Leads Table */}
      <div className="ar-panel" style={{ padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 14 }}>
          <thead>
            <tr
              style={{
                borderBottom: "1px solid var(--line)",
                background: "var(--bg)",
                fontFamily: "var(--font-mono)",
                fontSize: 13,
                color: "var(--muted)",
              }}
            >
              <th style={{ padding: "12px 16px", fontWeight: 500 }}>Contact</th>
              <th style={{ padding: "12px 16px", fontWeight: 500 }}>Company</th>
              <th style={{ padding: "12px 16px", fontWeight: 500 }}>Hook</th>
              <th style={{ padding: "12px 16px", fontWeight: 500 }}>Status</th>
              <th style={{ padding: "12px 16px", fontWeight: 500, textAlign: "right" }}>Remove</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: "32px 16px", textAlign: "center", color: "var(--muted)" }}>
                  No matching leads. Import a CSV or add a lead above.
                </td>
              </tr>
            ) : (
              filtered.map((lead) => (
                <tr key={lead.id} style={{ borderBottom: "1px solid var(--line)" }}>
                  <td style={{ padding: "12px 16px" }}>
                    <div style={{ fontWeight: 500, color: "var(--ink)" }}>{lead.name}</div>
                    <div className="ar-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
                      {lead.email}
                    </div>
                  </td>
                  <td style={{ padding: "12px 16px" }}>
                    <div style={{ color: "var(--ink)" }}>{lead.company}</div>
                    <div style={{ fontSize: 13, color: "var(--muted)" }}>{lead.role}</div>
                  </td>
                  <td style={{ padding: "12px 16px", maxWidth: 320, color: "var(--muted)" }}>
                    {lead.hook}
                  </td>
                  <td style={{ padding: "12px 16px" }}>
                    <span className={BADGE_CLASS[lead.status]}>{lead.status}</span>
                  </td>
                  <td style={{ padding: "12px 16px", textAlign: "right" }}>
                    <button
                      type="button"
                      onClick={() => void handleDelete(lead.id)}
                      aria-label={`Delete ${lead.email}`}
                      style={{
                        minWidth: 44,
                        minHeight: 44,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: 8,
                        border: "1px solid transparent",
                        background: "transparent",
                        color: "var(--muted)",
                        cursor: "pointer",
                      }}
                    >
                      <Trash2 size={16} />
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
