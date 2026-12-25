'use strict';

const CONT_COLORS = { EU: '#3b82f6', AS: '#f97316', AF: '#eab308', NA: '#22c55e', SA: '#a855f7', OC: '#ec4899' };
const passportSeen = new Set();
const passportQueue = [];
let passportToastAt = 0;
let worldGeo = null;
const loadWorld = () => worldGeo ??= fetch('assets/world.geo.json').then(r => r.json()).catch(() => null);

function collectPassport(p) {
  if (!kid.state) return;
  const rt = routeOf(p);
  if (!rt) return;
  const key = `${p.hex}:${rt.origin?.icao_code || rt.origin?.iata_code}-${rt.destination?.icao_code || rt.destination?.iata_code}`;
  if (passportSeen.has(key)) return;
  passportSeen.add(key);
  const pass = kid.state.passport;
  for (const [ap, dir] of [[rt.origin, 'from'], [rt.destination, 'to']]) {
    const iso = ap?.country_iso_name;
    if (!iso) continue;
    if (pass[iso]) {
      pass[iso].count++;
      continue;
    }
    pass[iso] = { first: Date.now(), count: 1, flight: p.flight || '', city: cityOf(ap), dir };
    passportQueue.push(iso);
    addStars(1);
  }
  saveKid();
}

function flushPassportToasts(now) {
  if (!passportQueue.length || !warmedUp() || now - passportToastAt < 6000) return;
  passportToastAt = now;
  if (passportQueue.length > 2) {
    const isos = passportQueue.splice(0);
    toast({
      emoji: '🛂', title: `${isos.length} new countries in your passport!`,
      text: isos.map(i => flag(i)).join(' '), big: true, speak: `Wow! ${isos.length} new countries in your passport!`,
    });
    return;
  }
  const iso = passportQueue.shift();
  toast({
    emoji: flag(iso) || '🌍', title: `New country: ${regionName(iso)}!`,
    text: COUNTRY_FACTS[iso] || 'A new stamp in your passport!', big: true, speak: `New country in your passport: ${regionName(iso)}!`,
  });
}

on('plane:info', collectPassport);
let passportScanAt = 0;
on('tick', now => {
  if (now - passportScanAt > 5000) {
    passportScanAt = now;
    for (const p of planes.values()) collectPassport(p);
  }
  flushPassportToasts(now);
});

function stampHtml(iso, entry) {
  const rot = ((iso.charCodeAt(0) * 7 + iso.charCodeAt(1) * 3) % 17) - 8;
  const date = new Date(entry.first).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `<button class="stamp" data-iso="${iso}" style="--rot:${rot}deg;--c:${CONT_COLORS[CONTINENT_OF[iso]] || '#64748b'}">
    <span class="s-flag">${flag(iso)}</span><span class="s-name">${esc(regionName(iso))}</span><span class="s-date">${date}</span></button>`;
}

function showCountry(body, iso) {
  const entry = kid.state.passport[iso];
  const box = body.querySelector('#pp-fact');
  box.hidden = false;
  box.innerHTML = `<span class="pp-flag">${flag(iso) || '🌍'}</span><div><b>${esc(regionName(iso))}</b>
    <p>${esc(COUNTRY_FACTS[iso] || (entry ? 'A new stamp in your passport!' : ''))}</p>
    <small>${entry
      ? `First stamp: ${entry.flight ? `flight ${esc(entry.flight)} ` : 'a plane '}${entry.dir === 'to' ? 'flying to' : 'coming from'} ${esc(entry.city)}, ${new Date(entry.first).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`
      : 'Not in your passport yet — keep watching the sky!'}</small></div>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  if (voiceOn) say(`${regionName(iso)}. ${COUNTRY_FACTS[iso] || ''}`.replace(/[^\p{L}\p{N}\s.,!?'-]/gu, ''));
}

PANELS.passport = () => {
  const pass = kid.state.passport;
  const isos = Object.keys(pass).sort((a, b) => pass[b].first - pass[a].first);
  const byCont = {};
  for (const iso of isos) (byCont[CONTINENT_OF[iso]] ??= []).push(iso);
  openSheet(`
    <h2 class="sheet-title">🛂 My Travel Passport</h2>
    <p class="sheet-lead">You have collected <b>${isos.length}</b> ${plural(isos.length, 'country', 'countries')} from planes our radar has seen!</p>
    <div class="pp-map" id="pp-map"></div>
    <div class="pp-conts">${Object.entries(CONTINENTS).map(([c, [name, total]]) => {
      const n = (byCont[c] || []).length;
      return `<div class="pp-cont"><span>${name}</span><div class="bar"><i style="width:${Math.min(100, n / total * 100)}%;background:${CONT_COLORS[c]}"></i></div><b>${n} of ${total}</b></div>`;
    }).join('')}</div>
    <div class="pp-fact" id="pp-fact" hidden></div>
    <div class="stamps">${isos.map(iso => stampHtml(iso, pass[iso])).join('') || '<p class="sheet-note">Empty for now — watch the planes and countries will appear by themselves!</p>'}</div>`,
  async body => {
    body.querySelector('.stamps').addEventListener('click', e => {
      const b = e.target.closest('.stamp');
      if (b) showCountry(body, b.dataset.iso);
    });
    const geo = await loadWorld();
    const el = body.querySelector('#pp-map');
    if (!geo || !el) return;
    const m = L.map(el, { zoomControl: false, attributionControl: false, minZoom: 1, maxZoom: 5, zoomSnap: .25, worldCopyJump: false });
    m.fitBounds([[-50, -165], [72, 175]]);
    L.geoJSON(geo, {
      style: f => {
        const iso = f.properties.iso, got = !!pass[iso];
        return { color: '#fff', weight: .8, fillColor: got ? CONT_COLORS[CONTINENT_OF[iso]] || '#0ea5e9' : '#e2e8f0', fillOpacity: 1 };
      },
      onEachFeature: (f, layer) => layer.on('click', () => showCountry(body, f.properties.iso)),
    }).addTo(m);
    if (home) {
      L.marker(home, { interactive: false, icon: L.divIcon({ className: 'dest-icon', iconSize: [28, 28], iconAnchor: [14, 14], html: '🏠' }) }).addTo(m);
    }
    setTimeout(() => m.invalidateSize(), 50);
  });
};
