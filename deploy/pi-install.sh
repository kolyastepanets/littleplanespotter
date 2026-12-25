#!/bin/bash
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run with sudo"; exit 1; }
SRC="/home/${SUDO_USER:-mykola}/flight_radar"
DST=/home/flightradar/flight_radar
[ -f "$SRC/serve.py" ] || { echo "No $SRC/serve.py, run rsync from the Mac first"; exit 1; }
MODE="${1:-full}"
id flightradar >/dev/null || { echo "No user flightradar, run pi-setup.sh first"; exit 1; }

echo "== copy code to $DST"
install -d -o flightradar -g flightradar -m 750 "$DST" "$DST/.cache"
rsync -a --delete --exclude .cache --exclude family_token.txt --exclude 'dump1090-11.1/public_html/data/' \
  --exclude 'dump1090-11.1/dump1090' --exclude 'dump1090-11.1/view1090' --exclude '*.o' "$SRC"/ "$DST"/
[ -f "$DST/.cache/routes.json" ] || { [ -f "$SRC/.cache/routes.json" ] && cp "$SRC/.cache/routes.json" "$DST/.cache/"; } || true
[ -s "$DST/family_token.txt" ] || python3 -c 'import secrets; print(secrets.token_urlsafe(24))' > "$DST/family_token.txt"
chown -R flightradar:flightradar "$DST"
chmod 600 "$DST/aeroapi_key.txt" "$DST/family_token.txt"
chmod 600 "$SRC/aeroapi_key.txt"

if [ "$MODE" = web ]; then
  systemctl restart flightradar-web
  sleep 2
  echo "== web restarted: $(systemctl is-active flightradar-web)"
  echo "aircraft.json: $(curl -s localhost:9090/data/aircraft.json | head -c 120)"
  echo "receiver.json: $(curl -s localhost:9090/data/receiver.json)"
  exit 0
fi

echo "== build dump1090"
sed -i 's/ -Werror / /' "$DST/dump1090-11.1/Makefile"
chown flightradar:flightradar "$DST/dump1090-11.1/Makefile"
sudo -u flightradar make -s -C "$DST/dump1090-11.1" clean
sudo -u flightradar make -s -C "$DST/dump1090-11.1" -j4 DUMP1090_VERSION=11.1 RTLSDR=yes BLADERF=no HACKRF=no LIMESDR=no SOAPYSDR=no
"$DST/dump1090-11.1/dump1090" --help 2>&1 | head -1

echo "== systemd"
install -d -m 755 /etc/flightradar
install -m 644 "$SRC/deploy/receiver.env" /etc/flightradar/receiver.env
install -m 644 "$SRC/deploy/flightradar-dump1090.service" "$SRC/deploy/flightradar-web.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable -q flightradar-dump1090 flightradar-web
systemctl restart flightradar-dump1090 flightradar-web
sleep 10

echo "== status"
systemctl is-active flightradar-dump1090 flightradar-web || true
journalctl -u flightradar-dump1090 -n 15 --no-pager
journalctl -u flightradar-web -n 5 --no-pager
echo "== checks"
echo "aircraft.json: $(curl -s localhost:9090/data/aircraft.json | head -c 300)"
echo
echo "receiver.json (HTTP): $(curl -s localhost:9090/data/receiver.json)"
echo "receiver.json (file): $(cat /run/flightradar/receiver.json 2>/dev/null)"
echo "skyaware: $(curl -s -o /dev/null -w '%{http_code}' localhost:9090/skyaware/)"
echo "route without token: $(curl -s -o /dev/null -w '%{http_code}' 'localhost:9090/api/route?ident=BAW1')"
echo "listening: $(ss -ltn 'sport = :9090' | tail -n +2)"
echo "== family link (keep it private): https://<your-domain>/#family=$(cat "$DST/family_token.txt")"
