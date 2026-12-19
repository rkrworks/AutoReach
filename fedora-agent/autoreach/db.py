"""SQLite persistence layer for deduplication, daily quota tracking, and retry history."""

from __future__ import annotations

import csv
import re
import sqlite3
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")


@dataclass
class Contact:
    id: int
    name: str
    email: str
    company: str
    role: str
    hook: str
    status: str
    attempts: int
    last_error: str | None
    sent_at: str | None


class StateDB:
    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(str(self.db_path), timeout=30)
        self.conn.row_factory = sqlite3.Row
        self._init_schema()

    def close(self) -> None:
        self.conn.close()

    def _init_schema(self) -> None:
        with self.conn:
            self.conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS contacts (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    company TEXT NOT NULL,
                    role TEXT NOT NULL,
                    hook TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'pending',
                    attempts INTEGER NOT NULL DEFAULT 0,
                    last_error TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    sent_at TEXT
                );

                CREATE TABLE IF NOT EXISTS send_log (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    contact_id INTEGER NOT NULL,
                    email TEXT NOT NULL,
                    sent_date TEXT NOT NULL,
                    sent_at TEXT NOT NULL,
                    status TEXT NOT NULL,
                    error TEXT,
                    FOREIGN KEY(contact_id) REFERENCES contacts(id)
                );

                CREATE INDEX IF NOT EXISTS idx_contacts_status ON contacts(status);
                CREATE INDEX IF NOT EXISTS idx_send_log_date_status ON send_log(sent_date, status);
                """
            )

    @staticmethod
    def _now_iso() -> str:
        return datetime.now().isoformat(timespec="seconds")

    @staticmethod
    def _today_str() -> str:
        return datetime.now().strftime("%Y-%m-%d")

    def import_csv(self, csv_path: Path) -> dict[str, int]:
        if not csv_path.exists():
            raise FileNotFoundError(f"Contacts CSV not found: {csv_path}")

        added = 0
        skipped_duplicate = 0
        skipped_invalid = 0
        now = self._now_iso()

        with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
            reader = csv.DictReader(handle)
            required = {"name", "email", "company", "role", "hook"}
            headers = {h.strip().lower() for h in (reader.fieldnames or [])}
            missing = required - headers
            if missing:
                raise ValueError(
                    f"contacts.csv is missing required columns: {', '.join(sorted(missing))}"
                )

            with self.conn:
                for raw_row in reader:
                    row = {k.strip().lower(): (v or "").strip() for k, v in raw_row.items() if k}
                    email = row.get("email", "").lower()
                    if not email or not EMAIL_RE.match(email):
                        skipped_invalid += 1
                        continue

                    name = row.get("name") or "there"
                    company = row.get("company") or "your team"
                    role = row.get("role") or "Software / AI Intern"
                    hook = row.get("hook") or "what your team is building"

                    cur = self.conn.execute(
                        """
                        INSERT OR IGNORE INTO contacts
                            (name, email, company, role, hook, status, attempts, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, 'pending', 0, ?, ?)
                        """,
                        (name, email, company, role, hook, now, now),
                    )
                    if cur.rowcount == 1:
                        added += 1
                    else:
                        skipped_duplicate += 1

        return {
            "added": added,
            "duplicates": skipped_duplicate,
            "invalid": skipped_invalid,
        }

    def sent_today_count(self) -> int:
        row = self.conn.execute(
            "SELECT COUNT(*) AS cnt FROM send_log WHERE sent_date = ? AND status = 'sent'",
            (self._today_str(),),
        ).fetchone()
        return int(row["cnt"]) if row else 0

    def get_due_contacts(self, limit: int, max_retries: int) -> list[Contact]:
        rows = self.conn.execute(
            """
            SELECT id, name, email, company, role, hook, status, attempts, last_error, sent_at
            FROM contacts
            WHERE status = 'pending'
               OR (status = 'retry' AND attempts < ?)
            ORDER BY
                CASE status WHEN 'pending' THEN 0 ELSE 1 END,
                id ASC
            LIMIT ?
            """,
            (max_retries, limit),
        ).fetchall()
        return [Contact(**dict(r)) for r in rows]

    def mark_sent(self, contact_id: int, email: str) -> None:
        now = self._now_iso()
        today = self._today_str()
        with self.conn:
            self.conn.execute(
                """
                UPDATE contacts
                SET status = 'sent',
                    attempts = attempts + 1,
                    last_error = NULL,
                    sent_at = ?,
                    updated_at = ?
                WHERE id = ?
                """,
                (now, now, contact_id),
            )
            self.conn.execute(
                """
                INSERT INTO send_log (contact_id, email, sent_date, sent_at, status, error)
                VALUES (?, ?, ?, ?, 'sent', NULL)
                """,
                (contact_id, email, today, now),
            )

    def mark_failed(self, contact_id: int, email: str, error: str, max_retries: int) -> str:
        now = self._now_iso()
        today = self._today_str()
        row = self.conn.execute(
            "SELECT attempts FROM contacts WHERE id = ?", (contact_id,)
        ).fetchone()
        next_attempts = (int(row["attempts"]) if row else 0) + 1
        new_status = "failed" if next_attempts >= max_retries else "retry"

        with self.conn:
            self.conn.execute(
                """
                UPDATE contacts
                SET status = ?,
                    attempts = ?,
                    last_error = ?,
                    updated_at = ?
                WHERE id = ?
                """,
                (new_status, next_attempts, error[:500], now, contact_id),
            )
            self.conn.execute(
                """
                INSERT INTO send_log (contact_id, email, sent_date, sent_at, status, error)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (contact_id, email, today, now, new_status, error[:500]),
            )
        return new_status

    def reset_failed(self) -> int:
        now = self._now_iso()
        with self.conn:
            cur = self.conn.execute(
                """
                UPDATE contacts
                SET status = 'pending', attempts = 0, last_error = NULL, updated_at = ?
                WHERE status IN ('failed', 'retry')
                """,
                (now,),
            )
            return cur.rowcount

    def stats(self) -> dict[str, int]:
        counts = {"pending": 0, "retry": 0, "sent": 0, "failed": 0, "total": 0}
        rows = self.conn.execute(
            "SELECT status, COUNT(*) AS cnt FROM contacts GROUP BY status"
        ).fetchall()
        for r in rows:
            st = r["status"]
            c = int(r["cnt"])
            if st in counts:
                counts[st] = c
            counts["total"] += c
        counts["sent_today"] = self.sent_today_count()
        return counts
