"""Email template rendering and Gmail SMTP dispatch with resume PDF attachment."""

from __future__ import annotations

import smtplib
import ssl
from email.message import EmailMessage
from pathlib import Path

from .config import Config
from .db import Contact


class SafeDict(dict):
    def __missing__(self, key: str) -> str:
        return "{" + key + "}"


def load_template(template_path: Path) -> tuple[str, str]:
    if not template_path.exists():
        raise FileNotFoundError(f"Email template not found: {template_path}")

    raw = template_path.read_text(encoding="utf-8").strip()
    lines = raw.splitlines()
    if not lines or not lines[0].lower().startswith("subject:"):
        raise ValueError(
            "Email template must start with 'Subject: ...' on the first line."
        )

    subject_tpl = lines[0].split(":", 1)[1].strip()
    body_lines = lines[1:]
    while body_lines and not body_lines[0].strip():
        body_lines.pop(0)
    body_tpl = "\n".join(body_lines).strip()
    return subject_tpl, body_tpl


def build_message(
    cfg: Config,
    contact: Contact,
    subject_tpl: str,
    body_tpl: str,
    resume_bytes: bytes | None,
) -> EmailMessage:
    context = SafeDict(
        name=contact.name,
        email=contact.email,
        company=contact.company,
        role=contact.role,
        hook=contact.hook,
        sender_name=cfg.sender_name,
        sender_email=cfg.sender_email,
    )
    subject = subject_tpl.format_map(context)
    body = body_tpl.format_map(context)

    msg = EmailMessage()
    msg["From"] = f"{cfg.sender_name} <{cfg.sender_email}>" if cfg.sender_name else cfg.sender_email
    msg["To"] = contact.email
    msg["Subject"] = subject
    msg.set_content(body)

    if resume_bytes is not None:
        msg.add_attachment(
            resume_bytes,
            maintype="application",
            subtype="pdf",
            filename=cfg.resume_filename,
        )

    return msg


def load_resume_bytes(cfg: Config) -> bytes | None:
    if not cfg.attach_resume:
        return None
    if not cfg.resume_path.exists():
        raise FileNotFoundError(
            f"Resume PDF not found at {cfg.resume_path}. "
            "Place your PDF there or set ATTACH_RESUME=false in .env."
        )
    data = cfg.resume_path.read_bytes()
    if not data:
        raise ValueError(f"Resume file at {cfg.resume_path} is empty.")
    return data


def open_smtp_connection(cfg: Config) -> smtplib.SMTP:
    if not cfg.sender_email or not cfg.app_password:
        raise ValueError(
            "SENDER_EMAIL and GMAIL_APP_PASSWORD must be configured in .env before sending."
        )

    ctx = ssl.create_default_context()
    if cfg.smtp_mode == "starttls":
        server = smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=30)
        server.ehlo()
        server.starttls(context=ctx)
        server.ehlo()
    else:
        server = smtplib.SMTP_SSL(cfg.smtp_host, cfg.smtp_port, timeout=30, context=ctx)

    server.login(cfg.sender_email, cfg.app_password)
    return server
