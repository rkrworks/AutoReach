#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SYSTEMD_USER_DIR="${HOME}/.config/systemd/user"

echo "=== AutoReach Fedora Installer ==="
echo "Install directory: ${APP_DIR}"

if ! command -v python3 >/dev/null 2>&1; then
    echo "[ERROR] python3 is not installed. Run: sudo dnf install python3"
    exit 1
fi

chmod +x "${APP_DIR}/run.py" "${APP_DIR}/install_fedora.sh" "${APP_DIR}/uninstall_fedora.sh"

mkdir -p "${APP_DIR}/data" "${APP_DIR}/logs" "${SYSTEMD_USER_DIR}"

if [[ ! -f "${APP_DIR}/.env" ]]; then
    cp "${APP_DIR}/.env.example" "${APP_DIR}/.env"
    chmod 600 "${APP_DIR}/.env"
    echo "[OK] Created .env from .env.example (permissions set to 600)."
else
    echo "[OK] Existing .env preserved."
fi

# Generate systemd unit files with absolute path to this folder
sed "s|__INSTALL_DIR__|${APP_DIR}|g" "${APP_DIR}/systemd/autoreach.service" > "${SYSTEMD_USER_DIR}/autoreach.service"
cp "${APP_DIR}/systemd/autoreach.timer" "${SYSTEMD_USER_DIR}/autoreach.timer"

systemctl --user daemon-reload
systemctl --user enable --now autoreach.timer

echo ""
echo "[SUCCESS] AutoReach systemd user timer is installed and active!"
echo ""
echo "Next steps:"
echo "  1. Drop your resume PDF into: ${APP_DIR}/resume.pdf"
echo "  2. Edit ${APP_DIR}/.env with your Gmail App Password"
echo "  3. Add your real leads to ${APP_DIR}/contacts.csv"
echo "  4. Test safely (DRY_RUN is true by default):"
echo "       python3 ${APP_DIR}/run.py test-smtp"
echo "       python3 ${APP_DIR}/run.py run --dry-run"
echo "  5. When ready to send live, set DRY_RUN=false in .env"
echo ""
echo "Useful Fedora commands:"
echo "  systemctl --user list-timers --all | grep autoreach"
echo "  journalctl --user -u autoreach.service -f"
echo "  python3 ${APP_DIR}/run.py status"
echo ""
echo "Optional (run even when logged out of GNOME):"
echo "  sudo loginctl enable-linger \"${USER}\""
