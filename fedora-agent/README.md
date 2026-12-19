# AutoReach — Daily Outreach Email Agent (Fedora Ready)

A zero-dependency Python 3 outreach automation agent built for **Fedora Linux** (`systemd --user` timers + GNOME desktop notifications). It strictly enforces a **10 emails/day** quota via SQLite, prevents duplicate sends across reboots/dual-booting, spaces out emails with randomized anti-spam jitter, and attaches your resume PDF automatically.

---

## Features
- **Zero `pip` dependencies:** Pure Python 3 standard library (`sqlite3`, `smtplib`, `email`, `fcntl`, `logging`). Works out of the box on Fedora 40/41/42/43+.
- **Strict 10/day quota + zero duplicates:** Tracks every recipient and daily send count in `data/state.db`. Just keep appending new leads to `contacts.csv`—AutoReach auto-imports new rows and ignores duplicates.
- **Dual-boot & Wi-Fi friendly:** Uses a persistent hourly `systemd --user` timer.
  - **Batch mode (`BATCH_SIZE=10`, default):** Sends all 10 daily emails (with 90–180s random spacing) on the first tick after you boot into Fedora, then idles for the rest of the day.
  - **Slow drip mode (`BATCH_SIZE=1`):** Sends 1 email every hour until hitting 10/day.
- **Crash & overlap safe:** Uses `fcntl` file locking so manual runs and timer runs never collide, plus automatic retry (up to 3x) if Wi-Fi drops mid-run.
- **GNOME Desktop Notifications:** Fires a `notify-send` toast on Fedora when a batch finishes or if SMTP auth fails.

---

## Quick Start on Fedora

```bash
# 1. Unzip and enter folder
unzip autoreach-fedora.zip
cd autoreach

# 2. Run the Fedora installer (sets up .env and systemd user timer)
chmod +x install_fedora.sh
./install_fedora.sh
```

### Configure Credentials & Files
1. **Generate a Gmail App Password:**
   - Go to **Google Account → Security → 2-Step Verification → App passwords**.
   - Create an app password named `AutoReach` and paste the 16-character code into `.env` under `GMAIL_APP_PASSWORD`.
2. **Add your resume:** Copy your resume PDF to `autoreach/resume.pdf` (or update `RESUME_PATH` in `.env`).
3. **Add contacts:** Edit `contacts.csv` keeping the header `name,email,company,role,hook`.
4. **Edit email copy:** Customize `templates/email_template.txt` anytime (no Python edits needed).

### Test Before Going Live
`DRY_RUN=true` is enabled by default so nothing is sent accidentally.

```bash
# Check queue & daily quota
python3 run.py status

# Verify Gmail SMTP login works
python3 run.py test-smtp

# Preview the exact rendered emails
python3 run.py run --dry-run
```

Once everything looks right, edit `.env` and change:
```env
DRY_RUN=false
```
The systemd timer will take over automatically from there.

---

## CLI Commands
```bash
python3 run.py import          # Sync new rows from contacts.csv into SQLite
python3 run.py status          # Show today's quota and queue counts
python3 run.py test-smtp       # Test Gmail login without sending
python3 run.py run             # Run one batch immediately
python3 run.py run --dry-run   # Preview next batch without sending
python3 run.py run --limit 2   # Send at most 2 emails in this manual run
python3 run.py reset-failed    # Move failed contacts back to pending
python3 run.py daemon          # Foreground loop (alternative to systemd)
```

## Monitoring on Fedora
```bash
# Check next scheduled timer run
systemctl --user list-timers --all | grep autoreach

# View live systemd logs
journalctl --user -u autoreach.service -f

# View rotating app log
tail -f logs/autoreach.log

# Uninstall systemd timer cleanly
./uninstall_fedora.sh
```

---

## Resume Bullet (Copy-Paste Ready)
**AutoReach — Automated Daily Outreach & SMTP Pipeline** | *Python, SQLite, SMTP/MIME, Linux systemd*
- Built a zero-dependency Linux background outreach agent scheduled via `systemd` user timers with `fcntl` concurrency locking and SQLite state tracking to enforce strict daily quotas, deduplication, and automated retry handling.
- Implemented dynamic template rendering, MIME PDF resume attachment, randomized anti-spam send jitter, and native GNOME desktop notifications (`notify-send`).
