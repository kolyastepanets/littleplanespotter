#!/bin/bash
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run with sudo"; exit 1; }

VER=1.0.57-1
DEB="fr24feed_${VER}_arm64.deb"
SHA=67ab7c998a4675de572ff759f80b43e8ca0b22cf1985c19a8b09ad101584963a
INI=/etc/fr24feed.ini

echo "== dump1090 beast output"
ss -ltn 'sport = :30005' | grep -q '127.0.0.1:30005' || { echo "!! dump1090 is not listening on 127.0.0.1:30005, run deploy/deploy.sh full first"; exit 1; }
echo "ok: 127.0.0.1:30005"

echo "== install fr24feed $VER"
if ! dpkg -s fr24feed >/dev/null 2>&1; then
  cd /tmp
  curl -fsSL -o "$DEB" "https://repo-feed.flightradar24.com/rpi_binaries/$DEB"
  echo "$SHA  $DEB" | sha256sum -c -
  apt-get install -y -qq "./$DEB"
  rm -f "$DEB"
fi
systemctl stop fr24feed 2>/dev/null || true

set_kv() {
  if grep -q "^$1=" "$INI"; then sed -i "s|^$1=.*|$1=\"$2\"|" "$INI"; else echo "$1=\"$2\"" >> "$INI"; fi
}
set_kv receiver beast-tcp
set_kv host 127.0.0.1:30005

if ! grep -q '^fr24key=' "$INI"; then
  echo "== signup"
  echo "Type your email by hand (no paste, no spaces), then exact antenna latitude/longitude and altitude. If asked for a receiver type, pick 'ModeS Beast (TCP)' with 127.0.0.1:30005."
  SIGNUP_USER="${SUDO_USER:-mykola}"
  TMPINI=$(sudo -u "$SIGNUP_USER" mktemp /tmp/fr24-signup.XXXXXX.ini)
  sudo -u "$SIGNUP_USER" fr24feed --signup --adsb --config-file="$TMPINI" || true
  KEY=$(grep -E '^fr24key=' "$TMPINI" | head -1 | cut -d'"' -f2 || true)
  rm -f "$TMPINI"
  [ -n "$KEY" ] || { echo "!! signup did not produce a sharing key"; exit 1; }
  set_kv fr24key "$KEY"
fi

echo "== config"
set_kv receiver beast-tcp
set_kv host 127.0.0.1:30005
set_kv bs no
set_kv raw no
set_kv mlat yes
set_kv mlat-without-gps yes
set_kv bind-interface 127.0.0.1
chown root:fr24 "$INI"
chmod 640 "$INI"
grep -v '^fr24key=' "$INI"

echo "== hardening"
sed -i 's|^\([0-9*]\)|# \1|' /etc/cron.d/fr24feed_updater
sed -i 's|^SUBSYSTEMS|# SUBSYSTEMS|' /etc/udev/rules.d/rtl-sdr.rules
udevadm control --reload-rules
udevadm trigger --subsystem-match=usb --attr-match=idVendor=0bda
chmod u-s "$(command -v ping)" 2>/dev/null || true
install -d -m 755 /etc/systemd/system/fr24feed.service.d
cat > /etc/systemd/system/fr24feed.service.d/override.conf <<'EOF'
[Service]
ExecStartPre=
ExecStartPre=/usr/bin/fr24feed --validate-config --config-file=/etc/fr24feed.ini
RuntimeDirectory=fr24feed
LogsDirectory=fr24feed
ProtectSystem=full
ProtectHome=yes
PrivateTmp=yes
EOF
cat > /usr/local/sbin/fr24-ui-firewall.sh <<'EOF'
#!/bin/bash
for ipt in iptables ip6tables; do
  command -v "$ipt" >/dev/null || continue
  "$ipt" -N FR24UI 2>/dev/null || "$ipt" -F FR24UI
  "$ipt" -A FR24UI -i lo -j RETURN
  "$ipt" -A FR24UI -j DROP
  "$ipt" -C INPUT -p tcp --dport 8754 -j FR24UI 2>/dev/null || "$ipt" -I INPUT -p tcp --dport 8754 -j FR24UI
done
EOF
chmod 755 /usr/local/sbin/fr24-ui-firewall.sh
cat > /etc/systemd/system/fr24-ui-firewall.service <<'EOF'
[Unit]
Description=Allow fr24feed web UI (8754) from localhost only
Before=fr24feed.service
After=network-pre.target

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/usr/local/sbin/fr24-ui-firewall.sh

[Install]
WantedBy=multi-user.target
EOF
command -v iptables >/dev/null || echo "!! iptables not found, port 8754 stays open to the home network"
systemctl daemon-reload
systemctl enable -q --now fr24-ui-firewall
systemctl restart fr24-ui-firewall
iptables -S FR24UI 2>/dev/null || true
systemctl enable -q fr24feed
systemctl restart fr24feed
sleep 20

echo "== status"
echo "fr24feed: $(systemctl is-active fr24feed)"
fr24feed-status 2>/dev/null | grep -vi 'key' || true
journalctl -u fr24feed -n 25 --no-pager | grep -iE 'connected|mlat|error|fail|feed|beast' | tail -12 || true
echo "== listening sockets"
ss -tulpn | grep -E 'fr24feed|dump1090' || true
echo "== receiver device"
ls -l /dev/bus/usb/*/* | grep plugdev || true
echo "== dump1090 still owns the receiver"
pgrep -a dump1090
echo "== done"
