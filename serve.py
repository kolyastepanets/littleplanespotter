#!/usr/bin/env python3
import hmac
import json
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'web'
DUMP1090_HTML = ROOT / 'dump1090-11.1' / 'public_html'
DATA_DIR = Path(os.environ.get('FR_DATA_DIR') or DUMP1090_HTML / 'data').resolve()
RECEIVER_JSON = DATA_DIR / 'receiver.json'
RECEIVER_PRIVATE = {'lat', 'lon'}
MOUNTS = [('/data', DATA_DIR), ('/db', DUMP1090_HTML / 'db')]
KEY_FILE = ROOT / 'aeroapi_key.txt'
FAMILY_FILE = ROOT / 'family_token.txt'
CACHE_FILE = ROOT / '.cache' / 'routes.json'
AIRPORTS = json.loads((ROOT / 'airports.json').read_text(encoding='utf-8'))
UPSTREAM = os.environ.get('FR_UPSTREAM', '').rstrip('/')
HOST = os.environ.get('FR_HOST', '127.0.0.1')
PORT = int(os.environ.get('FR_PORT', 9090))
MONTHLY_LIMIT = int(os.environ.get('AEROAPI_MONTHLY_LIMIT', 900))
TTL_FOUND = 6 * 3600
TTL_MISS = 3600
IDENT_RE = re.compile(r'[A-Z0-9-]{2,10}')

lock = threading.Lock()


def load_cache():
    try:
        return json.loads(CACHE_FILE.read_text())
    except (OSError, ValueError):
        return {'month': '', 'used': 0, 'routes': {}}


cache = load_cache()


def save_cache():
    now = time.time()
    cache['routes'] = {k: v for k, v in cache['routes'].items() if now - v['ts'] < 86400}
    CACHE_FILE.parent.mkdir(exist_ok=True)
    tmp = CACHE_FILE.with_suffix('.tmp')
    tmp.write_text(json.dumps(cache))
    tmp.replace(CACHE_FILE)


def api_key():
    key = os.environ.get('AEROAPI_KEY', '').strip()
    if not key and KEY_FILE.exists():
        key = KEY_FILE.read_text().strip()
    return key


def family_token():
    token = os.environ.get('FR_FAMILY_TOKEN', '').strip()
    if not token and FAMILY_FILE.exists():
        token = FAMILY_FILE.read_text().strip()
    return token


def airport(a):
    if not a:
        return None
    icao = a.get('code_icao') or a.get('code')
    row = AIRPORTS.get(icao) or [None, None, None, None, None, None]
    return {
        'icao_code': icao,
        'iata_code': a.get('code_iata') or row[0],
        'name': a.get('name') or row[1],
        'municipality': a.get('city') or row[2],
        'country_iso_name': row[3],
        'latitude': row[4],
        'longitude': row[5],
    }


def pick_current(flights):
    for f in flights:
        if f.get('actual_off') and not f.get('actual_on'):
            return f
    for f in flights:
        if 0 < (f.get('progress_percent') or 0) < 100:
            return f
    return None


def lookup(ident):
    now = time.time()
    month = time.strftime('%Y-%m')
    with lock:
        if cache['month'] != month:
            cache.update(month=month, used=0)
        hit = cache['routes'].get(ident)
        if hit and now - hit['ts'] < (TTL_FOUND if hit['route'] else TTL_MISS):
            return (200, hit['route']) if hit['route'] else (404, {'error': 'not_found'})
        key = api_key()
        if not key:
            return 503, {'error': 'no_key'}
        if cache['used'] >= MONTHLY_LIMIT:
            return 429, {'error': 'monthly_limit'}
        cache['used'] += 1
        save_cache()

    url = f'https://aeroapi.flightaware.com/aeroapi/flights/{urllib.parse.quote(ident)}?max_pages=1'
    req = urllib.request.Request(url, headers={'x-apikey': key, 'Accept': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            data = json.load(r)
    except urllib.error.HTTPError as e:
        return 502, {'error': f'aeroapi_{e.code}'}
    except (urllib.error.URLError, TimeoutError, ValueError):
        return 502, {'error': 'aeroapi_unreachable'}

    f = pick_current(data.get('flights') or [])
    route = None
    if f and f.get('origin') and f.get('destination'):
        route = {
            'source': 'flightaware',
            'ident': f.get('ident'),
            'operator_icao': f.get('operator_icao'),
            'origin': airport(f['origin']),
            'destination': airport(f['destination']),
            'eta': f.get('estimated_on') or f.get('scheduled_on') or f.get('estimated_in') or f.get('scheduled_in'),
        }
    with lock:
        cache['routes'][ident] = {'ts': now, 'route': route}
        save_cache()
    return (200, route) if route else (404, {'error': 'not_found'})


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB), **kwargs)

    def translate_path(self, path):
        route = urllib.parse.urlsplit(path).path
        for prefix, base in MOUNTS:
            if route == prefix or route.startswith(prefix + '/'):
                self.directory = str(base)
                try:
                    return super().translate_path(path[len(prefix):] or '/')
                finally:
                    self.directory = str(WEB)
        return super().translate_path(path)

    def do_GET(self):
        url = urllib.parse.urlsplit(self.path)
        if url.path == '/kids' or url.path.startswith('/kids/'):
            self.send_response(301)
            self.send_header('Location', '/')
            self.end_headers()
            return
        if url.path in ('/api/route', '/api/status') and not self.is_family():
            return self.reply(403, {'error': 'family_only'})
        if url.path == '/api/route':
            ident = (urllib.parse.parse_qs(url.query).get('ident') or [''])[0].strip().upper()
            if not IDENT_RE.fullmatch(ident):
                return self.reply(400, {'error': 'bad_ident'})
            return self.reply(*lookup(ident))
        if UPSTREAM and url.path.startswith('/data/'):
            return self.proxy(UPSTREAM + url.path)
        if Path(self.translate_path(self.path)).resolve() == RECEIVER_JSON:
            return self.public_receiver()
        if url.path == '/api/status':
            return self.reply(200, {'key': bool(api_key()), 'month': cache['month'], 'used': cache['used'], 'limit': MONTHLY_LIMIT})
        return super().do_GET()

    def do_HEAD(self):
        if Path(self.translate_path(self.path)).resolve() == RECEIVER_JSON:
            return self.reply(405, {'error': 'method_not_allowed'})
        return super().do_HEAD()

    def is_family(self):
        token = family_token()
        given = self.headers.get('X-Family-Token', '')
        return bool(token) and hmac.compare_digest(given.encode(), token.encode())

    def end_headers(self):
        if not self.__dict__.pop('cache_header_sent', False):
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def proxy(self, target):
        try:
            with urllib.request.urlopen(target, timeout=5) as r:
                body = r.read()
                ctype = r.headers.get('Content-Type', 'application/json')
        except urllib.error.HTTPError as e:
            return self.reply(e.code, {'error': 'upstream'})
        except (urllib.error.URLError, TimeoutError):
            return self.reply(502, {'error': 'upstream_unreachable'})
        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def public_receiver(self):
        try:
            data = json.loads(RECEIVER_JSON.read_text())
        except (OSError, ValueError):
            return self.reply(404, {'error': 'not_found'})
        return self.reply(200, {k: v for k, v in data.items() if k not in RECEIVER_PRIVATE})

    def list_directory(self, path):
        self.send_error(404)
        return None

    def reply(self, code, body):
        data = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.cache_header_sent = True
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, fmt, *args):
        if not self.path.startswith('/data/'):
            super().log_message(fmt, *args)


if __name__ == '__main__':
    print(f'Radar: http://{HOST}:{PORT}/   data: {UPSTREAM or DATA_DIR}   AeroAPI key: {"yes" if api_key() else "no"}', flush=True)
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
