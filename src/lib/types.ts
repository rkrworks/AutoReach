export type LeadStatus = "pending" | "sent" | "retry" | "failed";

export type StorageMode = "upstash-redis" | "fedora-bridge" | "demo";

export interface Lead {
  id: string;
  name: string;
  email: string;
  company: string;
  role: string;
  hook: string;
  status: LeadStatus;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  sentAt: string | null;
}

export interface PacingSettings {
  dailyLimit: number;
  batchSize: number;
  minDelaySec: number;
  maxDelaySec: number;
  attachResume: boolean;
  dryRun: boolean;
}

export interface TemplateConfig {
  subject: string;
  body: string;
  settings: PacingSettings;
  updatedAt: string;
}

export interface SendLog {
  id: string;
  leadId: string;
  email: string;
  company?: string;
  sentDate: string;
  sentAt: string;
  status: "sent" | "retry" | "failed" | "dry-run";
  error: string | null;
}

export interface QuotaStats {
  pending: number;
  retry: number;
  sent: number;
  failed: number;
  total: number;
  sentToday: number;
  dailyLimit: number;
  remainingToday: number;
  dryRun: boolean;
  storageMode: StorageMode;
}

export interface SpamIssue {
  level: "pass" | "warn" | "risk";
  label: string;
  detail: string;
}

export interface SpamAnalysis {
  score: number; // 0 (spammy) to 100 (clean)
  grade: "Excellent" | "Good" | "Caution" | "High Risk";
  wordCount: number;
  linkCount: number;
  issues: SpamIssue[];
}

export interface DispatchPreview {
  leadId: string;
  to: string;
  company: string;
  subject: string;
  body: string;
}
