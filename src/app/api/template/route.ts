import { NextResponse } from "next/server";
import { getSessionStatus } from "@/lib/auth";
import { analyzeSpamRisk } from "@/lib/spamScore";
import { getTemplate, saveTemplate } from "@/lib/store";
import type { TemplateConfig } from "@/lib/types";

export async function GET() {
  const { authenticated } = await getSessionStatus();
  if (!authenticated) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const template = await getTemplate();
    return NextResponse.json({
      template,
      spam: analyzeSpamRisk(template.subject, template.body),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const { authenticated } = await getSessionStatus();
  if (!authenticated) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = (await req.json()) as Partial<TemplateConfig>;
    if (!body.subject?.trim() || !body.body?.trim()) {
      return NextResponse.json({ error: "Subject and body are required." }, { status: 400 });
    }
    const existing = await getTemplate();
    const saved = await saveTemplate({
      subject: body.subject,
      body: body.body,
      settings: {
        ...existing.settings,
        ...(body.settings || {}),
      },
      updatedAt: new Date().toISOString(),
    });
    return NextResponse.json({
      template: saved,
      spam: analyzeSpamRisk(saved.subject, saved.body),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
