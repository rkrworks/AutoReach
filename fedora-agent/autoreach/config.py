"""Configuration loader using pure Python standard library (zero external dependencies)."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


def parse_env_file(env_path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not env_path.exists():
        return values

    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in ("'", '"'):
            val = val[1:-1]
        values[key] = val
    return values


def _as_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")


def _as_int(value: str | None, default: int) -> int:
    if value is None or not value.strip():
        return default
    return int(value.strip())


@dataclass(frozen=True)
class Config:
    base_dir: Path
    sender_name: str
    sender_email: str
    app_password: str
    smtp_host: str
    smtp_port: int
    smtp_mode: str  # "ssl" or "starttls"
    daily_limit: int
    batch_size: int
    min_delay_sec: int
    max_delay_sec: int
    max_retries: int
    dry_run: bool
    attach_resume: bool
    resume_path: Path
    resume_filename: str
    contacts_csv: Path
    template_path: Path
    db_path: Path
    log_path: Path
    lock_path: Path
    desktop_notifications: bool
    daemon_interval_min: int

    @classmethod
    def load(cls, base_dir: Path | None = None, env_file: Path | None = None) -> "Config":
        root = (base_dir or Path(__file__).resolve().parent.parent).resolve()
        env_path = env_file or (root / ".env")
        file_env = parse_env_file(env_path)

        def get(key: str, default: str = "") -> str:
            return os.environ.get(key, file_env.get(key, default))

        def resolve_path(raw: str, default_rel: str) -> Path:
            p = Path(raw.strip() if raw.strip() else default_rel)
            return p if p.is_absolute() else (root / p)

        min_delay = max(0, _as_int(get("MIN_DELAY_SEC", "90"), 90))
        max_delay = max(min_delay, _as_int(get("MAX_DELAY_SEC", "180"), 180))

        return cls(
            base_dir=root,
            sender_name=get("SENDER_NAME", "Kaushik Ram Ravuru").strip(),
            sender_email=get("SENDER_EMAIL", "").strip(),
            app_password=get("GMAIL_APP_PASSWORD", "").replace(" ", "").strip(),
            smtp_host=get("SMTP_HOST", "smtp.gmail.com").strip(),
            smtp_port=_as_int(get("SMTP_PORT", "465"), 465),
            smtp_mode=get("SMTP_MODE", "ssl").strip().lower(),
            daily_limit=max(1, _as_int(get("DAILY_LIMIT", "10"), 10)),
            batch_size=max(1, _as_int(get("BATCH_SIZE", "10"), 10)),
            min_delay_sec=min_delay,
            max_delay_sec=max_delay,
            max_retries=max(1, _as_int(get("MAX_RETRIES", "3"), 3)),
            dry_run=_as_bool(get("DRY_RUN", "true"), True),
            attach_resume=_as_bool(get("ATTACH_RESUME", "true"), True),
            resume_path=resolve_path(get("RESUME_PATH", "resume.pdf"), "resume.pdf"),
            resume_filename=get("RESUME_FILENAME", "Kaushik_Ram_Ravuru_Resume.pdf").strip(),
            contacts_csv=resolve_path(get("CONTACTS_CSV", "contacts.csv"), "contacts.csv"),
            template_path=resolve_path(
                get("TEMPLATE_PATH", "templates/email_template.txt"),
                "templates/email_template.txt",
            ),
            db_path=resolve_path(get("DB_PATH", "data/state.db"), "data/state.db"),
            log_path=resolve_path(get("LOG_PATH", "logs/autoreach.log"), "logs/autoreach.log"),
            lock_path=resolve_path(get("LOCK_PATH", "data/autoreach.lock"), "data/autoreach.lock"),
            desktop_notifications=_as_bool(get("DESKTOP_NOTIFICATIONS", "true"), True),
            daemon_interval_min=max(1, _as_int(get("DAEMON_INTERVAL_MIN", "60"), 60)),
        )
