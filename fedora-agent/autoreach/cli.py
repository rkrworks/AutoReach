"""Command-line interface and scheduler runner for AutoReach."""

from __future__ import annotations

import argparse
import fcntl
import logging
import random
import smtplib
import sys
import time
from contextlib import contextmanager
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Iterator

from . import __version__
from .config import Config
from .db import StateDB
from .mailer import build_message, load_resume_bytes, load_template, open_smtp_connection
from .notifier import notify


def setup_logging(log_path: Path, verbose: bool = False) -> logging.Logger:
    log_path.parent.mkdir(parents=True, exist_ok=True)
    logger = logging.getLogger("autoreach")
    logger.setLevel(logging.DEBUG if verbose else logging.INFO)
    logger.handlers.clear()

    fmt = logging.Formatter(
        "%(asctime)s [%(levelname)s] %(message)s", datefmt="%Y-%m-%d %H:%M:%S"
    )

    file_handler = RotatingFileHandler(
        log_path, maxBytes=2 * 1024 * 1024, backupCount=5, encoding="utf-8"
    )
    file_handler.setFormatter(fmt)
    logger.addHandler(file_handler)

    stream_handler = logging.StreamHandler(sys.stdout)
    stream_handler.setFormatter(fmt)
    logger.addHandler(stream_handler)

    return logger


@contextmanager
def instance_lock(lock_path: Path) -> Iterator[None]:
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    lock_file = lock_path.open("w", encoding="utf-8")
    try:
        fcntl.flock(lock_file.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        lock_file.close()
        raise RuntimeError("Another AutoReach instance is already running.")
    try:
        yield
    finally:
        fcntl.flock(lock_file.fileno(), fcntl.LOCK_UN)
        lock_file.close()


def cmd_import(cfg: Config, logger: logging.Logger) -> int:
    db = StateDB(cfg.db_path)
    try:
        res = db.import_csv(cfg.contacts_csv)
        logger.info(
            "CSV sync complete (%s): added=%d, duplicates=%d, invalid=%d",
            cfg.contacts_csv.name,
            res["added"],
            res["duplicates"],
            res["invalid"],
        )
        return 0
    finally:
        db.close()


def cmd_status(cfg: Config, logger: logging.Logger) -> int:
    db = StateDB(cfg.db_path)
    try:
        st = db.stats()
        remaining_today = max(0, cfg.daily_limit - st["sent_today"])
        print("=== AutoReach Status ===")
        print(f"Mode            : {'DRY RUN (safe preview)' if cfg.dry_run else 'LIVE SENDING'}")
        print(f"Daily Quota     : {st['sent_today']} / {cfg.daily_limit} sent today ({remaining_today} remaining)")
        print(f"Queue Pending   : {st['pending']}")
        print(f"Queued Retry    : {st['retry']}")
        print(f"Total Sent      : {st['sent']}")
        print(f"Perm. Failed    : {st['failed']}")
        print(f"Total Contacts  : {st['total']}")
        print(f"Resume PDF      : {cfg.resume_path} ({'FOUND' if cfg.resume_path.exists() else 'MISSING'})")
        return 0
    finally:
        db.close()


def cmd_test_smtp(cfg: Config, logger: logging.Logger) -> int:
    logger.info("Testing SMTP connection to %s:%d (%s)...", cfg.smtp_host, cfg.smtp_port, cfg.smtp_mode)
    try:
        with open_smtp_connection(cfg) as smtp:
            smtp.noop()
        logger.info("SMTP login successful for %s!", cfg.sender_email)
        return 0
    except Exception as exc:
        logger.error("SMTP test failed: %s", exc)
        return 1


def cmd_reset_failed(cfg: Config, logger: logging.Logger) -> int:
    db = StateDB(cfg.db_path)
    try:
        count = db.reset_failed()
        logger.info("Reset %d failed/retry contact(s) back to pending.", count)
        return 0
    finally:
        db.close()


def run_batch(
    cfg: Config,
    logger: logging.Logger,
    force_dry_run: bool = False,
    override_limit: int | None = None,
    no_sync: bool = False,
) -> int:
    dry_run = cfg.dry_run or force_dry_run

    try:
        lock_ctx = instance_lock(cfg.lock_path)
    except Exception as exc:
        logger.warning("%s", exc)
        return 0

    with lock_ctx:
        db = StateDB(cfg.db_path)
        try:
            if not no_sync and cfg.contacts_csv.exists():
                sync = db.import_csv(cfg.contacts_csv)
                if sync["added"] > 0:
                    logger.info("Auto-imported %d new contact(s) from %s", sync["added"], cfg.contacts_csv.name)

            sent_today = db.sent_today_count()
            remaining_daily = max(0, cfg.daily_limit - sent_today)

            if remaining_daily <= 0:
                logger.info(
                    "Daily limit already reached (%d/%d sent today). Nothing to do.",
                    sent_today,
                    cfg.daily_limit,
                )
                return 0

            to_send_cap = min(remaining_daily, override_limit or cfg.batch_size)
            contacts = db.get_due_contacts(limit=to_send_cap, max_retries=cfg.max_retries)

            if not contacts:
                logger.info("No pending contacts left in queue. Add more rows to %s.", cfg.contacts_csv)
                return 0

            subject_tpl, body_tpl = load_template(cfg.template_path)
            resume_bytes = None
            if cfg.attach_resume:
                if dry_run and not cfg.resume_path.exists():
                    logger.warning(
                        "[DRY RUN] Resume PDF not found at %s (required before live sending).",
                        cfg.resume_path,
                    )
                else:
                    resume_bytes = load_resume_bytes(cfg)

            if dry_run:
                logger.info(
                    "[DRY RUN] Would send %d email(s) today (quota %d/%d).",
                    len(contacts),
                    sent_today,
                    cfg.daily_limit,
                )
                for idx, contact in enumerate(contacts, start=1):
                    msg = build_message(cfg, contact, subject_tpl, body_tpl, resume_bytes)
                    print("-" * 64)
                    print(f"[DRY RUN {idx}/{len(contacts)}] To: {msg['To']} | Subject: {msg['Subject']}")
                    print("-" * 64)
                    print(msg.get_body(preferencelist=("plain",)).get_content())
                return 0

            sent_in_run = 0
            failed_in_run = 0

            logger.info(
                "Starting LIVE batch: %d contact(s) queued (daily quota %d/%d).",
                len(contacts),
                sent_today,
                cfg.daily_limit,
            )

            try:
                smtp = open_smtp_connection(cfg)
            except smtplib.SMTPAuthenticationError as exc:
                logger.error("Gmail authentication failed (check App Password in .env): %s", exc)
                notify(
                    "AutoReach Auth Error",
                    "Gmail SMTP login failed. Check your App Password in .env.",
                    enabled=cfg.desktop_notifications,
                    urgency="critical",
                )
                return 2
            except Exception as exc:
                logger.error("Could not connect to SMTP server: %s", exc)
                return 1

            try:
                for idx, contact in enumerate(contacts, start=1):
                    msg = build_message(cfg, contact, subject_tpl, body_tpl, resume_bytes)
                    try:
                        smtp.send_message(msg)
                        db.mark_sent(contact.id, contact.email)
                        sent_in_run += 1
                        logger.info(
                            "[%d/%d] Sent -> %s (%s) | Today: %d/%d",
                            idx,
                            len(contacts),
                            contact.email,
                            contact.company,
                            sent_today + sent_in_run,
                            cfg.daily_limit,
                        )
                    except smtplib.SMTPServerDisconnected:
                        logger.warning("SMTP disconnected; reconnecting once for %s...", contact.email)
                        try:
                            smtp = open_smtp_connection(cfg)
                            smtp.send_message(msg)
                            db.mark_sent(contact.id, contact.email)
                            sent_in_run += 1
                            logger.info("[%d/%d] Sent after reconnect -> %s", idx, len(contacts), contact.email)
                        except Exception as retry_exc:
                            failed_in_run += 1
                            st = db.mark_failed(contact.id, contact.email, str(retry_exc), cfg.max_retries)
                            logger.error("Failed (%s) for %s: %s", st, contact.email, retry_exc)
                    except Exception as exc:
                        failed_in_run += 1
                        st = db.mark_failed(contact.id, contact.email, str(exc), cfg.max_retries)
                        logger.error("Failed (%s) for %s: %s", st, contact.email, exc)

                    if idx < len(contacts):
                        delay = random.randint(cfg.min_delay_sec, cfg.max_delay_sec)
                        logger.info("Sleeping %ds before next email (anti-spam jitter)...", delay)
                        time.sleep(delay)
            finally:
                try:
                    smtp.quit()
                except Exception:
                    pass

            summary = (
                f"Sent {sent_in_run}, failed {failed_in_run}. "
                f"Daily total: {sent_today + sent_in_run}/{cfg.daily_limit}."
            )
            logger.info("Batch finished. %s", summary)
            notify("AutoReach Batch Complete", summary, enabled=cfg.desktop_notifications)
            return 0
        finally:
            db.close()


def cmd_daemon(cfg: Config, logger: logging.Logger, force_dry_run: bool = False) -> int:
    logger.info(
        "Starting foreground daemon loop (check every %d min, daily limit=%d). Press Ctrl+C to stop.",
        cfg.daemon_interval_min,
        cfg.daily_limit,
    )
    try:
        while True:
            run_batch(cfg, logger, force_dry_run=force_dry_run)
            time.sleep(cfg.daemon_interval_min * 60)
    except KeyboardInterrupt:
        logger.info("Daemon stopped by user.")
        return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="autoreach",
        description="Automated daily cold-outreach email agent with Fedora systemd support.",
    )
    parser.add_argument("--version", action="version", version=f"AutoReach {__version__}")
    parser.add_argument("-v", "--verbose", action="store_true", help="Enable debug logging")
    parser.add_argument("--env", type=Path, default=None, help="Path to custom .env file")

    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("import", help="Sync contacts.csv into the SQLite queue")
    sub.add_parser("status", help="Show daily quota and queue statistics")
    sub.add_parser("test-smtp", help="Verify Gmail SMTP credentials without sending")
    sub.add_parser("reset-failed", help="Re-queue failed/retry contacts as pending")

    run_p = sub.add_parser("run", help="Sync CSV and send up to the remaining daily quota")
    run_p.add_argument("--dry-run", action="store_true", help="Preview emails without sending")
    run_p.add_argument("--limit", type=int, default=None, help="Override max emails for this run")
    run_p.add_argument("--no-sync", action="store_true", help="Skip auto-importing contacts.csv")

    daemon_p = sub.add_parser("daemon", help="Run continuously in the terminal (alternative to systemd)")
    daemon_p.add_argument("--dry-run", action="store_true", help="Preview emails without sending")

    serve_p = sub.add_parser("serve", help="Run optional local HTTP bridge for the web dashboard")
    serve_p.add_argument("--host", default="127.0.0.1", help="Bind address (default: 127.0.0.1)")
    serve_p.add_argument("--port", type=int, default=8765, help="Port to listen on (default: 8765)")
    serve_p.add_argument("--token", default="", help="Optional Bearer token (or set BRIDGE_TOKEN env)")

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    cfg = Config.load(env_file=args.env)
    logger = setup_logging(cfg.log_path, verbose=args.verbose)

    if args.command == "import":
        return cmd_import(cfg, logger)
    if args.command == "status":
        return cmd_status(cfg, logger)
    if args.command == "test-smtp":
        return cmd_test_smtp(cfg, logger)
    if args.command == "reset-failed":
        return cmd_reset_failed(cfg, logger)
    if args.command == "run":
        return run_batch(
            cfg,
            logger,
            force_dry_run=args.dry_run,
            override_limit=args.limit,
            no_sync=args.no_sync,
        )
    if args.command == "daemon":
        return cmd_daemon(cfg, logger, force_dry_run=args.dry_run)
    if args.command == "serve":
        from .api_bridge import serve_bridge

        return serve_bridge(cfg, logger, run_batch, host=args.host, port=args.port, token=args.token)
    return 1
