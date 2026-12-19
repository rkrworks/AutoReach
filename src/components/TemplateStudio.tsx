"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Save, ShieldAlert } from "lucide-react";
import { analyzeSpamRisk } from "@/lib/spamScore";
import type { Lead, TemplateConfig } from "@/lib/types";

interface TemplateStudioProps {
  template: TemplateConfig;
  sampleLead: Lead | undefined;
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

export function TemplateStudio({ template, sampleLead, onSaved }: TemplateStudioProps) {
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [settings, setSettings] = useState(template.settings);
  const [saving, setSaving] = useState(false);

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
      onSaved(data.template, "Template & pacing settings saved.");
    } finally {
      setSaving(false);
    }
  }

  const scoreColor =
    spam.score >= 88
      ? "text-emerald-400"
      : spam.score >= 70
        ? "text-amber-300"
        : "text-rose-400";

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Editor */}
      <div className="surface-card space-y-4 p-5 lg:col-span-7">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">Template Editor</h3>
          <button type="button" onClick={() => void handleSave()} disabled={saving} className="btn-primary text-xs">
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Template"}
          </button>
        </div>

        <div>
          <label className="text-xs text-zinc-400">Subject Line</label>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="surface-input mt-1 font-mono text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] text-zinc-500">Insert:</span>
          {VARS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => insertVar(v)}
              className="rounded border border-line bg-obsidian px-2 py-0.5 font-mono text-[11px] text-emerald-300 hover:border-emerald-500/50 transition"
            >
              {v}
            </button>
          ))}
        </div>

        <div>
          <label className="text-xs text-zinc-400">Plain-Text Body</label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={13}
            className="surface-input mt-1 font-mono text-xs leading-relaxed"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-4">
          <div>
            <label className="text-[11px] text-zinc-400">Daily Cap (max 10)</label>
            <input
              type="number"
              min={1}
              max={10}
              value={settings.dailyLimit}
              onChange={(e) => setSettings({ ...settings, dailyLimit: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })}
              className="surface-input mt-1 font-mono text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] text-zinc-400">Batch Size</label>
            <input
              type="number"
              min={1}
              max={10}
              value={settings.batchSize}
              onChange={(e) => setSettings({ ...settings, batchSize: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })}
              className="surface-input mt-1 font-mono text-xs"
            />
          </div>
          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-line bg-obsidian/70 px-3 py-2 text-xs sm:mt-5">
            <span className="text-zinc-300">Dry Run</span>
            <input
              type="checkbox"
              checked={settings.dryRun}
              onChange={(e) => setSettings({ ...settings, dryRun: e.target.checked })}
              className="h-4 w-4 accent-emerald-500"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-line bg-obsidian/70 px-3 py-2 text-xs sm:mt-5">
            <span className="text-zinc-300">Attach PDF</span>
            <input
              type="checkbox"
              checked={settings.attachResume}
              onChange={(e) => setSettings({ ...settings, attachResume: e.target.checked })}
              className="h-4 w-4 accent-emerald-500"
            />
          </label>
        </div>
      </div>

      {/* Preview & Spam Meter */}
      <div className="space-y-4 lg:col-span-5">
        <div className="surface-card p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                Deliverability Score
              </p>
              <p className={`mt-1 font-mono text-2xl font-semibold ${scoreColor}`}>
                {spam.score}/100 <span className="text-xs font-normal text-zinc-400">· {spam.grade}</span>
              </p>
            </div>
            <div className="text-right font-mono text-[11px] text-zinc-400">
              <p>{spam.wordCount} words</p>
              <p>{spam.linkCount} URL(s)</p>
            </div>
          </div>

          <div className="mt-3 h-2 overflow-hidden rounded-full bg-obsidian">
            <div
              className={`h-full transition-all ${
                spam.score >= 88 ? "bg-emerald-500" : spam.score >= 70 ? "bg-amber-400" : "bg-rose-500"
              }`}
              style={{ width: `${spam.score}%` }}
            />
          </div>

          <ul className="mt-4 space-y-2">
            {spam.issues.map((issue) => {
              const Icon =
                issue.level === "pass"
                  ? CheckCircle2
                  : issue.level === "warn"
                    ? AlertTriangle
                    : ShieldAlert;
              const cls =
                issue.level === "pass"
                  ? "text-emerald-400"
                  : issue.level === "warn"
                    ? "text-amber-300"
                    : "text-rose-400";
              return (
                <li key={issue.label} className="flex items-start gap-2 text-xs">
                  <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${cls}`} />
                  <div>
                    <span className="font-medium text-zinc-200">{issue.label}: </span>
                    <span className="text-zinc-400">{issue.detail}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="surface-card p-5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
            Live Preview · {sampleLead?.company || "Sample Lead"}
          </p>
          <p className="mt-2 border-b border-line pb-2 text-sm font-medium text-white">
            {previewSubject}
          </p>
          <pre className="mt-3 whitespace-pre-wrap font-sans text-xs leading-relaxed text-zinc-300">
            {previewBody}
          </pre>
        </div>
      </div>
    </div>
  );
}
