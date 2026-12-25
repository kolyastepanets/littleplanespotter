'use strict';

const RECORD_DEFS = [
  {
    id: 'far', emoji: '📡', title: 'Furthest plane from you',
    value: p => nearCoverage(home) ? gcDist(home, [p.base.lat, p.base.lon]) : null,
    fmt: v => `${Math.round(v)} km`, better: (a, b) => a > b + 1,
  },
  {
    id: 'high', emoji: '🏔️', title: 'Highest plane',
    value: p => p.alt !== 'ground' && altFt(p) != null ? altFt(p) * .3048 : null,
    fmt: v => `${(v / 1000).toLocaleString('en-GB', { maximumFractionDigits: 1 })} km`, better: (a, b) => a > b + 50,
  },
  {
    id: 'fast', emoji: '⚡', title: 'Fastest plane',
    value: p => p.gs != null ? p.gs * 1.852 : null,
    fmt: v => `${Math.round(v)} km/h`, better: (a, b) => a > b + 5,
  },
  {
    id: 'slow', emoji: '🐢', title: 'Slowest in the air',
    value: p => p.gs != null && p.gs > 20 && p.alt !== 'ground' && (altFt(p) ?? 0) > 500 ? p.gs * 1.852 : null,
    fmt: v => `${Math.round(v)} km/h`, better: (a, b) => a < b - 5,
  },
  {
    id: 'crowd', emoji: '✈️', title: 'Most planes at once',
    fmt: v => `${v} ${plural(v, 'plane', 'planes')}`, better: (a, b) => a > b,
  },
];
const recordToastAt = {};
const rangeLog = [];
let todaySet = null;

function setRecord(def, v, p) {
  const st = kid.state;
  const cur = st.records[def.id];
  if (cur && !def.better(v, cur.v)) return false;
  st.records[def.id] = p
    ? { v, flight: p.flight || '', hex: p.hex, airline: airlineOf(p), type: typeName(p), when: Date.now() }
    : { v, when: Date.now() };
  const now = performance.now();
  if (cur && warmedUp() && now - (recordToastAt[def.id] || 0) > 300000) {
    recordToastAt[def.id] = now;
    toast({ emoji: def.emoji, title: `New record: ${def.title.toLowerCase()}!`, text: def.fmt(v), speak: `New record! ${def.title}: ${def.fmt(v).replace('km/h', 'kilometres per hour').replace('km', 'kilometres')}` });
  }
  return true;
}

on('tick', now => {
  const st = kid.state;
  if (!st) return;
  const date = todayKey();
  if (st.today.date !== date) {
    st.today = { date, hexes: [] };
    todaySet = null;
  }
  todaySet ??= new Set(st.today.hexes);
  let changed = false, farNow = 0;
  for (const p of planes.values()) {
    if (!todaySet.has(p.hex)) {
      todaySet.add(p.hex);
      st.today.hexes.push(p.hex);
      st.totalUnique++;
      changed = true;
    }
    for (const def of RECORD_DEFS) {
      if (!def.value) continue;
      const v = def.value(p);
      if (v != null && Number.isFinite(v) && setRecord(def, v, p)) changed = true;
    }
    if (nearCoverage(home)) farNow = Math.max(farNow, gcDist(home, [p.base.lat, p.base.lon]));
  }
  if (planes.size && setRecord(RECORD_DEFS.find(d => d.id === 'crowd'), planes.size, null)) changed = true;
  rangeLog.push([now, farNow]);
  while (rangeLog.length && now - rangeLog[0][0] > 600000) rangeLog.shift();
  if (changed) saveKid();
});

on('plane:info', p => {
  const r = kid.state?.records;
  if (!r) return;
  let changed = false;
  for (const x of Object.values(r)) {
    if (x.hex !== p.hex) continue;
    x.flight = p.flight || x.flight;
    x.airline = airlineOf(p) || x.airline;
    x.type = typeName(p) || x.type;
    changed = true;
  }
  if (changed) saveKid();
});

const currentRange = () => rangeLog.reduce((m, [, d]) => Math.max(m, d), 0);

PANELS.records = () => {
  const st = kid.state, r = st.records;
  const range = currentRange();
  openSheet(`
    <h2 class="sheet-title">🏆 Our Antenna's Records</h2>
    <div class="rec-grid">${RECORD_DEFS.map(def => {
      const x = r[def.id];
      return `<div class="rec"><span class="rec-emoji">${def.emoji}</span><small>${def.title}</small><b>${x ? def.fmt(x.v) : '—'}</b>
        <span class="rec-who">${x ? esc([x.airline, x.flight].filter(Boolean).join(' · ')) : ''}</span>
        <span class="rec-when">${x ? new Date(x.when).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : ''}</span></div>`;
    }).join('')}</div>
    <div class="rec-stats">
      <div><b>${st.today.hexes.length}</b><small>planes today</small></div>
      <div><b>${st.totalUnique}</b><small>planes on all days</small></div>
      <div><b>${range ? `${Math.round(range)} km` : '—'}</b><small>furthest from you right now (10 min)</small></div>
    </div>
    <div class="experiment"><h3>🔬 Experiment with Dad</h3>
      <p>Move the antenna: higher up, to another window, or out on the balcony. Wait 10 minutes and check “antenna reach right now”. Can you beat the “Furthest plane from you” record?</p></div>`);
};
