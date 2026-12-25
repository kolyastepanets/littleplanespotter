# Little Plane Spotter

**Live: [littleplanespotter.com](https://littleplanespotter.com)**

A flight radar for young plane spotters. A home ADS-B antenna picks up
the planes flying over London and shows them on a big, friendly map.

## What kids can do

- Watch live planes from your own receiver. Each plane has a colour
  ("the red plane") and an icon size that matches the aircraft type.
- Tap a plane to see its photo, airline, type, route with flags, height,
  speed and distance from you, with simple comparisons ("higher than
  Mount Everest", "8 times faster than a car").
- 🔊 Hear the plane described aloud (Web Speech API).
- 🎠 Tour mode: the map shows the planes one by one.
- 🛂 Travel passport: a stamp for each new country.
- 🎯 Daily missions, ⭐ stars and ranks.
- 🗼 Control tower: planes on approach to Heathrow.
- 🏆 Antenna records: furthest, highest, fastest and slowest plane,
  most planes at once.
- 👨‍👩‍👧 How many people are in the sky right now.
- 🧑‍✈️ "Fly this plane!": a cockpit view with instruments, and real
  Heathrow landing videos timed to the plane's touchdown.
- 🗺️ The whole route of a plane on the map.
- 🎅 On 24 December, Santa flies over London and on to Kyiv. Tap him
  to make it snow.

Progress and the visitor's location stay in the browser (localStorage).
Progress can be exported to a file and imported back.

## How it works

- `dump1090-11.1/` — dump1090-fa 11.1. Decodes ADS-B from an RTL-SDR
  dongle and writes JSON.
- `serve.py` — web server, Python standard library only. Serves `web/`,
  the dump1090 JSON at `/data` (receiver coordinates removed), the
  aircraft database at `/db`, and `/api/route`: an optional FlightAware
  AeroAPI proxy that answers only requests with the family token.
- `web/` — plain HTML, CSS and JavaScript, no build step. Map: Leaflet
  and OpenStreetMap. Aircraft and route data: adsbdb.com. Photos:
  airport-data.com.

## Run locally

    python3 serve.py        # http://127.0.0.1:9090

| Variable | Default | Purpose |
|---|---|---|
| `FR_DATA_DIR` | `dump1090-11.1/public_html/data` | dump1090 JSON folder |
| `FR_UPSTREAM` | — | take `/data` from another server instead |
| `FR_HOST`, `FR_PORT` | `127.0.0.1`, `9090` | listen address |
| `AEROAPI_KEY` or `aeroapi_key.txt` | — | FlightAware routes (optional) |
| `AEROAPI_MONTHLY_LIMIT` | `900` | AeroAPI requests per month |
| `FR_FAMILY_TOKEN` or `family_token.txt` | — | token for `/api/route` |

## Raspberry Pi

1. `deploy/pi-setup.sh` — packages, RTL-SDR driver, udev rule,
   `flightradar` user.
2. Put the antenna position in `deploy/receiver.env`
   (`RECEIVER_LAT=`, `RECEIVER_LON=`). The file is in `.gitignore`.
3. `deploy/deploy.sh full` — copies the code to the ssh host `homepi`,
   builds dump1090 and installs the systemd units.
   `deploy/deploy.sh` (web mode) copies the code and restarts the web
   server only.
4. Optional: `deploy/pi-cloudflared.sh` (public site through a
   Cloudflare Tunnel), `deploy/pi-fr24.sh` (Flightradar24 feeder).

## License

`dump1090-11.1/` is GPL, see `dump1090-11.1/LICENSE`.
