import { NextResponse } from "next/server";
import { verifyCronSecret } from "@/lib/auth";
import { STRICT_MAX_DAILY, isSmtpConfigured, sendViaGmail } from "@/lib/mailer";
import {
  appendLog,
  computeStats,
  getLeads,
  getLogs,
  getTemplate,
  saveLeads,
  todayUtc,
} from "@/lib/store";

export const maxDuration = 60;

export async function GET(req: Request) {
  if (!verifyCronSecret(req)) {
    return NextResponse.json({ error: "Unauthorized cron invocation" }, { status: 401 });
  }

  try {
    const [leads, logs, template] = await Promise.all([getLeads(), getLogs(), getTemplate()]);
    const statsBefore = computeStats(leads, logs, template);
    const cap = Math.min(STRICT_MAX_DAILY, template.settings.dailyLimit || STRICT_MAX_DAILY);
    const remaining = Math.max(0, cap - statsBefore.sentToday);

    if (template.settings.dryRun || !isSmtpConfigured()) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: template.settings.dryRun ? "DRY_RUN is enabled" : "SMTP credentials missing",
        stats: statsBefore,
      });
    }

    if (remaining === 0) {
      return NextResponse.json({
        ok: true,
        sent: 0,
        reason: `Daily limit reached (${statsBefore.sentToday}/${cap})`,
      });
    }

    const due = leads
      .filter((l) => l.status === "pending" || (l.status === "retry" && l.attempts < 3))
      .slice(0, remaining);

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
    return NextResponse.json({
      ok: true,
      sent,
      failed,
      dailyTotal: statsBefore.sentToday + sent,
      dailyLimit: cap,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
