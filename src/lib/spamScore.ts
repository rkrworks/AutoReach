import type { SpamAnalysis, SpamIssue } from "./types";

const SPAM_TRIGGERS = [
  "free",
  "guaranteed",
  "urgent",
  "act now",
  "limited time",
  "winner",
  "click here",
  "100%",
  "risk-free",
  "buy now",
  "cash bonus",
  "congratulations",
  "no obligation",
  "exclusive deal",
  "double your",
];

export function analyzeSpamRisk(subject: string, body: string): SpamAnalysis {
  let score = 100;
  const issues: SpamIssue[] = [];
  const combined = `${subject}\n${body}`;
  const lower = combined.toLowerCase();

  // 1. Subject length
  const subjLen = subject.trim().length;
  if (subjLen === 0) {
    score -= 25;
    issues.push({ level: "risk", label: "Empty subject", detail: "Add a short, specific subject line." });
  } else if (subjLen > 70) {
    score -= 10;
    issues.push({ level: "warn", label: "Long subject", detail: `${subjLen} chars — keep under 60 for mobile inboxes.` });
  } else {
    issues.push({ level: "pass", label: "Subject length", detail: `${subjLen} chars — concise and scannable.` });
  }

  // 2. Spam trigger words
  const hits = SPAM_TRIGGERS.filter((w) => lower.includes(w));
  if (hits.length > 0) {
    score -= Math.min(35, hits.length * 12);
    issues.push({
      level: hits.length >= 2 ? "risk" : "warn",
      label: "Trigger phrases",
      detail: `Found: ${hits.slice(0, 4).join(", ")}`,
    });
  } else {
    issues.push({ level: "pass", label: "Clean phrasing", detail: "No common spam trigger keywords detected." });
  }

  // 3. Exclamation marks & ALL CAPS
  const excl = (combined.match(/!/g) || []).length;
  if (excl > 1) {
    score -= Math.min(18, excl * 6);
    issues.push({ level: "warn", label: "Punctuation noise", detail: `${excl} exclamation marks — limit to 0 or 1.` });
  }

  const letters = subject.replace(/[^a-zA-Z]/g, "");
  const upper = subject.replace(/[^A-Z]/g, "");
  if (letters.length > 8 && upper.length / letters.length > 0.5) {
    score -= 18;
    issues.push({ level: "risk", label: "All-caps subject", detail: "Heavy uppercase triggers Gmail spam filters." });
  }

  // 4. Link density
  const links = combined.match(/https?:\/\/[^\s)]+/gi) || [];
  const linkCount = links.length;
  if (linkCount > 3) {
    score -= 20;
    issues.push({ level: "risk", label: "Too many links", detail: `${linkCount} links found — stick to 1–2 plain URLs.` });
  } else if (linkCount === 3) {
    score -= 8;
    issues.push({ level: "warn", label: "Moderate links", detail: "3 URLs detected — trimming to 1–2 improves inbox rate." });
  } else {
    issues.push({ level: "pass", label: "Link density", detail: `${linkCount} URL(s) — ideal for cold outreach.` });
  }

  // 5. Personalization tokens
  const hasName = /\{name\}/.test(combined);
  const hasCompany = /\{company\}/.test(combined);
  const hasHook = /\{hook\}/.test(combined);
  if (!hasName || !hasCompany) {
    score -= 15;
    issues.push({ level: "warn", label: "Low personalization", detail: "Include {name} and {company} variables." });
  } else if (hasHook) {
    issues.push({ level: "pass", label: "Personalization", detail: "Uses {name}, {company}, and {hook}." });
  } else {
    issues.push({ level: "pass", label: "Personalization", detail: "Uses {name} and {company}; add {hook} for higher replies." });
  }

  // 6. Word count
  const wordCount = body.trim() ? body.trim().split(/\s+/).length : 0;
  if (wordCount > 220) {
    score -= 12;
    issues.push({ level: "warn", label: "Body length", detail: `${wordCount} words — aim for 90–180 words.` });
  } else if (wordCount < 45) {
    score -= 8;
    issues.push({ level: "warn", label: "Very brief body", detail: `${wordCount} words — add concrete proof of work.` });
  } else {
    issues.push({ level: "pass", label: "Body length", detail: `${wordCount} words — crisp reading time.` });
  }

  // 7. HTML tags check
  if (/<[a-z][\s\S]*>/i.test(body)) {
    score -= 15;
    issues.push({ level: "warn", label: "HTML detected", detail: "Plain text lands in Primary inbox more reliably." });
  }

  score = Math.max(0, Math.min(100, score));
  const grade =
    score >= 88 ? "Excellent" : score >= 70 ? "Good" : score >= 50 ? "Caution" : "High Risk";

  return { score, grade, wordCount, linkCount, issues };
}
