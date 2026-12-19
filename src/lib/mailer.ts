import nodemailer from "nodemailer";
import type { DispatchPreview, Lead, TemplateConfig } from "./types";

export const STRICT_MAX_DAILY = 10;

export function interpolate(template: string, lead: Pick<Lead, "name" | "email" | "company" | "role" | "hook">): string {
  const senderName = (process.env.SENDER_NAME || "Kaushik Ram Ravuru").trim();
  const senderEmail = (process.env.SENDER_EMAIL || "kaushikramravuru@gmail.com").trim();
  const map: Record<string, string> = {
    name: lead.name,
    email: lead.email,
    company: lead.company,
    role: lead.role,
    hook: lead.hook,
    sender_name: senderName,
    sender_email: senderEmail,
  };
  return template.replace(/\{([a-z_]+)\}/gi, (match, key: string) => {
    const k = key.toLowerCase();
    return k in map ? map[k] : match;
  });
}

export function buildPreview(lead: Lead, template: TemplateConfig): DispatchPreview {
  return {
    leadId: lead.id,
    to: lead.email,
    company: lead.company,
    subject: interpolate(template.subject, lead),
    body: interpolate(template.body, lead),
  };
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    (process.env.SENDER_EMAIL || "").trim() &&
      (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "").trim()
  );
}

async function fetchResumeAttachment(attach: boolean): Promise<{ filename: string; content: Buffer } | null> {
  if (!attach) return null;
  const url = (process.env.RESUME_URL || "").trim();
  if (!url) return null;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to fetch RESUME_URL (${res.status})`);
  const arr = await res.arrayBuffer();
  return {
    filename: (process.env.RESUME_FILENAME || "Kaushik_Ram_Ravuru_Resume.pdf").trim(),
    content: Buffer.from(arr),
  };
}

export async function sendViaGmail(
  lead: Lead,
  template: TemplateConfig
): Promise<{ messageId: string }> {
  const senderEmail = (process.env.SENDER_EMAIL || "").trim();
  const senderName = (process.env.SENDER_NAME || "Kaushik Ram Ravuru").trim();
  const appPassword = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "").trim();
  if (!senderEmail || !appPassword) {
    throw new Error("SENDER_EMAIL and GMAIL_APP_PASSWORD are not configured.");
  }

  const host = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = (process.env.SMTP_MODE || "ssl").toLowerCase() !== "starttls";

  const transport = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user: senderEmail, pass: appPassword },
  });

  const attachment = await fetchResumeAttachment(template.settings.attachResume);
  const preview = buildPreview(lead, template);

  const info = await transport.sendMail({
    from: senderName ? `${senderName} <${senderEmail}>` : senderEmail,
    to: preview.to,
    subject: preview.subject,
    text: preview.body,
    attachments: attachment ? [attachment] : undefined,
  });

  return { messageId: info.messageId };
}
