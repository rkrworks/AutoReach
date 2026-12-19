#!/usr/bin/env bash
set -euo pipefail

SYSTEMD_USER_DIR="${HOME}/.config/systemd/user"

echo "Stopping and disabling AutoReach systemd timer..."
systemctl --user disable --now autoreach.timer 2>/dev/null || true
systemctl --user stop autoreach.service 2>/dev/null || true

rm -f "${SYSTEMD_USER_DIR}/autoreach.timer" "${SYSTEMD_USER_DIR}/autoreach.service"
systemctl --user daemon-reload

echo "[OK] AutoReach systemd units removed. Your local data/state.db and logs were kept."
