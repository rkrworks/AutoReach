import crypto from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "autoreach_session";
const DEFAULT_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function getPasscode(): string {
  return (process.env.DASHBOARD_PASSCODE || "").trim();
}

function getSecret(): string {
  const explicit = (process.env.SESSION_SECRET || "").trim();
  if (explicit) return explicit;
  const fallback = getPasscode() || "autoreach-demo-local-secret";
  return crypto.createHash("sha256").update(fallback).digest("hex");
}

export function isAuthConfigured(): boolean {
  return getPasscode().length > 0;
}

export function isDemoAuthMode(): boolean {
  return !isAuthConfigured();
}

export function verifyPasscode(candidate: string): boolean {
  const expected = getPasscode();
  if (!expected) return true;
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signSessionToken(): string {
  const exp = Date.now() + DEFAULT_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ exp, role: "operator" })).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expected = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number };
    return typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export async function getSessionStatus(): Promise<{ authenticated: boolean; demoMode: boolean }> {
  if (isDemoAuthMode()) {
    return { authenticated: true, demoMode: true };
  }
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return { authenticated: verifySessionToken(token), demoMode: false };
}

export function verifyCronSecret(request: Request): boolean {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) return false;
  const authHeader = request.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(authHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
