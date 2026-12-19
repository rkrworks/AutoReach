import { Redis } from "@upstash/redis";
import type { Lead, LeadStatus, QuotaStats, SendLog, StorageMode, TemplateConfig } from "./types";

const EMAIL_RE = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;
const KEYS = {
  leads: "autoreach:leads",
  template: "autoreach:template",
  logs: "autoreach:logs",
};

const DEFAULT_TEMPLATE: TemplateConfig = {
  subject: "6-Week Summer Sprint ({role}) - {company}",
  body: `Hi {name},

I'm Kaushik, a 1st-year B.E. IT student at CBIT Hyderabad who builds offline AI agents and full-stack web tools. I came across {company} and really liked {hook}.

I have a dedicated full-time window from May 17 to July 14, 2027, and I'm looking to contribute via a focused 4-6 week paid sprint / internship ({role}) where I can ship real features fast.

A couple of projects I've built and shipped:
- Sudharshan AI: offline desktop AI agent on Linux powered by Ollama with voice wake-word spotting and command safety guardrails
- Napier: real-time web application built and deployed on Vercel & Supabase
- CodeShield & VoltBench: student portal and benchmarking utilities

GitHub & Portfolio: https://github.com/rkrworks
I've attached my resume below. If you have a feature, prototype, or internal tool you want shipped quickly in May-June, I'd love to chat for 10 minutes.

Best regards,
{sender_name}`,
  settings: {
    dailyLimit: Math.min(10, Math.max(1, Number(process.env.DAILY_LIMIT || 10))),
    batchSize: 10,
    minDelaySec: 90,
    maxDelaySec: 180,
    attachResume: process.env.ATTACH_RESUME === "true",
    dryRun: process.env.DRY_RUN !== "false",
  },
  updatedAt: "2026-12-19T10:00:00Z",
};

const SEED_LEADS: Lead[] = [
  {
    id: "seed-1",
    name: "Alex",
    email: "alex@example-ai-startup.com",
    company: "Caldera Labs",
    role: "AI Engineering Intern",
    hook: "your local inference engine and developer tooling",
    status: "pending",
    attempts: 0,
    lastError: null,
    createdAt: "2026-12-19T08:00:00Z",
    updatedAt: "2026-12-19T08:00:00Z",
    sentAt: null,
  },
  {
    id: "seed-2",
    name: "Dr. Tan",
    email: "tan@example-university.edu",
    company: "Systems & AI Lab",
    role: "Summer Research Intern",
    hook: "your recent work on edge LLM scheduling",
    status: "pending",
    attempts: 0,
    lastError: null,
    createdAt: "2026-12-19T08:05:00Z",
    updatedAt: "2026-12-19T08:05:00Z",
    sentAt: null,
  },
  {
    id: "seed-3",
    name: "Sarah",
    email: "sarah@example-devtools.io",
    company: "DevFlow Labs",
    role: "Full-Stack & AI Intern",
    hook: "how fast your team ships lightweight developer tools",
    status: "sent",
    attempts: 1,
    lastError: null,
    createdAt: "2026-12-18T09:10:00Z",
    updatedAt: "2026-12-19T04:32:00Z",
    sentAt: "2026-12-19T04:32:00Z",
  },
  {
    id: "seed-4",
    name: "Rohan",
    email: "rohan@example-cloud.dev",
    company: "PatchGrid",
    role: "Systems Intern",
    hook: "your Rust-based telemetry daemon and zero-copy pipeline",
    status: "pending",
    attempts: 0,
    lastError: null,
    createdAt: "2026-12-19T08:15:00Z",
    updatedAt: "2026-12-19T08:15:00Z",
    sentAt: null,
  },
];

const SEED_LOGS: SendLog[] = [
  {
    id: "log-1",
    leadId: "seed-3",
    email: "sarah@example-devtools.io",
    company: "DevFlow Labs",
    sentDate: todayUtc(),
    sentAt: new Date().toISOString(),
    status: "sent",
    error: null,
  },
];

// Global demo memory survives hot reloads within a single Node process
const g = globalThis as typeof globalThis & {
  __arLeads?: Lead[];
  __arTemplate?: TemplateConfig;
  __arLogs?: SendLog[];
};

function getDemoState() {
  if (!g.__arLeads) g.__arLeads = SEED_LEADS.map((l) => ({ ...l }));
  if (!g.__arTemplate) g.__arTemplate = structuredClone(DEFAULT_TEMPLATE);
  if (!g.__arLogs) g.__arLogs = SEED_LOGS.map((l) => ({ ...l }));
  return { leads: g.__arLeads, template: g.__arTemplate, logs: g.__arLogs };
}

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getStorageMode(): StorageMode {
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    return "upstash-redis";
  }
  if (process.env.FEDORA_BRIDGE_URL) {
    return "fedora-bridge";
  }
  return "demo";
}

function getRedis(): Redis {
  return new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  });
}

async function bridgeFetch(path: string, init?: RequestInit) {
  const base = process.env.FEDORA_BRIDGE_URL!.replace(/\/$/, "");
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  if (process.env.FEDORA_BRIDGE_TOKEN) {
    headers.set("Authorization", `Bearer ${process.env.FEDORA_BRIDGE_TOKEN}`);
  }
  const res = await fetch(`${base}${path}`, { ...init, headers, cache: "no-store" });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Fedora bridge ${res.status}: ${text}`);
  }
  return res.json();
}

export function computeStats(leads: Lead[], logs: SendLog[], template: TemplateConfig): QuotaStats {
  const today = todayUtc();
  const dailyLimit = Math.min(10, Math.max(1, template.settings.dailyLimit || 10));
  const counts = { pending: 0, retry: 0, sent: 0, failed: 0 };
  for (const lead of leads) {
    if (lead.status in counts) counts[lead.status] += 1;
  }
  const sentToday = logs.filter((l) => l.sentDate === today && l.status === "sent").length;
  return {
    ...counts,
    total: leads.length,
    sentToday,
    dailyLimit,
    remainingToday: Math.max(0, dailyLimit - sentToday),
    dryRun: template.settings.dryRun,
    storageMode: getStorageMode(),
  };
}

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export async function getLeads(): Promise<Lead[]> {
  const mode = getStorageMode();
  if (mode === "upstash-redis") {
    const data = await getRedis().get<Lead[]>(KEYS.leads);
    return Array.isArray(data) ? data : [];
  }
  if (mode === "fedora-bridge") {
    const data = await bridgeFetch("/api/leads");
    return data.leads || [];
  }
  return getDemoState().leads;
}

export async function saveLeads(leads: Lead[]): Promise<void> {
  const mode = getStorageMode();
  if (mode === "upstash-redis") {
    await getRedis().set(KEYS.leads, leads);
    return;
  }
  if (mode === "demo") {
    g.__arLeads = leads;
  }
}

export async function addLeads(
  items: Array<Partial<Lead> & { email?: string }>
): Promise<{ added: number; duplicates: number; invalid: number; leads: Lead[] }> {
  const mode = getStorageMode();
  if (mode === "fedora-bridge") {
    return bridgeFetch("/api/leads", { method: "POST", body: JSON.stringify({ leads: items }) });
  }
  const current = await getLeads();
  const seen = new Set(current.map((l) => l.email.toLowerCase()));
  const now = new Date().toISOString();
  let added = 0;
  let duplicates = 0;
  let invalid = 0;
  const created: Lead[] = [];

  for (const item of items) {
    const email = String(item.email || "").trim().toLowerCase();
    if (!email || !isValidEmail(email)) {
      invalid += 1;
      continue;
    }
    if (seen.has(email)) {
      duplicates += 1;
      continue;
    }
    seen.add(email);
    created.push({
      id: `lead-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: String(item.name || "there").trim(),
      email,
      company: String(item.company || "your team").trim(),
      role: String(item.role || "Software / AI Intern").trim(),
      hook: String(item.hook || "what your team is building").trim(),
      status: "pending",
      attempts: 0,
      lastError: null,
      createdAt: now,
      updatedAt: now,
      sentAt: null,
    });
    added += 1;
  }

  const next = [...created, ...current];
  await saveLeads(next);
  return { added, duplicates, invalid, leads: next };
}

export async function updateLead(
  id: string,
  patch: Partial<Pick<Lead, "name" | "email" | "company" | "role" | "hook" | "status" | "attempts" | "lastError" | "sentAt">>
): Promise<Lead | null> {
  const mode = getStorageMode();
  if (mode === "fedora-bridge") {
    const res = await bridgeFetch("/api/leads", { method: "PATCH", body: JSON.stringify({ id, ...patch }) });
    return res.lead;
  }
  const current = await getLeads();
  const idx = current.findIndex((l) => l.id === id);
  if (idx === -1) return null;
  const updated: Lead = {
    ...current[idx],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  current[idx] = updated;
  await saveLeads(current);
  return updated;
}

export async function deleteLead(id: string): Promise<boolean> {
  const mode = getStorageMode();
  if (mode === "fedora-bridge") {
    await bridgeFetch(`/api/leads?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    return true;
  }
  const current = await getLeads();
  const next = current.filter((l) => l.id !== id);
  if (next.length === current.length) return false;
  await saveLeads(next);
  return true;
}

export async function getTemplate(): Promise<TemplateConfig> {
  const mode = getStorageMode();
  if (mode === "upstash-redis") {
    const saved = await getRedis().get<TemplateConfig>(KEYS.template);
    return saved || structuredClone(DEFAULT_TEMPLATE);
  }
  if (mode === "fedora-bridge") {
    const data = await bridgeFetch("/api/template");
    return {
      subject: data.subject,
      body: data.body,
      settings: {
        ...DEFAULT_TEMPLATE.settings,
        ...(data.settings || {}),
        dailyLimit: Math.min(10, Math.max(1, Number(data.settings?.dailyLimit || 10))),
      },
      updatedAt: new Date().toISOString(),
    };
  }
  return getDemoState().template;
}

export async function saveTemplate(next: TemplateConfig): Promise<TemplateConfig> {
  const sanitized: TemplateConfig = {
    subject: next.subject.trim(),
    body: next.body.trim(),
    settings: {
      dailyLimit: Math.min(10, Math.max(1, Number(next.settings.dailyLimit || 10))),
      batchSize: Math.min(10, Math.max(1, Number(next.settings.batchSize || 10))),
      minDelaySec: Math.max(0, Number(next.settings.minDelaySec ?? 90)),
      maxDelaySec: Math.max(0, Number(next.settings.maxDelaySec ?? 180)),
      attachResume: Boolean(next.settings.attachResume),
      dryRun: Boolean(next.settings.dryRun),
    },
    updatedAt: new Date().toISOString(),
  };

  const mode = getStorageMode();
  if (mode === "upstash-redis") {
    await getRedis().set(KEYS.template, sanitized);
  } else if (mode === "fedora-bridge") {
    await bridgeFetch("/api/template", {
      method: "PUT",
      body: JSON.stringify({ subject: sanitized.subject, body: sanitized.body }),
    });
  } else {
    g.__arTemplate = sanitized;
  }
  return sanitized;
}

export async function getLogs(): Promise<SendLog[]> {
  const mode = getStorageMode();
  if (mode === "upstash-redis") {
    const data = await getRedis().get<SendLog[]>(KEYS.logs);
    return Array.isArray(data) ? data : [];
  }
  if (mode === "fedora-bridge") {
    const data = await bridgeFetch("/api/logs");
    return data.logs || [];
  }
  return getDemoState().logs;
}

export async function appendLog(entry: Omit<SendLog, "id">): Promise<SendLog> {
  const log: SendLog = { ...entry, id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` };
  const mode = getStorageMode();
  if (mode === "upstash-redis") {
    const current = await getLogs();
    await getRedis().set(KEYS.logs, [log, ...current].slice(0, 200));
  } else if (mode === "demo") {
    const current = getDemoState().logs;
    g.__arLogs = [log, ...current].slice(0, 200);
  }
  return log;
}

export function getDefaultStatus(): LeadStatus {
  return "pending";
}
