'use strict';

const CK_RADAR_KM = 40;
const CK_ALT_MAX = 13000;
const CK_SPEED_MAX = 1000;
const CK_DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const ck = { p: null, raf: 0, last: 0, v: null, clouds: [], audio: null, goneAt: 0, player: null, sync: null };

const lerp = (a, b, k) => a + (b - a) * k;
const angleLerp = (a, b, k) => a + ((((b - a) % 360) + 540) % 360 - 180) * k;
const mix = (c1, c2, t) => {
  const a = c1.match(/\w\w/g).map(h => parseInt(h, 16)), b = c2.match(/\w\w/g).map(h => parseInt(h, 16));
  return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',')})`;
};

function speedGauge() {
  const ticks = [];
  for (let v = 0; v <= CK_SPEED_MAX; v += 50) {
    const a = (-135 + v / CK_SPEED_MAX * 270) * RAD, major = v % 200 === 0;
    const r1 = major ? 70 : 76, r2 = 84;
    ticks.push(`<line x1="${100 + r1 * Math.sin(a)}" y1="${100 - r1 * Math.cos(a)}" x2="${100 + r2 * Math.sin(a)}" y2="${100 - r2 * Math.cos(a)}" stroke="#fff" stroke-width="${major ? 3 : 1.5}"/>`);
    if (major) ticks.push(`<text x="${100 + 56 * Math.sin(a)}" y="${104 - 56 * Math.cos(a)}" class="g-num">${v}</text>`);
  }
  const mark = (v, e) => {
    const a = (-135 + v / CK_SPEED_MAX * 270) * RAD;
    return `<text x="${100 + 96 * Math.sin(a)}" y="${106 - 96 * Math.cos(a)}" class="g-emoji">${e}</text>`;
  };
  return `<svg viewBox="-10 -10 220 220">
    <circle cx="100" cy="100" r="88" class="g-face"/>${ticks.join('')}${mark(100, '🚗')}${mark(300, '🚄')}
    <g id="ck-speed-needle"><line x1="100" y1="112" x2="100" y2="26" class="g-needle"/></g><circle cx="100" cy="100" r="7" fill="#f8fafc"/>
    <text x="100" y="134" class="g-big" id="ck-speed-val">0</text><text x="100" y="172" class="g-unit">km/h</text></svg>`;
}

const altY = m => 190 - Math.sqrt(Math.max(0, Math.min(m, CK_ALT_MAX)) / CK_ALT_MAX) * 180;

function altTape() {
  const y = altY;
  const mark = (m, e, label) => `<g transform="translate(0 ${y(m)})"><line x1="34" x2="46" stroke="#fff" stroke-width="2"/><text x="52" y="5" class="t-label">${e} ${label}</text></g>`;
  return `<svg viewBox="0 0 200 200">
    <defs><linearGradient id="ck-tape" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#4ade80"/><stop offset=".12" stop-color="#7dd3fc"/><stop offset="1" stop-color="#1e3a8a"/></linearGradient></defs>
    <rect x="18" y="10" width="16" height="180" rx="8" fill="url(#ck-tape)"/>
    ${mark(0, '🏠', 'ground')}${mark(330, '🗼', 'Eiffel Tower')}${mark(2000, '☁️', 'clouds')}${mark(8849, '🏔️', 'Everest')}${mark(12000, '🚀', 'very high!')}
    <g id="ck-alt-plane"><text x="0" y="6" class="t-plane">✈️</text></g></svg>`;
}

function compass() {
  const ticks = [];
  for (let d = 0; d < 360; d += 10) {
    const a = d * RAD, major = d % 90 === 0;
    ticks.push(`<line x1="${100 + (major ? 66 : 72) * Math.sin(a)}" y1="${100 - (major ? 66 : 72) * Math.cos(a)}" x2="${100 + 80 * Math.sin(a)}" y2="${100 - 80 * Math.cos(a)}" stroke="#fff" stroke-width="${major ? 3 : 1.2}"/>`);
  }
  const letter = (d, t, c = '#fff') => `<text x="${100 + 52 * Math.sin(d * RAD)}" y="${108 - 52 * Math.cos(d * RAD)}" class="c-letter" fill="${c}">${t}</text>`;
  return `<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" class="g-face"/>
    <g id="ck-rose">${ticks.join('')}${letter(0, 'N', '#f87171')}${letter(90, 'E')}${letter(180, 'S')}${letter(270, 'W')}</g>
    <path d="M100 4 l8 14 h-16z" fill="#facc15"/><text x="100" y="112" class="c-plane">✈️</text></svg>`;
}

function radar() {
  return `<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" class="g-face radar-face"/>
    <circle cx="100" cy="100" r="29" class="r-ring"/><circle cx="100" cy="100" r="58" class="r-ring"/><circle cx="100" cy="100" r="87" class="r-ring"/>
    <line x1="100" y1="12" x2="100" y2="188" class="r-ring"/><line x1="12" y1="100" x2="188" y2="100" class="r-ring"/>
    <g class="r-sweep"><path d="M100 100 L100 12 A88 88 0 0 1 162 38 Z" fill="url(#ck-sweep)"/></g>
    <defs><linearGradient id="ck-sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4ade80" stop-opacity=".45"/><stop offset="1" stop-color="#4ade80" stop-opacity="0"/></linearGradient></defs>
    <g id="ck-blips"></g><path d="M100 90 l7 16 -7 -4 -7 4z" fill="#facc15"/></svg>`;
}

function cockpitHtml() {
  return `
    <div class="ck-window" id="ck-window">
      <div class="ck-video" id="ck-video"></div>
      <div class="ck-world" id="ck-world"><div class="ck-sky" id="ck-sky"></div><div class="ck-ground" id="ck-ground"></div><div class="ck-deck" id="ck-deck"></div><div id="ck-cloud-layer"></div></div>
      <div class="ck-frame"></div>
      <div class="ck-symbol"><i></i><b></b><i></i></div>
      <div class="ck-hud"><b id="ck-title"></b><span id="ck-route"></span><small class="ck-scene" id="ck-scene"></small><small class="ck-scene" id="ck-sync"></small></div>
      <div class="v-wait" id="ck-wait" hidden><span>⏳</span><b></b><small></small></div>
      <div class="ck-msg" id="ck-msg" hidden></div>
      <div class="ck-buttons"><button class="tool sound-toggle" id="ck-sound" aria-pressed="false" title="Sound">🔊</button><button class="tool" id="ck-exit" title="Leave the cockpit">✕</button></div>
    </div>
    <div class="ck-panel">
      <div class="gauge"><h4>Speed</h4>${speedGauge()}<p id="ck-speed-hint"></p></div>
      <div class="gauge"><h4>Height</h4>${altTape()}<p><b id="ck-alt-val"></b> <span id="ck-vario"></span></p></div>
      <div class="gauge"><h4>Compass</h4>${compass()}<p id="ck-dir"></p></div>
      <div class="gauge"><h4>Radar</h4>${radar()}<p id="ck-radar-txt"></p></div>
    </div>`;
}

function spawnCloud(c, fresh) {
  c.t = fresh ? Math.random() : 0;
  c.side = Math.random() < .5 ? -1 : 1;
  c.spread = .2 + Math.random() * .9;
  c.lift = .3 + Math.random() * .7;
}

function openCockpit(p) {
  if (tourTimer) setTour(false);
  ck.p = p;
  ck.goneAt = 0;
  ck.v = { gs: p.gs ?? 0, alt: altFt(p) ?? 0, hdg: p.track ?? 0, vs: p.rate ?? 0, bank: 0, pitch: 0, lastTrack: p.track ?? 0, turn: 0 };
  const el = $('#cockpit');
  el.innerHTML = cockpitHtml();
  el.hidden = false;
  const layer = $('#ck-cloud-layer');
  ck.clouds = Array.from({ length: 9 }, () => {
    const c = { el: document.createElement('div') };
    c.el.className = 'ck-cloud';
    layer.append(c.el);
    spawnCloud(c, true);
    return c;
  });
  $('#ck-exit').addEventListener('click', closeCockpit);
  $('#ck-sound').addEventListener('click', toggleEngine);
  const rt = routeOf(p);
  $('#ck-title').textContent = `🧑‍✈️ You are flying the ${p.color.name.toLowerCase()} ${kindWord(p)}${airlineOf(p) ? ` · ${airlineOf(p)}` : ''}`;
  $('#ck-route').textContent = rt ? `${cityOf(rt.origin)} → ${cityOf(rt.destination)}` : (p.flight || '');
  suspendCardVideo(true);
  const scene = sceneFor(p);
  const synced = scene.touchdown != null;
  const onFail = () => {
    if (ck.p !== p) return;
    stopSync(ck.sync);
    $('#ck-window').classList.remove('video');
    $('#ck-scene').textContent = '';
    $('#ck-sync').textContent = '';
    $('#ck-wait').hidden = true;
  };
  const showScene = s => { $('#ck-scene').textContent = `🎬 ${s.title} · video: ${s.credit}`; };
  const playlist = synced ? {} : { next: nextCruise, onScene: s => { if (ck.p === p) showScene(s); } };
  mountVideo($('#ck-video'), scene, onFail, { synced, onEnded: () => finishSync(ck.sync), ...playlist }).then(player => {
    if (ck.p !== p) return player.destroy();
    ck.player = player;
    $('#ck-window').classList.add('video');
    showScene(scene);
    if (synced) ck.sync = startSync(player, scene, p, { status: $('#ck-sync'), wait: $('#ck-wait') });
  });
  ck.last = performance.now();
  cancelAnimationFrame(ck.raf);
  ck.raf = requestAnimationFrame(cockpitFrame);
  if (voiceOn) say(`Welcome to the cockpit, Captain! ${rt ? `We are flying from ${cityOf(rt.origin)} to ${cityOf(rt.destination)}.` : ''}`);
}

function closeCockpit() {
  cancelAnimationFrame(ck.raf);
  stopEngine();
  stopSync(ck.sync);
  ck.sync = null;
  ck.player?.destroy();
  ck.player = null;
  suspendCardVideo(false);
  ck.p = null;
  $('#cockpit').hidden = true;
  $('#cockpit').innerHTML = '';
}

function cockpitFrame(now) {
  const p = ck.p;
  if (!p) return;
  const dt = Math.min((now - ck.last) / 1000, .25);
  ck.last = now;
  const v = ck.v, k = 1 - Math.exp(-dt * 2);
  if (p.gone && !ck.goneAt && !ck.sync) {
    ck.goneAt = now;
    $('#ck-msg').hidden = false;
    $('#ck-msg').textContent = 'The plane flew too far away — our antenna can’t hear it any more 👋';
    if (voiceOn) say('The plane flew too far away. Bye bye!');
  }
  if (ck.goneAt && now - ck.goneAt > 3500) return closeCockpit();

  const q = withSim(p);
  const track = p.track ?? v.hdg;
  const turnRate = ((((track - v.lastTrack) % 360) + 540) % 360 - 180) / Math.max(dt, .001);
  v.lastTrack = track;
  v.turn = lerp(v.turn, Math.max(-6, Math.min(6, turnRate)), 1 - Math.exp(-dt * 1.5));
  v.gs = lerp(v.gs, q.gs ?? v.gs, k);
  v.alt = lerp(v.alt, q.alt === 'ground' ? 0 : (altFt(q) ?? v.alt), k);
  v.vs = lerp(v.vs, q.rate ?? 0, k);
  v.hdg = angleLerp(v.hdg, track, k);
  const ms = v.gs * .514444;
  const bank = Math.max(-35, Math.min(35, Math.atan(ms * v.turn * RAD / 9.81) / RAD));
  const pitch = Math.max(-12, Math.min(15, Math.atan2(v.vs * .00508, Math.max(ms, 30)) / RAD * 1.6));
  v.bank = lerp(v.bank, bank, k);
  v.pitch = lerp(v.pitch, pitch, k);

  const altM = v.alt * .3048, hi = Math.min(altM / 11000, 1);
  $('#ck-world').style.transform = `rotate(${-v.bank}deg) translateY(${v.pitch * 6}px)`;
  $('#ck-sky').style.background = `linear-gradient(to bottom, ${mix('1e3a8a', '0b1d4f', hi)}, ${mix('7dd3fc', '60a5fa', hi)})`;
  $('#ck-ground').style.background = `linear-gradient(to bottom, ${mix('86efac', 'cbd5e1', hi)}, ${mix('3f6212', '64748b', hi)})`;
  const above = altM > 2600, inside = altM > 1400 && altM <= 2600;
  $('#ck-deck').style.opacity = above ? Math.min(1, (altM - 2600) / 1500) * .9 : 0;
  $('#ck-window').classList.toggle('in-cloud', inside);

  const flow = (.08 + v.gs / 450 * .25) * dt;
  for (const c of ck.clouds) {
    c.t += flow * (.7 + c.lift * .6);
    if (c.t >= 1) spawnCloud(c, false);
    const t = c.t, e = t * t;
    const x = 50 + c.side * c.spread * e * 70;
    const yOff = (above ? 1 : -1) * (3 + c.lift * e * 40);
    c.el.style.transform = `translate(-50%, -50%) scale(${.15 + e * 2.2})`;
    c.el.style.left = `${x}%`;
    c.el.style.top = `${50 + yOff}%`;
    c.el.style.opacity = Math.min(1, t * 4) * Math.min(1, (1 - t) * 3) * (altM < 200 ? .3 : .95);
  }

  const kmh = v.gs * 1.852;
  $('#ck-speed-needle').setAttribute('transform', `rotate(${-135 + Math.min(kmh, CK_SPEED_MAX) / CK_SPEED_MAX * 270} 100 100)`);
  $('#ck-speed-val').textContent = Math.round(kmh);
  const cars = Math.round(kmh / 100);
  $('#ck-speed-hint').textContent = cars >= 2 ? `${cars} times faster than a car 🚗` : 'as fast as a car 🚗';

  $('#ck-alt-plane').setAttribute('transform', `translate(14 ${altY(altM)})`);
  $('#ck-alt-val').textContent = altM >= 1000 ? `${(altM / 1000).toFixed(1)} km` : `${Math.round(altM / 10) * 10} m`;
  const vsMs = v.vs * .00508;
  $('#ck-vario').textContent = q.alt === 'ground' ? '🛞 on the runway' : vsMs > 1 ? `⬆️ climbing ${Math.round(vsMs)} m/s` : vsMs < -1 ? `⬇️ descending ${Math.round(-vsMs)} m/s` : '➡️ level';

  $('#ck-rose').setAttribute('transform', `rotate(${-v.hdg} 100 100)`);
  const hdg = ((Math.round(v.hdg) % 360) + 360) % 360;
  $('#ck-dir').textContent = `Flying ${CK_DIRS[Math.round(hdg / 45) % 8]} · ${hdg}°`;

  if (!ck.radarAt || now - ck.radarAt > 500) {
    ck.radarAt = now;
    renderRadar(p, v.hdg);
  }
  if (ck.audio) {
    const t = ck.audio.ctx.currentTime;
    ck.audio.filter.frequency.setTargetAtTime(220 + kmh * .55, t, .4);
    ck.audio.osc.frequency.setTargetAtTime(45 + kmh * .06, t, .4);
  }
  ck.raf = requestAnimationFrame(cockpitFrame);
}

function renderRadar(p, hdg) {
  const me = [p.disp.lat, p.disp.lon], myAlt = altFt(p) ?? 0;
  const blips = [];
  for (const o of planes.values()) {
    if (o === p) continue;
    const d = gcDist(me, [o.disp.lat, o.disp.lon]);
    if (d > CK_RADAR_KM) continue;
    const a = gcBearing(me, [o.disp.lat, o.disp.lon]) - hdg * RAD;
    const r = d / CK_RADAR_KM * 87;
    const x = 100 + r * Math.sin(a), y = 100 - r * Math.cos(a);
    const diff = ((altFt(o) ?? myAlt) - myAlt) * .3048;
    const arrow = diff > 300 ? '▲' : diff < -300 ? '▼' : '';
    blips.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="${o.color.hex}" stroke="#fff" stroke-width="2"/>${arrow ? `<text x="${(x + 9).toFixed(1)}" y="${(y + 4).toFixed(1)}" class="r-arrow">${arrow}</text>` : ''}`);
  }
  $('#ck-blips').innerHTML = blips.join('');
  $('#ck-radar-txt').textContent = blips.length ? `${blips.length} ${plural(blips.length, 'neighbour', 'neighbours')} within ${CK_RADAR_KM} km` : 'Nobody nearby — clear skies!';
}

function toggleEngine() {
  if (toggleSound(ck.player, $('#ck-sound'))) return;
  if (ck.audio) stopEngine();
  else startEngine();
  $('#ck-sound').setAttribute('aria-pressed', !!ck.audio);
}

function startEngine() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + .02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 400;
    const gain = ctx.createGain();
    gain.gain.value = .6;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 60;
    const oscGain = ctx.createGain();
    oscGain.gain.value = .025;
    noise.connect(filter);
    osc.connect(oscGain).connect(filter);
    filter.connect(gain).connect(ctx.destination);
    noise.start();
    osc.start();
    ck.audio = { ctx, filter, osc };
  } catch {
    ck.audio = null;
  }
}

function stopEngine() {
  ck.audio?.ctx.close();
  ck.audio = null;
}

document.addEventListener('keydown', e => { if (e.key === 'Escape' && ck.p) closeCockpit(); });
