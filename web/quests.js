'use strict';

const CONT_GROUPS = { AS: ['AS'], AF: ['AF'], AM: ['NA', 'SA'] };
const CONT_LABEL = { AS: 'Asia', AF: 'Africa', AM: 'America' };
const routeCountries = p => [routeOf(p)?.origin?.country_iso_name, routeOf(p)?.destination?.country_iso_name].filter(Boolean);
const altM = p => p.alt === 'ground' ? 0 : (altFt(p) ?? NaN) * .3048;

const QUEST_POOL = [
  { id: 'high', emoji: '🏔️', text: 'Find a plane higher than 11 km', test: p => altM(p) > 11000 },
  { id: 'low', emoji: '👀', text: 'Find a plane lower than 1 km — you might see it from the window!', test: p => p.alt !== 'ground' && altM(p) < 1000 },
  { id: 'heli', emoji: '🚁', text: 'Find a helicopter', test: p => kindOf(p) === 'heli' },
  { id: 'four', emoji: '4️⃣', text: 'Find a plane with 4 engines', test: p => kindOf(p) === 'plane' && enginesOf(p) === 4 },
  { id: 'huge', emoji: '🐘', text: 'Find a huge plane', test: p => sizeOf(p) === 'J' },
  { id: 'fast', emoji: '⚡', text: 'Find a plane faster than 850 km/h', test: p => (p.gs ?? 0) * 1.852 > 850 },
  { id: 'slow', emoji: '🐢', text: 'Find a plane slower than 300 km/h', test: p => p.gs != null && p.alt !== 'ground' && p.gs * 1.852 < 300 },
  { id: 'landing', emoji: '🛬', text: 'Find a plane coming in to land', test: p => phaseOf(p) === 'down' },
  { id: 'takeoff', emoji: '🛫', text: 'Find a plane climbing up into the sky', test: p => phaseOf(p) === 'up' },
  { id: 'cargo', emoji: '📦', text: 'Find a cargo plane carrying parcels', test: p => isCargo(p) },
  { id: 'over', emoji: '👆', near: true, text: 'Find a plane right above you (closer than 5 km)', test: p => (distKm(p) ?? Infinity) < 5 },
  { id: 'far', emoji: '🔭', near: true, text: 'Find a plane more than 60 km away from you', test: p => (distKm(p) ?? 0) > 60 },
  {
    id: 'letter', emoji: '🔤', params: ['I', 'S', 'G', 'F', 'N', 'T', 'P'],
    text: l => `Find a plane flying to a country that starts with “${l}”`,
    test: (p, l) => regionName(routeOf(p)?.destination?.country_iso_name || '').toUpperCase().startsWith(l),
  },
  {
    id: 'continent', emoji: '🌍', params: ['AS', 'AF', 'AM'],
    text: c => `Find a plane flying to or from ${CONT_LABEL[c]}`,
    test: (p, c) => routeCountries(p).some(iso => CONT_GROUPS[c].includes(CONTINENT_OF[iso])),
  },
];

function mulberry32(a) {
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function dailyQuests(date) {
  const seed = [...date].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const rnd = mulberry32(seed);
  const pool = QUEST_POOL.filter(q => !q.near || nearCoverage(home));
  const picked = [];
  while (picked.length < 3 && pool.length) {
    const q = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    picked.push({ id: q.id, param: q.params ? q.params[Math.floor(rnd() * q.params.length)] : null });
  }
  return picked;
}

function ensureQuests() {
  const date = todayKey();
  if (kid.state.quests?.date !== date) {
    kid.state.quests = { date, list: dailyQuests(date), done: [], bonus: false };
    saveKid();
  }
  return kid.state.quests;
}

const questDef = id => QUEST_POOL.find(q => q.id === id);
const questText = q => {
  const d = questDef(q.id);
  return typeof d.text === 'function' ? d.text(q.param) : d.text;
};

function checkQuests(p) {
  if (!kid.state) return;
  const qs = ensureQuests();
  for (const q of qs.list) {
    if (qs.done.includes(q.id)) continue;
    let ok = false;
    try { ok = questDef(q.id).test(p, q.param); } catch {}
    if (!ok) continue;
    qs.done.push(q.id);
    saveKid();
    toast({ emoji: questDef(q.id).emoji, title: 'Mission complete!', text: questText(q), big: true, speak: `Well done! Mission complete: ${questText(q)}` });
    addStars(1);
    if (qs.done.length === qs.list.length && !qs.bonus) {
      qs.bonus = true;
      saveKid();
      setTimeout(() => {
        toast({ emoji: '🏆', title: 'All missions done for today!', text: '+2 bonus stars', big: true });
        addStars(2);
      }, 3000);
    }
  }
  renderDockQuests();
}

function renderDockQuests() {
  if (!kid.state) return;
  const qs = ensureQuests();
  $('#dock-quests').textContent = `${qs.done.length}/${qs.list.length}`;
}

let questTarget = null;
on('select', ({ p, manual }) => {
  if (!manual) return;
  questTarget = p;
  checkQuests(p);
});
on('plane:info', p => { if (p === questTarget && selected === p) checkQuests(p); });
kid.ready.then(renderDockQuests);
on('progress:loaded', renderDockQuests);

PANELS.quests = () => {
  const qs = ensureQuests();
  const stars = kid.state.stars;
  const [min, name, emoji] = rankOf(stars);
  const next = nextRank(stars);
  openSheet(`
    <h2 class="sheet-title">🎯 Today's Missions</h2>
    <p class="sheet-lead">Find the right plane on the map and tap it!</p>
    <ul class="quests">${qs.list.map(q => {
      const done = qs.done.includes(q.id);
      return `<li class="${done ? 'done' : ''}"><span class="q-emoji">${questDef(q.id).emoji}</span><span class="q-text">${esc(questText(q))}</span><span class="q-check">${done ? '✅' : '⬜'}</span></li>`;
    }).join('')}</ul>
    <div class="rank-card"><span class="rank-emoji">${emoji}</span><div><b>${name}</b>
      <small>⭐ ${stars} ${next ? `· ${next[0] - stars} more to become “${next[1]}”` : '· the top rank!'}</small>
      <div class="bar"><i style="width:${next ? (stars - min) / (next[0] - min) * 100 : 100}%"></i></div></div></div>
    <h3>How to earn stars</h3>
    <ul class="how">
      <li>🎯 A mission — 1 ⭐, all three — 2 more ⭐</li>
      <li>🛂 A new country in your passport — 1 ⭐</li>
      <li>🗼 Air Traffic Control game — up to 6 ⭐</li>
    </ul>
    <h3>Ranks</h3>
    <ul class="ranks">${RANKS.map(([m, n, e]) => `<li class="${stars >= m ? 'got' : ''}">${e} ${n} <small>${m} ⭐</small></li>`).join('')}</ul>
    <p class="sheet-note">New missions tomorrow!</p>
    <div class="progress-io">
      <button class="loc-alt" data-action="export">💾 Save progress to a file</button>
      <label class="loc-alt">📂 Load progress from a file<input type="file" accept="application/json,.json" data-action="import" hidden></label>
    </div>`, body => {
      body.querySelector('[data-action="export"]').addEventListener('click', exportProgress);
      body.querySelector('[data-action="import"]').addEventListener('change', e => {
        const f = e.target.files?.[0];
        if (f) importProgress(f);
        closeSheet();
      });
    });
};
