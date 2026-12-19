# AutoReach — Hybrid Linux & Cloud Outreach Engine

AutoReach is a full-stack cold-outreach platform pairing a **zero-dependency Python/SQLite Fedora Linux `systemd` agent** with a **Next.js 15 Command Center** and **Vercel Cron** cloud dispatcher.

- **Public Showcase & Tools (`/`)** — Architecture overview, interactive **Pacing Simulator** (Batch vs Hourly Drip + anti-spam jitter), and live **Fedora `systemd` Setup Generator**.
- **Outreach Command Center (`/dashboard`)** — Passcode-gated operator console (auto-runs in safe **Demo Mode** when unconfigured) featuring drag-and-drop CSV deduplication, Fedora CSV export, live spam-score linting, dry-run previewing, and manual batch dispatch.
- **Strict Safety Guardrails** — Enforced `10 emails/day` cap across both SQLite and Upstash Redis, `DRY_RUN=true` default, HMAC-signed HTTP-only session cookies, and `CRON_SECRET`-protected cloud cron jobs.

## Repository Layout

```text
.
├── fedora-agent/          # Zero-dependency Python 3 stdlib Fedora agent
│   ├── autoreach/         # cli.py (+ serve), api_bridge.py, db.py, mailer.py, config.py, notifier.py
│   ├── systemd/           # autoreach.service & autoreach.timer (Persistent=true)
│   ├── templates/         # email_template.txt
│   ├── contacts.csv
│   ├── install_fedora.sh
│   └── run.py
├── src/
│   ├── app/               # Next.js 15 App Router (/, /dashboard, /api/*)
│   ├── components/        # Navbar, PacingSimulator, FedoraInstallGen, DashboardShell, LeadsManager, TemplateStudio, DispatchConsole
│   └── lib/               # auth.ts, store.ts, mailer.ts, spamScore.ts, types.ts
└── vercel.json            # Daily Vercel Cron ("30 4 * * *" = 10:00 AM IST)
```

## Storage Adapter Priority

1. **Upstash Redis** (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`) — recommended for Vercel cloud deployment.
2. **Local Fedora Bridge** (`FEDORA_BRIDGE_URL`, optional `FEDORA_BRIDGE_TOKEN`) — connects directly to `python3 fedora-agent/run.py serve --port 8765`.
3. **Demo Mode** — automatic seeded in-memory state when neither backend is configured.

## Fedora Linux Agent CLI

```bash
cd fedora-agent
./install_fedora.sh
python3 run.py test-smtp
python3 run.py run --dry-run
python3 run.py status
python3 run.py serve --port 8765   # Optional HTTP bridge for web dashboard
```

## Web Platform Local Development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the showcase or `/dashboard` for the Command Center.

## Resume Bullet

> Built **AutoReach**, a hybrid cold-outreach platform combining a zero-dependency Python/SQLite Fedora `systemd` daemon (with `Persistent=true` dual-boot catch-up and an optional stdlib HTTP bridge) and a Next.js 15/TypeScript Command Center deployed on Vercel with Upstash Redis, HMAC-signed auth, spam-risk linting, and automated daily cron dispatch capped at 10 emails/day.
