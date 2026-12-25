'use strict';

const ATC_AIRPORT = { name: 'Heathrow', icao: 'EGLL', iata: 'LHR', pos: [51.47, -0.4543] };
const ATC_TIMEOUT_MS = 15 * 60000;
let atc = null;

const toAirportKm = p => gcDist(ATC_AIRPORT.pos, [p.disp.lat, p.disp.lon]);
const goingToAirport = p => {
  const d = routeOf(p)?.destination;
  return d ? d.icao_code === ATC_AIRPORT.icao || d.iata_code === ATC_AIRPORT.iata : null;
};

function atcCandidates() {
  return [...planes.values()].filter(p => {
    const ft = altFt(p);
    if (ft == null || p.alt === 'ground' || ft > 9000 || phaseOf(p) === 'up') return false;
    const d = toAirportKm(p);
    if (d < 9 || d > 70) return false;
    const toUs = goingToAirport(p);
    if (toUs === false) return false;
    if (toUs) return true;
    if (p.track == null || phaseOf(p) !== 'down') return false;
    const off = Math.abs(((gcBearing([p.disp.lat, p.disp.lon], ATC_AIRPORT.pos) / RAD - p.track + 540) % 360) - 180);
    return off < 70;
  }).sort((a, b) => toAirportKm(a) - toAirportKm(b)).slice(0, 3);
}

function planeChip(t, extra = '') {
  const p = t.p;
  const ft = altFt(p);
  const live = p.gone ? '' : `${Math.round(toAirportKm(p))} km to the runway · ${ft != null ? `${(ft * .3048 / 1000).toFixed(1)} km high` : ''}`;
  return `<span class="atc-dot" style="background:${p.color.hex}"></span>
    <span class="atc-name"><b>${esc(p.color.name)} ${kindWord(p)}</b><small>${esc(airlineOf(p) || p.flight || '')}</small><small>${live}</small></span>${extra}`;
}

function showAtc(html) {
  const el = $('#atc-panel');
  el.innerHTML = `<button class="close atc-close" id="atc-close" aria-label="Close">✕</button>${html}`;
  el.hidden = false;
  $('#atc-close').addEventListener('click', endAtc);
}

function startAtc() {
  if (tourTimer) setTour(false);
  endAtc();
  const list = atcCandidates();
  if (list.length < 2) {
    showAtc(`<h3>🗼 ${ATC_AIRPORT.name} Air Traffic Control</h3>
      <p>No planes are close to landing at ${ATC_AIRPORT.name} right now. Try again in a minute or two! ✈️</p>
      <div class="atc-actions"><button class="speak" id="atc-retry">Try again</button></div>`);
    $('#atc-retry').addEventListener('click', startAtc);
    return;
  }
  const shuffled = list.map(p => ({ p, hex: p.hex })).sort(() => Math.random() - .5);
  atc = { phase: 'pick', planes: shuffled, guess: [], startedAt: 0, layers: [] };
  atc.layers.push(L.marker(ATC_AIRPORT.pos, {
    interactive: false, zIndexOffset: 500,
    icon: L.divIcon({ className: 'airport-icon', iconSize: [120, 40], iconAnchor: [60, 20], html: `<span>🛬 ${ATC_AIRPORT.name}</span>` }),
  }).addTo(map));
  map.flyToBounds(L.latLngBounds([ATC_AIRPORT.pos, ...list.map(p => [p.disp.lat, p.disp.lon])]).pad(.25), { duration: 1.2, paddingTopLeft: [20, 140], paddingBottomRight: [20, 240] });
  renderAtc();
  if (voiceOn) say(`You are the air traffic controller! Which plane will land first at ${ATC_AIRPORT.name}? Tap them in order.`);
}

function renderAtc() {
  if (!atc) return;
  if (atc.phase === 'pick') {
    const n = atc.planes.length;
    showAtc(`<h3>🗼 You are the controller!</h3>
      <p>Which plane will land at ${ATC_AIRPORT.name} first? Tap them in order: ${Array.from({ length: n }, (_, i) => i + 1).join(', ')}.</p>
      <ul class="atc-list">${atc.planes.map(t => {
        const i = atc.guess.indexOf(t.hex);
        return `<li><button class="atc-pick${i >= 0 ? ' on' : ''}" data-hex="${t.hex}">${planeChip(t, `<span class="atc-num">${i >= 0 ? i + 1 : '?'}</span>`)}</button></li>`;
      }).join('')}</ul>
      <p class="atc-hint">💡 Hint: planes that are closer and lower usually land first… but not always! 😉</p>
      <div class="atc-actions"><button class="speak" id="atc-go" ${atc.guess.length === n ? '' : 'disabled'}>Ready! ✅</button></div>`);
    $('#atc-panel').querySelector('.atc-list').addEventListener('click', e => {
      const b = e.target.closest('.atc-pick');
      if (!b) return;
      const i = atc.guess.indexOf(b.dataset.hex);
      if (i >= 0) atc.guess.splice(i, 1);
      else atc.guess.push(b.dataset.hex);
      renderAtc();
    });
    $('#atc-go').addEventListener('click', () => {
      atc.phase = 'wait';
      atc.startedAt = performance.now();
      renderAtc();
      if (voiceOn) say('Great! Now let’s watch them land.');
    });
  } else if (atc.phase === 'wait') {
    const secs = Math.floor((performance.now() - atc.startedAt) / 1000);
    showAtc(`<h3>🗼 Waiting for landing… <span class="atc-timer">${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</span></h3>
      <ul class="atc-list">${atc.guess.map((hex, i) => {
        const t = atc.planes.find(x => x.hex === hex);
        const status = t.landedAt ? `✅ landed ${ordinal(t.place)}` : t.lost ? '👋 flew away' : '✈️ flying';
        return `<li><div class="atc-row">${planeChip(t, `<span class="atc-num">${i + 1}</span><span class="atc-status">${status}</span>`)}</div></li>`;
      }).join('')}</ul>`);
  }
  for (const t of atc.planes) {
    const el = t.p.el?.root;
    if (!el || t.p.gone) continue;
    let num = el.querySelector('.pl-num');
    if (!num) {
      num = document.createElement('span');
      num.className = 'pl-num';
      el.append(num);
    }
    const i = atc.guess.indexOf(t.hex);
    num.textContent = i >= 0 ? i + 1 : '?';
  }
}

const ordinal = n => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

function trackLandings(now) {
  let order = atc.planes.filter(t => t.landedAt).length;
  for (const t of atc.planes) {
    if (t.landedAt || t.lost) continue;
    const p = t.p;
    if (p.gone) {
      if (t.lastAlt != null && t.lastAlt < 2500 && t.lastDist < 15) t.landedAt = p.base.t;
      else t.lost = true;
      continue;
    }
    const ft = altFt(p), d = gcDist(ATC_AIRPORT.pos, [p.base.lat, p.base.lon]);
    if (p.alt === 'ground' || (ft != null && ft < 250 && d < 6)) {
      t.landedAt = now;
      continue;
    }
    if (now - p.base.t > 15000 && t.lastAlt != null && t.lastAlt < 1500 && t.lastDist < 8) {
      t.landedAt = p.base.t;
      continue;
    }
    if (ft != null) t.lastAlt = ft;
    t.lastDist = d;
  }
  const landed = atc.planes.filter(t => t.landedAt).sort((a, b) => a.landedAt - b.landedAt);
  landed.forEach((t, i) => { t.place = i + 1; });
  if (landed.length > order && voiceOn) {
    const t = landed[landed.length - 1];
    say(`The ${t.p.color.name.toLowerCase()} plane has landed!`);
  }
  const resolved = atc.planes.every(t => t.landedAt || t.lost);
  if (resolved || now - atc.startedAt > ATC_TIMEOUT_MS) finishAtc(landed);
}

function finishAtc(landed) {
  const guess = atc.guess.filter(hex => landed.some(t => t.hex === hex));
  const actual = landed.map(t => t.hex);
  const correct = guess.filter((hex, i) => actual[i] === hex).length;
  const perfect = actual.length >= 2 && correct === actual.length;
  const stars = correct + (perfect ? 3 : 0);
  atc.phase = 'done';
  kid.state.atc.games++;
  if (perfect) kid.state.atc.perfect++;
  saveKid();
  const row = list => list.map((hex, i) => {
    const t = atc.planes.find(x => x.hex === hex);
    return `<span class="atc-res"><b>${i + 1}</b><i style="background:${t.p.color.hex}"></i>${esc(t.p.color.name)}</span>`;
  }).join('');
  showAtc(`<h3>${perfect ? '🎉 You are a real air traffic controller!' : actual.length ? '🛬 Everyone has landed!' : '🤷 Nobody landed this time'}</h3>
    ${actual.length ? `<p class="atc-line"><small>Your guess</small>${row(guess)}</p><p class="atc-line"><small>What really happened</small>${row(actual)}</p>
    <p>You got <b>${correct} of ${actual.length}</b> right${stars ? ` → +${stars} ⭐` : ''}</p>` : '<p>The planes flew away or went somewhere else. Let’s try again!</p>'}
    <div class="atc-actions"><button class="speak" id="atc-again">Play again 🔁</button></div>`);
  $('#atc-again').addEventListener('click', startAtc);
  if (perfect) toast({ emoji: '🗼', title: 'Perfect landing order!', text: `+${stars} stars`, big: true, speak: 'Perfect! You are a real air traffic controller!' });
  else if (voiceOn) say(`You got ${correct} out of ${actual.length} right!`);
  if (stars) addStars(stars, perfect ? null : 'Air Traffic Control game');
  clearAtcMarks();
}

function clearAtcMarks() {
  if (!atc) return;
  for (const t of atc.planes) t.p.el?.root.querySelector('.pl-num')?.remove();
}

function endAtc() {
  if (atc) {
    clearAtcMarks();
    for (const l of atc.layers) map.removeLayer(l);
  }
  atc = null;
  $('#atc-panel').hidden = true;
  $('#atc-panel').innerHTML = '';
}

on('tick', now => {
  if (!atc) return;
  if (atc.phase !== 'wait') return;
  trackLandings(now);
  if (atc?.phase === 'wait') renderAtc();
});

PANELS.atc = startAtc;
