"""Optional Fedora/GNOME desktop notifications using notify-send."""

from __future__ import annotations

import shutil
import subprocess


def notify(title: str, message: str, enabled: bool = True, urgency: str = "normal") -> None:
    if not enabled:
        return
    binary = shutil.which("notify-send")
    if not binary:
        return
    try:
        subprocess.run(
            [binary, "-u", urgency, "-a", "AutoReach", title, message],
            check=False,
            timeout=5,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    except Exception:
        # Desktop notifications are best-effort (e.g. headless SSH sessions won't have DBus).
        pass
