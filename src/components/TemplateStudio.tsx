"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Save, ShieldAlert } from "lucide-react";
import { analyzeSpamRisk } from "@/lib/spamScore";
import type { Lead, TemplateConfig } from "@/lib/types";

interface TemplateStudioProps {
  template: TemplateConfig;
  leads: Lead[];
  onSaved: (next: TemplateConfig, message: string) => void;
}

const VARS = ["{name}", "{company}", "{role}", "{hook}", "{sender_name}", "{email}"];

function interpolateClient(tpl: string, lead?: Lead) {
  const map: Record<string, string> = {
    name: lead?.name || "Alex",
    company: lead?.company || "Acme AI",
    role: lead?.role || "AI Engineering Intern",
    hook: lead?.hook || "your local inference engine",
    sender_name: "Kaushik Ram Ravuru",
    email: lead?.email || "alex@example-ai-startup.com",
  };
  return tpl.replace(/\{([a-z_]+)\}/gi, (m, k: string) => map[k.toLowerCase()] ?? m);
}

export function TemplateStudio({ template, leads, onSaved }: TemplateStudioProps) {
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [settings, setSettings] = useState(template.settings);
  const [previewId, setPreviewId] = useState(leads[0]?.id || "");
  const [saving, setSaving] = useState(false);

  const sampleLead = useMemo(
    () => leads.find((l) => l.id === previewId) || leads[0],
    [leads, previewId]
  );
  const spam = useMemo(() => analyzeSpamRisk(subject, body), [subject, body]);
  const previewSubject = useMemo(() => interpolateClient(subject, sampleLead), [subject, sampleLead]);
  const previewBody = useMemo(() => interpolateClient(body, sampleLead), [body, sampleLead]);

  function insertVar(token: string) {
    setBody((prev) => `${prev}${prev.endsWith(" ") || prev.endsWith("\n") ? "" : " "}${token}`);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/template", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, body, settings }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save template");
      onSaved(data.template, "Template and pacing settings saved.");
    } finally {
      setSaving(false);
    }
  }

  const barColor = spam.score >= 88 ? "#5ab9fc" : spam.score >= 70 ? "#fcd34d" : "#f87171";

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
        gap: 20,
        alignItems: "start",
      }}
    >
      {/* Left Editor */}
      <div className="ar-panel" style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>Template editor</h2>
          <button
            type="button"
            className="btn btn--primary"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            <Save size={15} />
            {saving ? "Saving..." : "Save template"}
          </button>
        </div>

        <div>
          <label htmlFor="tpl-subject" className="ar-field-label">
            Subject line
          </label>
          <input
            id="tpl-subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="ar-input ar-mono"
            style={{ fontSize: 13 }}
          />
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 13, color: "var(--muted)", marginRight: 4 }}>Insert:</span>
          {VARS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => insertVar(v)}
              className="ar-badge ar-badge--accent"
              style={{ cursor: "pointer", minHeight: 32 }}
            >
              {v}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="tpl-body" className="ar-field-label">
            Plain-text body
          </label>
          <textarea
            id="tpl-body"
            rows={13}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="ar-input ar-mono"
            style={{ fontSize: 13, lineHeight: 1.6, resize: "vertical" }}
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
            gap: 12,
            borderTop: "1px solid var(--line)",
            paddingTop: 16,
          }}
        >
          <div>
            <label htmlFor="tpl-cap" className="ar-field-label" style={{ fontSize: 13 }}>
              Daily cap (1-10)
            </label>
            <input
              id="tpl-cap"
              type="number"
              min={1}
              max={10}
              value={settings.dailyLimit}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  dailyLimit: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                })
              }
              className="ar-input ar-mono"
            />
          </div>
          <div>
            <label htmlFor="tpl-batch" className="ar-field-label" style={{ fontSize: 13 }}>
              Batch size
            </label>
            <input
              id="tpl-batch"
              type="number"
              min={1}
              max={10}
              value={settings.batchSize}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  batchSize: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                })
              }
              className="ar-input ar-mono"
            />
          </div>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "8px 12px",
              borderRadius: "var(--r-sm)",
              border: "1px solid var(--line)",
              background: "var(--bg)",
              fontSize: 13,
              marginTop: 22,
              minHeight: 44,
              cursor: "pointer",
            }}
          >
            <span>Dry run</span>
            <input
              type="checkbox"
              checked={settings.dryRun}
              onChange={(e) => setSettings({ ...settings, dryRun: e.target.checked })}
              style={{ width: 16, height: 16, accentColor: "#5ab9fc" }}
            />
          </label>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "8px 12px",
              borderRadius: "var(--r-sm)",
              border: "1px solid var(--line)",
              background: "var(--bg)",
              fontSize: 13,
              marginTop: 22,
              minHeight: 44,
              cursor: "pointer",
            }}
          >
            <span>Attach PDF</span>
            <input
              type="checkbox"
              checked={settings.attachResume}
              onChange={(e) => setSettings({ ...settings, attachResume: e.target.checked })}
              style={{ width: 16, height: 16, accentColor: "#5ab9fc" }}
            />
          </label>
        </div>
      </div>

      {/* Right Spam Meter + Live Preview */}
      <div style={{ display: "grid", gap: 16 }}>
        <div className="ar-panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <p className="ar-mono" style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
                Deliverability score
              </p>
              <p className="ar-mono" style={{ margin: "6px 0 0", fontSize: 28, color: barColor }}>
                {spam.score}
                <span style={{ fontSize: 14, color: "var(--muted)" }}> / 100 · {spam.grade}</span>
              </p>
            </div>
            <div className="ar-mono" style={{ textAlign: "right", fontSize: 13, color: "var(--muted)" }}>
              <div>{spam.wordCount} words</div>
              <div>{spam.linkCount} URL(s)</div>
            </div>
          </div>

          <div
            style={{
              height: 6,
              borderRadius: 99,
              background: "var(--bg)",
              marginTop: 14,
              overflow: "hidden",
            }}
          >
            <div style={{ width: `${spam.score}%`, height: "100%", background: barColor }} />
          </div>

          <ul style={{ listStyle: "none", margin: "16px 0 0", padding: 0, display: "grid", gap: 10 }}>
            {spam.issues.map((issue) => {
              const Icon =
                issue.level === "pass"
                  ? CheckCircle2
                  : issue.level === "warn"
                    ? AlertTriangle
                    : ShieldAlert;
              const color =
                issue.level === "pass"
                  ? "#6ee7b7"
                  : issue.level === "warn"
                    ? "#fcd34d"
                    : "#fca5a5";
              return (
                <li key={issue.label} style={{ display: "flex", gap: 8, fontSize: 13, alignItems: "flex-start" }}>
                  <Icon size={15} style={{ color, flexShrink: 0, marginTop: 2 }} />
                  <span>
                    <b style={{ fontWeight: 500, color: "var(--ink)" }}>{issue.label}: </b>
                    <span style={{ color: "var(--muted)" }}>{issue.detail}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="ar-panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
            <span className="ar-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
              Live preview
            </span>
            {leads.length > 0 && (
              <select
                value={sampleLead?.id || ""}
                onChange={(e) => setPreviewId(e.target.value)}
                className="ar-input ar-mono"
                style={{ width: "auto", minHeight: 36, fontSize: 13 }}
                aria-label="Select lead for preview"
              >
                {leads.slice(0, 12).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.company})
                  </option>
                ))}
              </select>
            )}
          </div>
          <p
            style={{
              margin: 0,
              paddingBottom: 10,
              borderBottom: "1px solid var(--line)",
              fontWeight: 500,
              color: "var(--ink)",
              fontSize: 15,
            }}
          >
            {previewSubject}
          </p>
          <pre
            style={{
              margin: "12px 0 0",
              whiteSpace: "pre-wrap",
              fontFamily: "var(--font-text)",
              fontSize: 14,
              lineHeight: 1.6,
              color: "#c9d2e0",
            }}
          >
            {previewBody}
          </pre>
        </div>
      </div>
    </div>
  );
}
