#!/bin/bash
set -euo pipefail
MODE="${1:-web}"
[ "$MODE" = web ] || [ "$MODE" = full ] || { echo "Usage: deploy/deploy.sh [web|full]"; exit 1; }
cd "$(dirname "$0")/.."
rsync -a --delete \
  --exclude .git/ --exclude tmp/ --exclude .cache/kid.json \
  --exclude 'dump1090-11.1/public_html/data/' --exclude '*.o' \
  --exclude 'dump1090-11.1/dump1090' --exclude 'dump1090-11.1/view1090' \
  ./ homepi:flight_radar/
ssh -t homepi "sudo bash flight_radar/deploy/pi-install.sh $MODE"
