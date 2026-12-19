import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  getSessionStatus,
  isDemoAuthMode,
  signSessionToken,
  verifyPasscode,
} from "@/lib/auth";

export async function GET() {
  const status = await getSessionStatus();
  return NextResponse.json(status);
}

export async function POST(req: Request) {
  if (isDemoAuthMode()) {
    return NextResponse.json({ authenticated: true, demoMode: true });
  }
  let passcode = "";
  try {
    const body = (await req.json()) as { passcode?: string };
    passcode = String(body.passcode || "");
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!verifyPasscode(passcode)) {
    return NextResponse.json({ error: "Invalid passcode" }, { status: 401 });
  }

  const token = signSessionToken();
  const res = NextResponse.json({ authenticated: true, demoMode: false });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false, demoMode: isDemoAuthMode() });
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
