"""Thin optional local HTTP bridge (stdlib only) exposing AutoReach SQLite & dispatch."""

from __future__ import annotations

import json
import logging
import os
import threading
from datetime import datetime
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
from urllib.parse import parse_qs, urlparse

from .config import Config
from .db import EMAIL_RE, StateDB
from .mailer import load_template

_DISPATCH_LOCK = threading.Lock()


def _now_iso() -> str:
    return datetime.now().isoformat(timespec="seconds")


def _row_to_lead(row: Any) -> dict[str, Any]:
    return {
        "id": str(row["id"]),
        "name": row["name"],
        "email": row["email"],
        "company": row["company"],
        "role": row["role"],
        "hook": row["hook"],
        "status": row["status"],
        "attempts": int(row["attempts"]),
        "lastError": row["last_error"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
        "sentAt": row["sent_at"],
    }


def _row_to_log(row: Any) -> dict[str, Any]:
    return {
        "id": str(row["id"]),
        "leadId": str(row["contact_id"]),
        "email": row["email"],
        "sentDate": row["sent_date"],
        "sentAt": row["sent_at"],
        "status": row["status"],
        "error": row["error"],
    }


def _stats_payload(db: StateDB, cfg: Config) -> dict[str, Any]:
    s = db.stats()
    return {
        "pending": s["pending"],
        "retry": s["retry"],
        "sent": s["sent"],
        "failed": s["failed"],
        "total": s["total"],
        "sentToday": s["sent_today"],
        "dailyLimit": cfg.daily_limit,
        "remainingToday": max(0, cfg.daily_limit - s["sent_today"]),
        "dryRun": cfg.dry_run,
    }


def _make_handler(cfg: Config, logger: logging.Logger, token: str, run_batch_fn: Any):
    class BridgeHandler(BaseHTTPRequestHandler):
        def log_message(self, fmt: str, *args: Any) -> None:
            logger.debug("bridge %s - %s", self.address_string(), fmt % args)

        def _cors(self) -> None:
            origin = self.headers.get("Origin", "*")
            allowed = origin if origin.startswith(("http://localhost:", "http://127.0.0.1:")) else "*"
            self.send_header("Access-Control-Allow-Origin", allowed)
            self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

        def _send_json(self, code: int, payload: dict[str, Any]) -> None:
            raw = json.dumps(payload).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self._cors()
            self.end_headers()
            self.wfile.write(raw)

        def _authorized(self) -> bool:
            if not token:
                return True
            auth = self.headers.get("Authorization", "")
            return auth == f"Bearer {token}"

        def _read_json(self) -> dict[str, Any]:
            length = int(self.headers.get("Content-Length", "0") or 0)
            if length <= 0:
                return {}
            if length > 2_000_000:
                raise ValueError("Payload too large")
            return json.loads(self.rfile.read(length).decode("utf-8"))

        def do_OPTIONS(self) -> None:
            self.send_response(HTTPStatus.NO_CONTENT)
            self._cors()
            self.end_headers()

        def do_GET(self) -> None:
            parsed = urlparse(self.path)
            path = parsed.path.rstrip("/") or "/"
            if path == "/health":
                db = StateDB(cfg.db_path)
                try:
                    return self._send_json(200, {"ok": True, "mode": "fedora-bridge", "stats": _stats_payload(db, cfg)})
                finally:
                    db.close()
            if not self._authorized():
                return self._send_json(401, {"error": "Unauthorized"})

            if path == "/api/leads":
                db = StateDB(cfg.db_path)
                try:
                    rows = db.conn.execute("SELECT * FROM contacts ORDER BY id DESC").fetchall()
                    return self._send_json(200, {"leads": [_row_to_lead(r) for r in rows], "stats": _stats_payload(db, cfg)})
                finally:
                    db.close()

            if path == "/api/logs":
                db = StateDB(cfg.db_path)
                try:
                    rows = db.conn.execute("SELECT * FROM send_log ORDER BY id DESC LIMIT 100").fetchall()
                    return self._send_json(200, {"logs": [_row_to_log(r) for r in rows], "stats": _stats_payload(db, cfg)})
                finally:
                    db.close()

            if path == "/api/template":
                subject, body = load_template(cfg.template_path)
                return self._send_json(
                    200,
                    {
                        "subject": subject,
                        "body": body,
                        "settings": {
                            "dailyLimit": cfg.daily_limit,
                            "batchSize": cfg.batch_size,
                            "minDelaySec": cfg.min_delay_sec,
                            "maxDelaySec": cfg.max_delay_sec,
                            "attachResume": cfg.attach_resume,
                            "dryRun": cfg.dry_run,
                        },
                    },
                )

            self._send_json(404, {"error": "Not found"})

        def do_POST(self) -> None:
            if not self._authorized():
                return self._send_json(401, {"error": "Unauthorized"})
            path = urlparse(self.path).path.rstrip("/")
            try:
                body = self._read_json()
            except Exception as exc:
                return self._send_json(400, {"error": f"Invalid JSON: {exc}"})

            if path == "/api/leads":
                items = body.get("leads") if isinstance(body.get("leads"), list) else [body]
                db = StateDB(cfg.db_path)
                added = duplicates = invalid = 0
                now = _now_iso()
                try:
                    with db.conn:
                        for item in items:
                            email = str(item.get("email", "")).strip().lower()
                            if not email or not EMAIL_RE.match(email):
                                invalid += 1
                                continue
                            cur = db.conn.execute(
                                """
                                INSERT OR IGNORE INTO contacts
                                    (name, email, company, role, hook, status, attempts, created_at, updated_at)
                                VALUES (?, ?, ?, ?, ?, 'pending', 0, ?, ?)
                                """,
                                (
                                    str(item.get("name") or "there").strip(),
                                    email,
                                    str(item.get("company") or "your team").strip(),
                                    str(item.get("role") or "Software / AI Intern").strip(),
                                    str(item.get("hook") or "what your team is building").strip(),
                                    now,
                                    now,
                                ),
                            )
                            if cur.rowcount == 1:
                                added += 1
                            else:
                                duplicates += 1
                    rows = db.conn.execute("SELECT * FROM contacts ORDER BY id DESC").fetchall()
                    return self._send_json(
                        200,
                        {"added": added, "duplicates": duplicates, "invalid": invalid, "leads": [_row_to_lead(r) for r in rows], "stats": _stats_payload(db, cfg)},
                    )
                finally:
                    db.close()

            if path == "/api/dispatch":
                if not _DISPATCH_LOCK.acquire(blocking=False):
                    return self._send_json(409, {"error": "A dispatch run is already in progress."})
                try:
                    dry_run = bool(body.get("dryRun", True))
                    limit = body.get("limit")
                    override_limit = int(limit) if limit is not None else None
                    code = run_batch_fn(cfg, logger, force_dry_run=dry_run, override_limit=override_limit, no_sync=True)
                    db = StateDB(cfg.db_path)
                    try:
                        logs = db.conn.execute("SELECT * FROM send_log ORDER BY id DESC LIMIT 50").fetchall()
                        return self._send_json(
                            200,
                            {"exitCode": code, "dryRun": dry_run, "stats": _stats_payload(db, cfg), "logs": [_row_to_log(r) for r in logs]},
                        )
                    finally:
                        db.close()
                finally:
                    _DISPATCH_LOCK.release()

            self._send_json(404, {"error": "Not found"})

        def do_PATCH(self) -> None:
            if not self._authorized():
                return self._send_json(401, {"error": "Unauthorized"})
            if urlparse(self.path).path.rstrip("/") != "/api/leads":
                return self._send_json(404, {"error": "Not found"})
            try:
                body = self._read_json()
            except Exception as exc:
                return self._send_json(400, {"error": f"Invalid JSON: {exc}"})
            lead_id = body.get("id")
            if not lead_id:
                return self._send_json(400, {"error": "Missing lead id"})
            allowed = {"name": "name", "email": "email", "company": "company", "role": "role", "hook": "hook", "status": "status"}
            sets: list[str] = ["updated_at = ?"]
            vals: list[Any] = [_now_iso()]
            for key, col in allowed.items():
                if key in body and body[key] is not None:
                    sets.append(f"{col} = ?")
                    vals.append(str(body[key]).strip())
            vals.append(str(lead_id))
            db = StateDB(cfg.db_path)
            try:
                with db.conn:
                    cur = db.conn.execute(f"UPDATE contacts SET {', '.join(sets)} WHERE id = ?", vals)
                if cur.rowcount == 0:
                    return self._send_json(404, {"error": "Lead not found"})
                row = db.conn.execute("SELECT * FROM contacts WHERE id = ?", (str(lead_id),)).fetchone()
                return self._send_json(200, {"lead": _row_to_lead(row), "stats": _stats_payload(db, cfg)})
            finally:
                db.close()

        def do_PUT(self) -> None:
            if not self._authorized():
                return self._send_json(401, {"error": "Unauthorized"})
            if urlparse(self.path).path.rstrip("/") != "/api/template":
                return self._send_json(404, {"error": "Not found"})
            try:
                body = self._read_json()
                subject = str(body.get("subject", "")).strip()
                text = str(body.get("body", "")).strip()
                if not subject or not text:
                    return self._send_json(400, {"error": "Subject and body are required"})
                cfg.template_path.parent.mkdir(parents=True, exist_ok=True)
                cfg.template_path.write_text(f"Subject: {subject}\n\n{text}\n", encoding="utf-8")
                return self._send_json(200, {"ok": True, "subject": subject, "body": text})
            except Exception as exc:
                return self._send_json(400, {"error": str(exc)})

        def do_DELETE(self) -> None:
            if not self._authorized():
                return self._send_json(401, {"error": "Unauthorized"})
            parsed = urlparse(self.path)
            if parsed.path.rstrip("/") != "/api/leads":
                return self._send_json(404, {"error": "Not found"})
            lead_id = (parse_qs(parsed.query).get("id") or [""])[0]
            if not lead_id:
                return self._send_json(400, {"error": "Missing id query param"})
            db = StateDB(cfg.db_path)
            try:
                with db.conn:
                    db.conn.execute("DELETE FROM send_log WHERE contact_id = ?", (lead_id,))
                    cur = db.conn.execute("DELETE FROM contacts WHERE id = ?", (lead_id,))
                if cur.rowcount == 0:
                    return self._send_json(404, {"error": "Lead not found"})
                return self._send_json(200, {"ok": True, "stats": _stats_payload(db, cfg)})
            finally:
                db.close()

    return BridgeHandler


def serve_bridge(cfg: Config, logger: logging.Logger, run_batch_fn: Any, host: str = "127.0.0.1", port: int = 8765, token: str = "") -> int:
    auth_token = token or os.environ.get("BRIDGE_TOKEN", "")
    handler = _make_handler(cfg, logger, auth_token, run_batch_fn)
    server = ThreadingHTTPServer((host, port), handler)
    logger.info("AutoReach local HTTP bridge listening on http://%s:%d (auth=%s)", host, port, "on" if auth_token else "off")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        logger.info("Bridge stopped by user.")
    finally:
        server.server_close()
    return 0
