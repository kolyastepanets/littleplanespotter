#!/bin/bash
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run with sudo"; exit 1; }

echo "== install cloudflared"
mkdir -p --mode=0755 /usr/share/keyrings
curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg -o /usr/share/keyrings/cloudflare-main.gpg
echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' > /etc/apt/sources.list.d/cloudflared.list
apt-get update -qq
apt-get install -y -qq cloudflared
cloudflared --version

echo "== tunnel service"
if systemctl is-active -q cloudflared; then
  echo "cloudflared service is already running"
else
  read -rsp "Paste the token (or the whole 'cloudflared service install ...' line), input is hidden, then Enter: " TOKEN
  echo
  TOKEN="${TOKEN##* }"
  [ -n "$TOKEN" ] || { echo "Empty token"; exit 1; }
  cloudflared service install "$TOKEN"
fi
sleep 8
echo "cloudflared: $(systemctl is-active cloudflared)"
journalctl -u cloudflared -n 30 --no-pager | grep -iE 'registered tunnel connection|error|failed' | tail -6 || true
