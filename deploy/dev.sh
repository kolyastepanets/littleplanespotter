#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
ssh -N -o ExitOnForwardFailure=yes -L 9091:localhost:9090 homepi &
TUNNEL=$!
trap 'kill $TUNNEL 2>/dev/null' EXIT
sleep 2
echo "Open http://localhost:9090  (live planes from homepi, code from this folder). Ctrl+C to stop."
FR_UPSTREAM=http://localhost:9091 FR_PORT=9090 python3 -B serve.py
