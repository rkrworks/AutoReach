import { NextResponse } from "next/server";
import { getSessionStatus } from "@/lib/auth";
import {
  addLeads,
  computeStats,
  deleteLead,
  getLeads,
  getLogs,
  getTemplate,
  saveLeads,
  updateLead,
} from "@/lib/store";
import type { LeadStatus } from "@/lib/types";

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"' && line[i + 1] === '"') {
      cur += '"';
      i += 1;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseCsvText(csv: string) {
  const lines = csv.replace(/\r\n/g, "\n").split("\n").filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = cols[i] ?? "";
    });
    return {
      name: obj.name || "",
      email: obj.email || "",
      company: obj.company || "",
      role: obj.role || "",
      hook: obj.hook || "",
    };
  });
}

async function requireAuth() {
  const { authenticated } = await getSessionStatus();
  if (!authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export async function GET() {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    const [leads, logs, template] = await Promise.all([getLeads(), getLogs(), getTemplate()]);
    return NextResponse.json({ leads, logs, stats: computeStats(leads, logs, template) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    const body = (await req.json()) as {
      csv?: string;
      leads?: Array<Record<string, string>>;
      lead?: Record<string, string>;
    };
    const items = body.csv
      ? parseCsvText(body.csv)
      : Array.isArray(body.leads)
        ? body.leads
        : body.lead
          ? [body.lead]
          : [];

    if (items.length === 0) {
      return NextResponse.json({ error: "No valid leads found in payload." }, { status: 400 });
    }
    const result = await addLeads(items);
    const [logs, template] = await Promise.all([getLogs(), getTemplate()]);
    return NextResponse.json({
      ...result,
      stats: computeStats(result.leads, logs, template),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    const body = (await req.json()) as {
      action?: "reset-failed";
      id?: string;
      name?: string;
      email?: string;
      company?: string;
      role?: string;
      hook?: string;
      status?: LeadStatus;
    };

    if (body.action === "reset-failed") {
      const leads = await getLeads();
      const now = new Date().toISOString();
      let resetCount = 0;
      const next = leads.map((l) => {
        if (l.status === "failed" || l.status === "retry") {
          resetCount += 1;
          return { ...l, status: "pending" as LeadStatus, attempts: 0, lastError: null, updatedAt: now };
        }
        return l;
      });
      await saveLeads(next);
      const [logs, template] = await Promise.all([getLogs(), getTemplate()]);
      return NextResponse.json({ resetCount, leads: next, stats: computeStats(next, logs, template) });
    }

    if (!body.id) {
      return NextResponse.json({ error: "Missing lead id" }, { status: 400 });
    }
    const updated = await updateLead(body.id, {
      name: body.name,
      email: body.email,
      company: body.company,
      role: body.role,
      hook: body.hook,
      status: body.status,
    });
    if (!updated) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    const [leads, logs, template] = await Promise.all([getLeads(), getLogs(), getTemplate()]);
    return NextResponse.json({ lead: updated, leads, stats: computeStats(leads, logs, template) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id query param" }, { status: 400 });
  try {
    const ok = await deleteLead(id);
    if (!ok) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    const [leads, logs, template] = await Promise.all([getLeads(), getLogs(), getTemplate()]);
    return NextResponse.json({ ok: true, leads, stats: computeStats(leads, logs, template) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
