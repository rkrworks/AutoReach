import { NextResponse } from "next/server";
import { getSessionStatus } from "@/lib/auth";
import { STRICT_MAX_DAILY, buildPreview, isSmtpConfigured, sendViaGmail } from "@/lib/mailer";
import {
  appendLog,
  computeStats,
  getLeads,
  getLogs,
  getStorageMode,
  getTemplate,
  saveLeads,
  todayUtc,
} from "@/lib/store";

export const maxDuration = 60;

export async function POST(req: Request) {
  const { authenticated } = await getSessionStatus();
  if (!authenticated) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let dryRun = true;
  let requestedLimit: number | undefined;
  try {
    const body = (await req.json()) as { dryRun?: boolean; limit?: number };
    dryRun = body.dryRun !== false;
    if (typeof body.limit === "number" && Number.isFinite(body.limit)) {
      requestedLimit = Math.max(1, Math.min(STRICT_MAX_DAILY, Math.floor(body.limit)));
    }
  } catch {
    // default dryRun=true
  }

  try {
    const [leads, logs, template] = await Promise.all([getLeads(), getLogs(), getTemplate()]);
    const statsBefore = computeStats(leads, logs, template);
    const cap = Math.min(STRICT_MAX_DAILY, template.settings.dailyLimit || STRICT_MAX_DAILY);
    const remaining = Math.max(0, cap - statsBefore.sentToday);
    const targetCount = Math.min(remaining, requestedLimit ?? template.settings.batchSize ?? cap);

    const due = leads
      .filter((l) => l.status === "pending" || (l.status === "retry" && l.attempts < 3))
      .slice(0, targetCount);

    if (dryRun) {
      const previews = due.map((l) => buildPreview(l, template));
      return NextResponse.json({
        dryRun: true,
        queuedCount: previews.length,
        previews,
        stats: statsBefore,
        smtpReady: isSmtpConfigured(),
        message:
          remaining === 0
            ? `Daily quota reached (${statsBefore.sentToday}/${cap}).`
            : previews.length === 0
              ? "No pending leads in queue."
              : `Dry-run generated ${previews.length} email preview(s). Zero emails sent.`,
      });
    }

    if (getStorageMode() === "fedora-bridge") {
      const base = process.env.FEDORA_BRIDGE_URL!.replace(/\/$/, "");
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (process.env.FEDORA_BRIDGE_TOKEN) {
        headers.Authorization = `Bearer ${process.env.FEDORA_BRIDGE_TOKEN}`;
      }
      const res = await fetch(`${base}/api/dispatch`, {
        method: "POST",
        headers,
        body: JSON.stringify({ dryRun: false, limit: targetCount }),
      });
      const data = await res.json();
      return NextResponse.json({ dryRun: false, bridge: data, stats: data.stats, logs: data.logs });
    }

    if (!isSmtpConfigured()) {
      return NextResponse.json(
        {
          error: "Live SMTP is not configured. Set SENDER_EMAIL and GMAIL_APP_PASSWORD in Vercel env vars, or run Dry Run.",
        },
        { status: 400 }
      );
    }

    if (remaining === 0) {
      return NextResponse.json({
        dryRun: false,
        sent: 0,
        failed: 0,
        stats: statsBefore,
        message: `Strict daily cap reached (${statsBefore.sentToday}/${cap}). Try again tomorrow.`,
      });
    }

    let sent = 0;
    let failed = 0;
    const nowDate = todayUtc();

    for (const lead of due) {
      const nowIso = new Date().toISOString();
      try {
        await sendViaGmail(lead, template);
        lead.status = "sent";
        lead.attempts += 1;
        lead.lastError = null;
        lead.sentAt = nowIso;
        lead.updatedAt = nowIso;
        sent += 1;
        await appendLog({
          leadId: lead.id,
          email: lead.email,
          company: lead.company,
          sentDate: nowDate,
          sentAt: nowIso,
          status: "sent",
          error: null,
        });
      } catch (err) {
        const msg = (err as Error).message.slice(0, 400);
        lead.attempts += 1;
        lead.status = lead.attempts >= 3 ? "failed" : "retry";
        lead.lastError = msg;
        lead.updatedAt = nowIso;
        failed += 1;
        await appendLog({
          leadId: lead.id,
          email: lead.email,
          company: lead.company,
          sentDate: nowDate,
          sentAt: nowIso,
          status: lead.status,
          error: msg,
        });
      }
    }

    await saveLeads(leads);
    const updatedLogs = await getLogs();
    const statsAfter = computeStats(leads, updatedLogs, template);

    return NextResponse.json({
      dryRun: false,
      sent,
      failed,
      leads,
      logs: updatedLogs,
      stats: statsAfter,
      message: `Live batch complete: ${sent} sent, ${failed} failed. Daily total: ${statsAfter.sentToday}/${cap}.`,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
