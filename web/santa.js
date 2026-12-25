'use strict';

const SANTA_MONTH = 11;
const SANTA_DAY = 24;
const SANTA_CYCLE_MS = 60 * 60 * 1000;
const SANTA_TOUR_KMH = 400;
const SANTA_TOUR_M = 500;
const SANTA_CRUISE_M = 9000;
const SANTA_TRAIL_MS = 3 * 60 * 1000;
const SANTA_CITIES = [
  { name: 'London', country: 'GB', stops: [
    ['London Stadium', '🏟️', 51.5387, -0.0166],
    ['The O2', '🎪', 51.5030, 0.0032],
    ['Royal Observatory Greenwich', '🔭', 51.4769, -0.0005],
    ['Tower Bridge', '🌉', 51.5055, -0.0754],
    ['St Paul’s Cathedral', '⛪', 51.5138, -0.0984],
    ['London Eye', '🎡', 51.5033, -0.1196],
    ['Big Ben', '🕰️', 51.5007, -0.1246],
    ['Buckingham Palace', '👑', 51.5014, -0.1419],
    ['Wembley Stadium', '⚽', 51.5560, -0.2796],
    ['Windsor Castle', '🏰', 51.4839, -0.6044],
    ['Heathrow Airport', '✈️', 51.4700, -0.4543],
  ] },
  { name: 'Kyiv', country: 'UA', stops: [
    ['Kyiv Zoo', '🦒', 50.4568, 30.4636],
    ['St Andrew’s Church', '⛪', 50.4590, 30.5179],
    ['St Sophia’s Cathedral', '⛪', 50.4529, 30.5143],
    ['Independence Square', '🗽', 50.4501, 30.5234],
    ['Kyiv Pechersk Lavra', '⛪', 50.4347, 30.5574],
    ['Motherland Monument', '🛡️', 50.4266, 30.5631],
    ['Zhuliany Airport', '✈️', 50.4017, 30.4497],
  ] },
];
const SANTA_FACTS = [
  'Santa’s sleigh is pulled by 9 reindeer. Rudolph’s red nose lights the way! 🦌',
  'Reindeer love carrots 🥕 and Santa loves cookies 🍪',
  'In Ukraine, St Nicholas brings presents on 6 December and hides them under the pillow 🎁',
  'Santa’s sleigh is faster than any plane — magic reindeer speed! ✨',
];
const SANTA_TUNE = [[1318.5, 1], [1318.5, 1], [1318.5, 2], [1318.5, 1], [1318.5, 1], [1318.5, 2], [1318.5, 1], [1568, 1], [1046.5, 1.5], [1174.7, .5], [1318.5, 4]];

const SANTA_SVG = `<svg class="santa-svg" viewBox="0 0 132 64">
  <path class="reins" d="M47 22Q64 30 80 33Q96 33 112 29"/>
  ${[[72, 36, ''], [104, 32, ' rudolph']].map(([x, y, cls]) => `<g class="deer${cls}" transform="translate(${x} ${y})">
    <path class="deer-legs back" d="M-7 3L-14 9M-4 4L-10 11"/>
    <path class="deer-legs front" d="M7 3L14 8M9 2L16 6"/>
    <ellipse class="deer-body" rx="12" ry="6"/>
    <ellipse cx="-11" cy="-3" rx="3" ry="2" fill="#fff"/>
    <path class="deer-body" d="M6-3L12-13L17-11L12-1Z"/>
    <ellipse class="deer-body" cx="17" cy="-14" rx="5" ry="3.8"/>
    <ellipse class="deer-snout" cx="21.5" cy="-12.6" rx="3" ry="2.3"/>
    ${cls ? '<circle class="deer-glow" cx="24" cy="-13" r="4.5"/>' : ''}
    <circle class="deer-nose" cx="24" cy="-13" r="${cls ? 2.2 : 1.6}"/>
    <circle cx="17.5" cy="-15.2" r=".9" fill="#111"/>
    <path class="antler" d="M15-17.5l-2-6m.8 2.6l-3-.8M18.5-17.8l1-6m-.5 2.4l3-1.2M13.5-16.5l-3-1.5"/>
  </g>`).join('')}
  <path class="runner" d="M4 54H46C53 54 56 50 56 45M14 46V54M38 46V54"/>
  <path d="M5 30C2 20 8 12 14 12C20 12 24 20 21 30Z" fill="#15803d"/>
  <rect x="7" y="7" width="7" height="7" rx="1" fill="#3b82f6"/>
  <rect x="13" y="4" width="6" height="8" rx="1" fill="#facc15"/>
  <circle cx="30" cy="27" r="9" fill="#dc2626"/>
  <rect x="34" y="21" width="12" height="4.5" rx="2.2" fill="#dc2626" transform="rotate(-12 34 23)"/>
  <circle cx="46.5" cy="20.5" r="2.4" fill="#1f2937"/>
  <circle cx="31" cy="14" r="6" fill="#fcd9b6"/>
  <path d="M25 15C25 23 37 23 37 15C35 17.5 27 17.5 25 15Z" fill="#fff"/>
  <circle cx="33" cy="13" r=".9" fill="#1f2937"/>
  <circle cx="35.6" cy="14.6" r="1.3" fill="#fb7185"/>
  <path d="M24.5 11C25 4 31 1 36 6L37.5 11Z" fill="#dc2626"/>
  <path d="M26 4C22 3 19 6 19 9" stroke="#dc2626" stroke-width="3.2" fill="none" stroke-linecap="round"/>
  <circle cx="19" cy="9.5" r="2.4" fill="#fff"/>
  <rect x="24" y="9.6" width="14.5" height="3.2" rx="1.6" fill="#fff"/>
  <path d="M3 30H40C46 30 48 25 49 20C51 18 54 19 54 22C53 36 45 46 32 46H10C5.5 46 3 43 3 39Z" fill="#b91c1c" stroke="#7f1d1d" stroke-width="1.2"/>
  <path d="M6 33H40C44 33 47 30 49 25" stroke="#facc15" stroke-width="1.6" fill="none"/>
</svg>`;

const santaLegs = (() => {
  for (const city of SANTA_CITIES) city.points = city.stops.map(([name, emoji, lat, lon]) => ({ name, emoji, pos: [lat, lon], city }));
  const legs = [];
  SANTA_CITIES.forEach((city, i) => {
    const pts = city.points, next = SANTA_CITIES[(i + 1) % SANTA_CITIES.length].points[0];
    for (let j = 1; j < pts.length; j++) legs.push({ kind: 'tour', from: pts[j - 1], to: pts[j] });
    legs.push({ kind: 'trip', from: pts[pts.length - 1], to: next });
  });
  for (const l of legs) {
    l.km = gcDist(l.from.pos, l.to.pos);
    l.path = l.kind === 'trip' ? greatCircle(l.from.pos, l.to.pos) : [l.from.pos, l.to.pos];
  }
  const sum = kind => legs.filter(l => l.kind === kind).reduce((s, l) => s + l.km, 0);
  const tripKmh = sum('trip') / (SANTA_CYCLE_MS / 36e5 - sum('tour') / SANTA_TOUR_KMH);
  let start = 0;
  for (const l of legs) {
    l.kmh = l.kind === 'tour' ? SANTA_TOUR_KMH : tripKmh;
    l.start = start;
    l.ms = l.km / l.kmh * 36e5;
    start += l.ms;
  }
  return legs;
})();

function santaState(now = Date.now()) {
  const t = ((now % SANTA_CYCLE_MS) + SANTA_CYCLE_MS) % SANTA_CYCLE_MS;
  let leg = santaLegs[0];
  for (const l of santaLegs) if (l.start <= t) leg = l;
  const f = Math.min(1, (t - leg.start) / leg.ms);
  const n = leg.path.length - 1, x = f * n, i = Math.min(n - 1, Math.floor(x));
  const a = leg.path[i], b = leg.path[i + 1];
  const pos = [lerp(a[0], b[0], x - i), lerp(a[1], b[1], x - i)];
  const m = leg.kind === 'tour' ? SANTA_TOUR_M : lerp(SANTA_TOUR_M, SANTA_CRUISE_M, Math.min(1, f / .06, (1 - f) / .06));
  return { t, leg, pos, m, left: leg.ms * (1 - f) };
}

const santa = { on: null, marker: null, el: null, turn: '', trail: null, lines: [], open: false, route: '', stage: null, audio: null, noise: null };
const santaHome = SANTA_CITIES[0];
const santaNextCity = city => SANTA_CITIES[(SANTA_CITIES.indexOf(city) + 1) % SANTA_CITIES.length];
const santaPlace = city => placeHtml({ country_iso_name: city.country, municipality: city.name });
function santaIn(ms) {
  const m = Math.round(ms / 60000);
  return m < 1 ? 'in less than a minute' : `in ${m} ${plural(m, 'minute', 'minutes')}`;
}

function santaFrame() {
  if (!santa.on) return;
  const s = santaState(), now = Date.now();
  if (!zooming) santa.marker.setLatLng(s.pos);
  const b = gcBearing(s.pos, santaState(now + 3000).pos);
  const turn = `scaleX(${Math.sin(b) < 0 ? -1 : 1}) rotate(${Math.round(-12 * Math.cos(b))}deg)`;
  if (turn !== santa.turn) { santa.el.style.transform = turn; santa.turn = turn; }
  requestAnimationFrame(santaFrame);
}

function santaTrail() {
  const now = Date.now(), pts = [];
  for (let dt = SANTA_TRAIL_MS; dt >= 0; dt -= 3000) pts.push(santaState(now - dt).pos);
  santa.trail.setLatLngs(pts);
}

function santaRoute() {
  for (const l of santa.lines) map.removeLayer(l);
  santa.lines = [];
  if (!santa.open) return;
  const { leg, pos } = santaState();
  const to = leg.to;
  santa.lines.push(
    L.polyline(leg.kind === 'trip' ? greatCircle(pos, to.pos, 32) : [pos, to.pos], { color: '#dc2626', weight: 4, opacity: .8, dashArray: '10 12', interactive: false }).addTo(map),
    L.marker(to.pos, { interactive: false, keyboard: false,
      icon: L.divIcon({ className: 'dest-icon', iconSize: [36, 36], iconAnchor: [18, 18], html: leg.kind === 'trip' ? flag(to.city.country) : to.emoji }) }).addTo(map),
  );
}

function santaRender() {
  const s = santaState(), { leg } = s, from = leg.from.city, to = santaNextCity(from);
  const touring = leg.kind === 'tour';
  const alt = altText({ alt: s.m / .3048 }), [spd, spdHint] = speedText({ gs: leg.kmh / 1.852 }), [d, dh] = distText({ disp: { lat: s.pos[0], lon: s.pos[1] } });
  const route = `${santaPlace(from)}<div class="arrow"><span class="santa-arrow">🛷</span></div>${santaPlace(to)}`;
  if (route !== santa.route) { $('#s-route').innerHTML = route; santa.route = route; }
  $('#s-alt').textContent = alt.val; $('#s-alt-h').textContent = `${alt.hint} ${alt.emoji}`.trim();
  $('#s-spd').textContent = spd; $('#s-spd-h').textContent = spdHint;
  $('#s-dist').textContent = d; $('#s-dist-h').textContent = dh;
  $('#s-phase').className = `phase ${touring ? 'up' : 'level'}`;
  $('#s-phase').textContent = touring ? `🎁 Delivering presents over ${from.name}` : `✨ Flying to ${to.name}, ${regionName(to.country)} ${flag(to.country)}`;
  const next = touring ? `${leg.to.emoji} Next stop: ${leg.to.name}` : `${flag(to.country)} Next stop: ${to.name}`;
  const back = touring && from === santaHome ? '' : `<p>🕒 Back over ${santaHome.name} ${santaIn(SANTA_CYCLE_MS - s.t)}</p>`;
  $('#s-extra').innerHTML = `<p>${esc(next)} — ${santaIn(s.left)}</p>${back}`;
}

function santaDescribe() {
  const s = santaState(), { leg } = s, from = leg.from.city, to = santaNextCity(from);
  const alt = altText({ alt: s.m / .3048 });
  return [
    'Ho, ho, ho! This is Santa Claus on his sleigh with his reindeer.',
    leg.kind === 'tour' ? `He is delivering presents over ${from.name}.` : `He is flying to ${to.name}, in ${regionName(to.country)}.`,
    `He is ${alt.speech} high and flying at ${kmhOf({ gs: leg.kmh / 1.852 })} kilometres per hour.`,
    `Next stop: ${leg.kind === 'tour' ? leg.to.name : to.name}.`,
  ].join(' ');
}

function santaFocus(pos, zoom) {
  const card = $('#santa-card'), wide = innerWidth >= 900;
  const off = wide ? [(card.offsetWidth + 16) / 2, 0] : [0, (card.offsetHeight + 8) / 2 - 40];
  map.flyTo(map.unproject(map.project(pos, zoom).add(off), zoom), zoom, { duration: 1.2 });
}

function openSanta(zoom) {
  setTour(false);
  if (!$('#card').hidden) closeCard();
  santa.open = true;
  $('#s-fun').textContent = `💡 ${SANTA_FACTS[Math.floor(Math.random() * SANTA_FACTS.length)]}`;
  santaRender();
  const card = $('#santa-card');
  card.hidden = false;
  card.scrollTop = 0;
  document.body.classList.add('card-open');
  santaRoute();
  santaFocus(santaState().pos, zoom ?? map.getZoom());
}

function closeSanta() {
  santa.open = false;
  $('#santa-card').hidden = true;
  if ($('#card').hidden) document.body.classList.remove('card-open');
  santaRoute();
}

function santaSnow() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelector('.snow')?.remove();
  const box = document.createElement('div');
  box.className = 'snow';
  box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 80; i++) {
    const f = document.createElement('i');
    const flake = Math.random() < .65;
    f.textContent = flake ? '❄' : '●';
    const size = flake ? 14 + Math.random() * 20 : 5 + Math.random() * 4;
    f.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;font-size:${size.toFixed(0)}px;` +
      `animation-duration:${(4 + Math.random() * 4).toFixed(1)}s,${(1.5 + Math.random() * 2).toFixed(1)}s;animation-delay:${(Math.random() * 3).toFixed(1)}s,0s`;
    box.append(f);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 11000);
}

function santaNoise(ctx) {
  const buf = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function santaTone(ctx, out, freq, t, peak, decay) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + .004);
  g.gain.exponentialRampToValueAtTime(.0001, t + decay);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + decay + .05);
}

function santaBell(ctx, out, freq, t) {
  santaTone(ctx, out, freq, t, .5, 1.4);
  santaTone(ctx, out, freq * 2.76, t, .18, .6);
  santaTone(ctx, out, freq * 5.4, t, .08, .25);
}

function santaShake(ctx, out, t, vol) {
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = santa.noise ??= santaNoise(ctx);
  bp.type = 'bandpass';
  bp.frequency.value = 7000;
  bp.Q.value = 1.2;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.5 * vol, t + .01);
  g.gain.exponentialRampToValueAtTime(.0001, t + .18);
  src.connect(bp).connect(g).connect(out);
  src.start(t, Math.random() * .2, .25);
  for (let i = 0; i < 3; i++) santaTone(ctx, out, 2500 + Math.random() * 3500, t + Math.random() * .04, .05 * vol, .12);
}

function santaSound() {
  say('Ho, ho, ho! Merry Christmas!', { pitch: .3, rate: .8 });
  try {
    const ctx = santa.audio ??= new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume();
    const out = ctx.createGain();
    out.gain.value = .35;
    out.connect(ctx.destination);
    const t0 = ctx.currentTime + .05, beat = .24;
    let t = t0 + 2;
    for (const [freq, beats] of SANTA_TUNE) { santaBell(ctx, out, freq, t); t += beats * beat; }
    for (let i = 0; t0 + i * beat / 2 < t; i++) santaShake(ctx, out, t0 + i * beat / 2, i % 2 ? .45 : 1);
  } catch {}
}

function santaFlying() {
  const d = new Date();
  return d.getMonth() === SANTA_MONTH && d.getDate() === SANTA_DAY;
}

function santaToggle() {
  const on = santaFlying();
  if (on === santa.on) return;
  santa.on = on;
  $('#santa-chip').hidden = !on;
  if (on) {
    santa.marker.setLatLng(santaState().pos).addTo(map);
    santa.trail.addTo(map);
    santa.el = santa.marker.getElement().querySelector('.santa-turn');
    santa.turn = '';
    requestAnimationFrame(santaFrame);
  } else {
    if (santa.open) closeSanta();
    santa.marker.remove();
    santa.trail.remove();
    santa.stage = null;
  }
}

function santaTick() {
  santaToggle();
  if (!santa.on) return;
  santaTrail();
  santaRoute();
  santaWatch();
}

function santaWatch() {
  const { leg } = santaState();
  const stage = `${leg.kind}:${leg.from.city.name}`;
  const overHome = leg.kind === 'tour' && leg.from.city === santaHome;
  $('#santa-chip').classList.toggle('near', overHome);
  if (overHome && santa.stage !== stage) toast({ emoji: '🎅', title: `Santa is flying over ${santaHome.name}!`, text: 'Tap him to make it snow ❄️' });
  santa.stage = stage;
}

$('#santa-card').innerHTML = `
  <button class="close" id="santa-close" aria-label="Close">✕</button>
  <div class="photo santa-photo"><span class="santa-moon">🌙</span><div class="santa-big">${SANTA_SVG}</div></div>
  <div class="c-body">
    <div class="c-title"><span class="dot"></span><h2>Santa Claus</h2></div>
    <p class="c-sub">Sleigh · 9 reindeer · Rudolph leads the way</p>
    <div class="route" id="s-route"></div>
    <div class="c-extra" id="s-extra"></div>
    <div class="facts">
      <div class="fact"><div class="f-emoji">⛰️</div><div class="f-label">Height</div><div class="f-val" id="s-alt"></div><div class="f-hint" id="s-alt-h"></div></div>
      <div class="fact"><div class="f-emoji">💨</div><div class="f-label">Speed</div><div class="f-val" id="s-spd"></div><div class="f-hint" id="s-spd-h"></div></div>
      <div class="fact"><div class="f-emoji">📍</div><div class="f-label">From you</div><div class="f-val" id="s-dist"></div><div class="f-hint" id="s-dist-h"></div></div>
    </div>
    <div class="phase" id="s-phase"></div>
    <p class="fun" id="s-fun"></p>
    <button class="speak" id="s-speak">🔊 Tell me about Santa</button>
  </div>`;

santa.marker = L.marker(santaState().pos, {
  keyboard: false, zIndexOffset: 3000,
  icon: L.divIcon({ className: 'santa-icon', iconSize: [108, 52], iconAnchor: [54, 26],
    html: `<div class="santa-sprite" title="Santa Claus"><div class="santa-turn">${SANTA_SVG}</div></div>` }),
});
santa.trail = L.polyline([], { color: '#f59e0b', weight: 5, opacity: .8, dashArray: '1 10', lineCap: 'round', interactive: false });
santa.marker.on('click', () => {
  santaSnow();
  santaSound();
  openSanta();
});

$('#santa-chip').addEventListener('click', () => openSanta(santaState().leg.kind === 'tour' ? 11 : 6));
$('#santa-close').addEventListener('click', closeSanta);
$('#s-speak').addEventListener('click', () => say(santaDescribe()));
on('select', () => { if (santa.open) closeSanta(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && santa.open) closeSanta(); });

setInterval(() => { if (santa.open) santaRender(); }, 1000);
setInterval(santaTick, 1500);
santaTick();
