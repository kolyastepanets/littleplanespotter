'use strict';

const RANKS = [
  [0, 'Junior Spotter', '🐣'],
  [10, 'Sky Watcher', '🔭'],
  [25, 'Navigator', '🧭'],
  [50, 'First Officer', '🧑‍✈️'],
  [100, 'Captain', '👨‍✈️'],
  [200, 'Chief Controller', '🗼'],
];
const CONTINENTS = {
  EU: ['Europe', 44], AS: ['Asia', 48], AF: ['Africa', 54], NA: ['North America', 23], SA: ['South America', 12], OC: ['Oceania', 14],
};
const SEATS = {
  A318: 110, A319: 140, A320: 180, A321: 210, A19N: 140, A20N: 186, A21N: 220, BCS1: 110, BCS3: 140,
  A332: 250, A333: 290, A338: 260, A339: 290, A343: 270, A346: 320, A359: 320, A35K: 370, A388: 500,
  B737: 140, B738: 186, B739: 190, B38M: 186, B39M: 200, B752: 200, B763: 250, B764: 250,
  B772: 300, B773: 360, B77L: 300, B77W: 360, B779: 400, B788: 240, B789: 290, B78X: 320, B744: 400, B748: 410,
  E170: 72, E175: 76, E75L: 76, E190: 100, E195: 120, E290: 110, E295: 132, CRJ9: 90, CRJ7: 70,
  DH8D: 78, AT72: 70, AT75: 70, AT76: 70, AT45: 48, AT46: 48, SB20: 50, SF34: 34,
};
const CARGO_PREFIX = new Set([
  'UPS', 'FDX', 'GTI', 'CLX', 'BOX', 'ABW', 'CKS', 'SQC', 'CAO', 'MPH', 'DHK', 'BCS', 'DHX', 'TAY', 'ABR', 'NCA',
  'AJT', 'LCO', 'ICV', 'GSS', 'KYE', 'WGN', 'SRR', 'GEC', 'ADB', 'CKK', 'CSS', 'AHK', 'EXV', 'VDA', 'QAJ', 'NPT',
]);
const CARTOON_MIN = 10;

const kid = { state: null, ready: null, startedAt: performance.now() };
const defaultState = () => ({
  v: 1, stars: 0, passport: {}, quests: null, records: {}, atc: { games: 0, perfect: 0 }, today: { date: '', hexes: [] }, totalUnique: 0,
});
const todayKey = () => new Date().toLocaleDateString('sv');

kid.ready = Promise.resolve().then(() => {
  const s = store.get('kid-state');
  kid.state = Object.assign(defaultState(), s?.v ? s : {});
  renderHud();
});

function saveKid() {
  store.set('kid-state', kid.state);
}

function exportProgress() {
  const blob = new Blob([JSON.stringify(kid.state)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `plane-spotter-progress-${todayKey()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function importProgress(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let s = null;
    try { s = JSON.parse(reader.result); } catch {}
    if (!s || typeof s !== 'object' || s.v !== 1 || typeof s.stars !== 'number') {
      toast({ emoji: '⚠️', title: 'This file is not a Plane Spotter progress file', speak: false });
      return;
    }
    const countries = Object.keys(s.passport || {}).length;
    if (!confirm(`Load progress with ${s.stars} stars and ${countries} countries? It will replace the progress on this device.`)) return;
    kid.state = Object.assign(defaultState(), s);
    saveKid();
    lastHud = '';
    renderHud();
    emit('progress:loaded');
    toast({ emoji: '📂', title: 'Progress loaded!', text: `${s.stars} stars · ${countries} countries`, big: true, speak: false });
  };
  reader.readAsText(file);
}

const warmedUp = () => performance.now() - kid.startedAt > 20000;
const rankOf = stars => RANKS.filter(([min]) => stars >= min).pop();
const nextRank = stars => RANKS.find(([min]) => stars < min);

function addStars(n, reason) {
  if (!kid.state || n <= 0) return;
  const before = rankOf(kid.state.stars);
  kid.state.stars += n;
  saveKid();
  renderHud();
  const after = rankOf(kid.state.stars);
  if (after !== before) {
    toast({ emoji: after[2], title: `New rank: ${after[1]}!`, text: `You have ${kid.state.stars} ⭐ now`, big: true, speak: `Congratulations! Your new rank is ${after[1]}!` });
  } else if (reason) {
    toast({ emoji: '⭐', title: `+${n} ${plural(n, 'star', 'stars')}`, text: reason });
  }
}

let lastHud = '';
function renderHud() {
  if (!kid.state) return;
  const [, name, emoji] = rankOf(kid.state.stars);
  const people = Math.round(peopleInSky() / 10) * 10;
  const html =
    `<button class="chip" data-open="quests"><i class="rank">${emoji}</i>⭐ ${kid.state.stars} · ${esc(name)}</button>` +
    (people ? `<button class="chip" data-open="people"><i class="rank">👨‍👩‍👧</i>≈ ${people.toLocaleString('en-GB')} people in the sky</button>` : '');
  if (html !== lastHud) { $('#hud-extra').innerHTML = html; lastHud = html; }
}

function isCargo(p) {
  const prefix = (p.flight || '').slice(0, 3);
  if (CARGO_PREFIX.has(prefix)) return true;
  const owner = `${p.info.dbRoute?.airline?.name || ''} ${p.info.aircraft?.registered_owner || ''}`;
  return /cargo|freight|logistics|\bups\b|fedex|dhl/i.test(owner);
}

function seatsOf(p) {
  if (isCargo(p)) return 0;
  if (kindOf(p) === 'heli') return 6;
  const t = p.info.icaoType;
  if (t && SEATS[t]) return SEATS[t];
  const desc = p.info.desc || '';
  if (desc[2] === 'P' || sizeOf(p) === 'L') return desc[1] === '1' ? 4 : 8;
  if (/^(GLF|GL[57X]|CL[36]|C25|C5|C6|C7|E5|E55|FA|F2T|F900|LJ|PC12|PC24|H25|HA4|BE)/.test(t || '')) return 10;
  return { M: 150, H: 300, J: 450 }[sizeOf(p)] || 150;
}

function peopleInSky() {
  let n = 0;
  for (const p of planes.values()) n += Math.round(seatsOf(p) * .85);
  return n;
}

function etaMinutes(p) {
  if (landingAtHeathrow(p)) return touchdownEta(p).seconds / 60;
  const rt = routeOf(p);
  if (!rt) return null;
  if (rt.eta) {
    const m = (Date.parse(rt.eta) - Date.now()) / 60000;
    if (m > -5 && m < 24 * 60) return Math.max(0, m);
  }
  const d = rt.destination;
  if (d?.latitude == null || !p.gs) return null;
  const km = gcDist([p.disp.lat, p.disp.lon], [d.latitude, d.longitude]);
  return km / (p.gs * 1.852) * 60 + (km > 150 ? 15 : 3);
}

function durationText(min) {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  if (!h) return `${m} ${plural(m, 'minute', 'minutes')}`;
  return `${h} ${plural(h, 'hour', 'hours')}${m ? ` ${m} min` : ''}`;
}

function renderCardExtra(p) {
  const rows = [];
  const seats = seatsOf(p);
  const classes = Math.round(seats / 25);
  if (isCargo(p)) rows.push('📦 A cargo plane — it carries parcels. Only the pilots are inside!');
  else if (seats) rows.push(`👨‍👩‍👧‍👦 About ${seats} people inside${seats >= 100 ? ` — like ${classes} school classes` : ''}`);
  const eta = etaMinutes(p);
  const dest = routeOf(p)?.destination;
  if (eta != null && dest) {
    const city = cityOf(dest);
    if (eta < 2) rows.push(`⏱️ Landing in ${esc(city)} any minute now!`);
    else {
      const n = Math.max(1, Math.round(eta / CARTOON_MIN));
      rows.push(`⏱️ Lands in ${esc(city)} in ${durationText(eta)} — that’s ${eta < CARTOON_MIN ? 'less than one cartoon' : `${n} ${plural(n, 'cartoon', 'cartoons')}`} 📺`);
    }
  }
  $('#c-extra').innerHTML = rows.map(r => `<p>${r}</p>`).join('');
}

let lastExtra = 0;
on('card', ({ p }) => renderCardExtra(p));
on('tick', now => {
  if (selected && !selected.gone && now - lastExtra > 5000) {
    lastExtra = now;
    renderCardExtra(selected);
  }
  renderHud();
});

function toast({ emoji = '✨', title, text = '', big = false, speak = null }) {
  const el = document.createElement('div');
  el.className = `toast${big ? ' big' : ''}`;
  el.innerHTML = `<span class="t-emoji">${emoji}</span><div><b>${esc(title)}</b>${text ? `<small>${esc(text)}</small>` : ''}</div>`;
  $('#toasts').append(el);
  while ($('#toasts').children.length > 3) $('#toasts').firstElementChild.remove();
  setTimeout(() => el.classList.add('out'), big ? 5000 : 3500);
  setTimeout(() => el.remove(), big ? 5600 : 4100);
  if (big) celebrate();
  if (voiceOn && speak !== false) say(speak || `${title}. ${text}`.replace(/[^\p{L}\p{N}\s.,!?—-]/gu, ''));
}

function celebrate() {
  if (typeof confetti !== 'function') return;
  confetti({ particleCount: 140, spread: 90, origin: { y: .35 }, zIndex: 2000 });
  setTimeout(() => confetti({ particleCount: 80, angle: 60, spread: 70, origin: { x: 0, y: .6 }, zIndex: 2000 }), 250);
  setTimeout(() => confetti({ particleCount: 80, angle: 120, spread: 70, origin: { x: 1, y: .6 }, zIndex: 2000 }), 400);
}

const PANELS = {};
function openSheet(html, onMount) {
  if (tourTimer) setTour(false);
  $('#sheet-body').innerHTML = html;
  $('#sheet').hidden = false;
  $('#sheet .sheet').scrollTop = 0;
  onMount?.($('#sheet-body'));
}
function closeSheet() {
  $('#sheet').hidden = true;
  $('#sheet-body').innerHTML = '';
  emit('sheet:close');
}
$('#sheet-close').addEventListener('click', closeSheet);
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

function openPanel(name) {
  kid.ready.then(() => PANELS[name]?.());
}
$('#dock').addEventListener('click', e => {
  const b = e.target.closest('[data-open]');
  if (b) openPanel(b.dataset.open);
});
$('#hud-extra').addEventListener('click', e => {
  const b = e.target.closest('[data-open]');
  if (b) openPanel(b.dataset.open);
});

PANELS.people = () => {
  const list = [...planes.values()].map(p => [p, Math.round(seatsOf(p) * .85)]).sort((a, b) => b[1] - a[1]);
  const total = list.reduce((s, [, n]) => s + n, 0);
  const schools = Math.max(1, Math.round(total / 500));
  openSheet(`
    <h2 class="sheet-title">👨‍👩‍👧 How many people are in the sky?</h2>
    <p class="big-number">≈ ${total.toLocaleString('en-GB')}</p>
    <p class="sheet-lead">That’s how many people are flying right now in the planes our antenna can see. That’s like ${schools} big ${plural(schools, 'school', 'schools')}! 🏫</p>
    <ul class="people-list">${list.slice(0, 12).map(([p, n]) => `
      <li><i style="background:${p.color.hex}"></i><b>${esc(p.color.name)} ${kindWord(p)}</b><span>${isCargo(p) ? '📦 parcels' : `≈ ${n}`}</span></li>`).join('')}
    </ul>
    <p class="sheet-note">This is a rough guess based on how many seats each type of plane has.</p>`);
};

$('#c-pilot').addEventListener('click', () => { if (selected) openCockpit(selected); });
