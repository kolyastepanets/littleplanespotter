'use strict';

const CRUISES = [
  { id: 'HJEDbW9XhX8', start: 0, end: 225, times: ['day', 'evening'], title: 'A real Airbus A320 flight above the clouds and the Alps', credit: 'theskydesk' },
  { id: 'r_jtQvs2peQ', start: 0, end: 107, times: ['day'], title: 'A real Boeing 747 flying over the Himalayas', credit: 'JumboJetPilot' },
  { id: '3_2yZr6Wgjc', start: 0, end: 92, times: ['day'], title: 'A real Airbus A340 flying above the clouds', credit: 'Sky from the Cockpit' },
  { id: 'o9gpFwNY-Oo', start: 0, end: 31, times: ['day'], title: 'A real Boeing 787 over the Atlantic, with two big planes ahead', credit: 'Globetrekker Aviation' },
  { id: 'R_iRGQoU6yg', start: 5, end: 108, times: ['day', 'evening'], title: 'A real flight over the Alps at sunset', credit: 'cloudsurfer' },
  { id: 'EtUfz1mXhoQ', start: 6, end: 86, times: ['evening'], title: 'A real Boeing 737 at sunset over the Alps', credit: 'GreatFlyer' },
  { id: 'qL9ldx_PC-w', start: 7, end: 55, times: ['evening'], title: 'A real Boeing 747 flying into the sunset', credit: 'Phil Wilco737' },
  { id: 'whQ4_I0-KNc', start: 28, end: 92, times: ['night'], title: 'Northern lights seen from a real cockpit', credit: 'High Pressure Aviation Films' },
  { id: 'MS9k-IW_L5E', start: 0, end: 25, times: ['night'], title: 'A real Airbus A320 flying at night under the stars', credit: 'The Mach Flyer' },
].map(v => ({ ...v, emoji: '☁️' }));
let cruiseQueue = [];
let cruiseQueueTime = null;
let lastCruiseId = null;

function nextCruise() {
  const time = partOfDay();
  if (!cruiseQueue.length || cruiseQueueTime !== time) {
    const pool = CRUISES.filter(v => v.times.includes(time));
    cruiseQueue = pool.length ? pool : [...CRUISES];
    cruiseQueueTime = time;
    for (let i = cruiseQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cruiseQueue[i], cruiseQueue[j]] = [cruiseQueue[j], cruiseQueue[i]];
    }
    if (cruiseQueue.length > 1 && cruiseQueue[0].id === lastCruiseId) cruiseQueue.push(cruiseQueue.shift());
  }
  const v = cruiseQueue.shift();
  lastCruiseId = v.id;
  return v;
}

const TIME_EMOJI = { day: '☀️', evening: '🌇', night: '🌙' };
const LANDINGS = [
  { id: 'JIsjBl3aphQ', family: '757', type: 'Boeing 757', times: ['day'], dir: 270, start: 0, touchdown: 267, end: 281, credit: 'Little Biplane' },
  { id: 'MTruF6nj4jU', family: 'A320', type: 'Airbus A319', times: ['evening', 'day'], dir: 270, start: 1190, touchdown: 1495, end: 1515, credit: 'Approach and Departure Videos' },
  { id: 'q0JQThyEI9g', family: 'A320', type: 'Airbus A320', times: ['night'], dir: 270, start: 12, touchdown: 124, end: 152, credit: 'Peter Burns' },
  { id: 'W-oHREKMIFs', family: 'A320', type: 'Airbus A320', times: ['day'], dir: 90, start: 900, touchdown: 1203, end: 1250, credit: 'Approach and Departure Videos' },
  { id: 'RzT8q5AQUn8', family: 'A350', type: 'Airbus A350', times: ['day'], dir: 270, start: 2, touchdown: 87, end: 148, credit: 'Aviation Addict' },
  { id: 'ecEkBULBpEE', family: '777', type: 'Boeing 777', times: ['day'], dir: 270, start: 15, touchdown: 468, end: 484, credit: 'TT Aviation' },
  { id: 'fh-cKswEs2w', family: '787', type: 'Boeing 787 Dreamliner', times: ['day'], dir: 270, start: 0, touchdown: 93, end: 150, credit: 'SDTV Live' },
  { id: 'FC_vtmqinCw', family: 'A380', type: 'Airbus A380', times: ['day'], dir: 270, start: 1350, touchdown: 1708, end: 1740, credit: 'Just Planes' },
  { id: '-HO0IPMrh0Y', family: 'A220', type: 'Airbus A220', times: ['day'], dir: 270, start: 165, touchdown: 283, end: 320, credit: 'Dominic Neil Hug' },
  { id: 'SSz9E4mDRjw', family: '737', type: 'Boeing 737 MAX', times: ['day'], dir: 270, start: 1165, touchdown: 1208, end: 1238, credit: 'Just Planes' },
  { id: 'QfpZ6N4autw', family: '737', type: 'Boeing 737', times: ['night'], dir: 270, start: 20, touchdown: 503, end: 540, credit: 'PilotsTubeHD' },
].map(v => ({ ...v, emoji: TIME_EMOJI[v.times[0]], title: `A real ${v.type} landing at Heathrow` }));
const DEFAULT_LANDING = { day: 'JIsjBl3aphQ', evening: 'MTruF6nj4jU', night: 'q0JQThyEI9g' };
const FAMILY_OF = {
  A318: 'A320', A319: 'A320', A320: 'A320', A321: 'A320', A19N: 'A320', A20N: 'A320', A21N: 'A320',
  B752: '757', B753: '757',
  A359: 'A350', A35K: 'A350',
  B772: '777', B773: '777', B77L: '777', B77W: '777', B778: '777', B779: '777',
  B788: '787', B789: '787', B78X: '787',
  A388: 'A380',
  BCS1: 'A220', BCS3: 'A220',
  B733: '737', B734: '737', B735: '737', B737: '737', B738: '737', B739: '737', B37M: '737', B38M: '737', B39M: '737', B3XM: '737',
};

function sunElevation(date, lat, lon) {
  const d = date.getTime() / 86400000 - 10957.5;
  const g = (357.529 + .98560028 * d) * RAD;
  const q = 280.459 + .98564736 * d;
  const l = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - .00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const dec = Math.asin(Math.sin(e) * Math.sin(l));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = (gmst * 15 + lon) * RAD - ra;
  return Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(ha)) / RAD;
}

function partOfDay(now = new Date()) {
  const [lat, lon] = FALLBACK_CENTER;
  const elev = sunElevation(now, lat, lon);
  if (elev > 8) return 'day';
  if (elev > -6) return now.getHours() >= 12 ? 'evening' : 'day';
  return 'night';
}

function landingAtHeathrow(p) {
  const ft = altFt(p);
  if (ft == null || p.alt === 'ground' || ft > 12000) return false;
  const d = toAirportKm(p);
  if (d > 100) return false;
  const toUs = goingToAirport(p);
  if (toUs) return phaseOf(p) !== 'up';
  if (toUs === false || phaseOf(p) !== 'down' || p.track == null || d > 60) return false;
  const off = Math.abs(((gcBearing([p.disp.lat, p.disp.lon], ATC_AIRPORT.pos) / RAD - p.track + 540) % 360) - 180);
  return off < 60;
}

function landingSceneFor(p) {
  const family = FAMILY_OF[p.info.icaoType];
  const time = partOfDay();
  const dir = heathrowFlow();
  const score = v => (v.times[0] === time ? 2 : 0) + (v.dir === dir ? 5 : 0);
  const sameType = LANDINGS.filter(v => v.family === family && v.times.includes(time));
  const pick = sameType.length ? sameType.reduce((best, v) => (score(v) > score(best) ? v : best)) : LANDINGS.find(v => v.id === DEFAULT_LANDING[time]);
  return { ...pick, emoji: TIME_EMOJI[time], sameType: sameType.length > 0 };
}

const sceneFor = p => (landingAtHeathrow(p) ? landingSceneFor(p) : nextCruise());

const LHR_RUNWAYS = [
  { id: '27R', thr: [51.477681, -0.433227], hdg: 270 },
  { id: '27L', thr: [51.464957, -0.434048], hdg: 270 },
  { id: '09L', thr: [51.47749, -0.48501], hdg: 90 },
  { id: '09R', thr: [51.46478, -0.48235], hdg: 90 },
];
const AIM_POINT_KM = .4;
const FINAL_SPEED_MS = 70;
const DECEL_KM = 8;
const LHR_ELEVATION_FT = 83;
const TAXI_MS = 15;
const ROLLOUT_DECEL = 2.2;
const angleDiff = (a, b) => Math.abs((((a - b) % 360) + 540) % 360 - 180);
let lhrFlow = { dir: 270, at: -Infinity };

function heathrowFlow() {
  const now = performance.now();
  if (now - lhrFlow.at < 30000) return lhrFlow.dir;
  let west = 0, east = 0;
  for (const p of planes.values()) {
    const ft = altFt(p);
    if (ft == null || p.alt === 'ground' || ft > 4000 || p.track == null || phaseOf(p) !== 'down' || toAirportKm(p) > 20) continue;
    if (angleDiff(p.track, 270) < 20) west++;
    else if (angleDiff(p.track, 90) < 20) east++;
  }
  lhrFlow = { dir: west || east ? (west >= east ? 270 : 90) : lhrFlow.dir, at: now };
  return lhrFlow.dir;
}

function touchdownEta(p) {
  const dir = heathrowFlow();
  let best = null;
  for (const rw of LHR_RUNWAYS) {
    if (rw.hdg !== dir) continue;
    const sign = rw.hdg === 270 ? 1 : -1;
    const kmPerLon = 111.32 * Math.cos(rw.thr[0] * RAD);
    const tdLon = rw.thr[1] - sign * AIM_POINT_KM / kmPerLon;
    const along = sign * (p.disp.lon - tdLon) * kmPerLon;
    const cross = Math.abs(p.disp.lat - rw.thr[0]) * 110.57;
    if (!best || cross < best.cross) best = { rw, along, cross, td: [rw.thr[0], tdLon] };
  }
  const towards = p.track == null ? 180 : angleDiff(p.track, gcBearing([p.disp.lat, p.disp.lon], best.td) / RAD);
  const pathKm = best.along > 0 ? best.along + Math.max(0, best.cross - .5) : Math.abs(best.along) * 2 + best.cross + 8;
  const v0 = (p.gs ?? 160) * .514444, vf = Math.min(FINAL_SPEED_MS, v0);
  const glideFt = pathKm * 1000 * Math.tan(3 * RAD) * 3.281 + LHR_ELEVATION_FT + 1500;
  return {
    seconds: secondsForPath(pathKm, v0, vf),
    pathKm,
    kmAt: seconds => pathForSeconds(seconds, v0, vf),
    runway: best.rw.id,
    lined: best.along > 0 && best.cross < 6 && towards < 50 && (altFt(p) ?? 0) <= glideFt,
  };
}

function secondsForPath(km, v0, vf) {
  if (km <= DECEL_KM) return km * 1000 / ((v0 + 10 * vf) / 11);
  return (km - DECEL_KM) * 1000 / ((v0 + vf) / 2) + DECEL_KM * 1000 / ((v0 + 10 * vf) / 11);
}

function pathForSeconds(sec, v0, vf) {
  const near = DECEL_KM * 1000 / ((v0 + 10 * vf) / 11);
  if (sec <= near) return sec * ((v0 + 10 * vf) / 11) / 1000;
  return DECEL_KM + (sec - near) * ((v0 + vf) / 2) / 1000;
}

const syncs = new Set();
const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

function startSync(player, scene, p, ui) {
  const s = { player, scene, p, ui, state: 'new', eta: null, at: -Infinity, rate: 1, suspended: false, kickAt: -Infinity };
  syncs.add(s);
  updateSync(s, performance.now());
  return s;
}

function stopSync(s) {
  if (s) syncs.delete(s);
}

function finishSync(s) {
  if (!s || s.state === 'done') return;
  s.state = 'done';
  s.player.pauseVideo?.();
  s.ui.wait.hidden = true;
  s.ui.wait.parentElement.classList.remove('waiting');
  s.ui.status.textContent = '✅ Landed! Welcome to Heathrow!';
  s.p.landed = true;
  if (selected === s.p) renderFacts(s.p);
}

function updateSync(s, now) {
  if (s.suspended || s.state === 'done') return;
  const { player, scene, p, ui } = s;
  if (!p.gone && p.base.t > s.at) {
    s.eta = touchdownEta({ ...p, disp: { lat: p.base.lat, lon: p.base.lon } });
    s.at = p.base.t;
    s.fix = { alt: altFt(p), gs: p.gs };
  }
  if (!s.eta) return;
  const eta = s.eta.seconds - (now - s.at) / 1000;
  const target = scene.touchdown - eta;
  if (target < scene.start || (!s.eta.lined && eta > 90 && s.state !== 'playing')) {
    if (s.state === 'playing') player.pauseVideo();
    s.state = 'waiting';
    const startKm = Math.round(s.eta.kmAt(scene.touchdown - scene.start));
    ui.wait.hidden = false;
    ui.wait.parentElement.classList.add('waiting');
    const ready = s.eta.lined && target < scene.start;
    ui.wait.querySelector('b').textContent = ready ? `Video starts in ${mmss(scene.start - target)}` : 'The plane is still turning towards the runway';
    ui.wait.querySelector('small').textContent = ready
      ? `It begins when the plane is about ${startKm} km from runway ${s.eta.runway}. Right now it is ${Math.round(s.eta.pathKm)} km away.`
      : `The video begins when it lines up with runway ${s.eta.runway}, about ${startKm} km before landing.`;
    ui.status.textContent = ready ? `⏳ Waiting for the real plane · touchdown in ${mmss(eta)}` : '⏳ Waiting for the real plane to line up';
    return;
  }
  ui.wait.hidden = true;
  ui.wait.parentElement.classList.remove('waiting');
  if (target >= scene.end) return finishSync(s);
  const state = player.getPlayerState?.();
  const stalled = state === YT.PlayerState.UNSTARTED || state === YT.PlayerState.CUED;
  if (s.state !== 'playing' || (stalled && now - s.kickAt > 5000)) {
    player.seekTo(target, true);
    player.playVideo();
    s.state = 'playing';
    s.kickAt = now;
  } else if (state === YT.PlayerState.PLAYING) {
    const drift = player.getCurrentTime() - target;
    if (eta > 15 && Math.abs(drift) > 12) player.seekTo(target, true);
    const rate = eta <= 15 ? 1 : drift > 4 ? .75 : drift < -4 ? 1.25 : 1;
    if (rate !== s.rate) {
      player.setPlaybackRate(rate);
      s.rate = rate;
    }
  }
  ui.status.textContent = eta > 1 ? `🔄 In time with the real plane · touchdown in ${mmss(eta)}` : '🛬 Touchdown!';
}

on('tick', now => { for (const s of syncs) updateSync(s, now); });

let ytApi = null;
const observedBoxes = new WeakSet();
function loadYouTube() {
  return ytApi ??= new Promise(resolve => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT);
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.append(s);
  });
}

function fitCover(box) {
  const f = box.querySelector('iframe');
  if (!f) return;
  const w = box.clientWidth, h = box.clientHeight;
  const vw = Math.max(w, h * 16 / 9);
  f.style.width = `${Math.ceil(vw)}px`;
  f.style.height = `${Math.ceil(Math.max(vw * 9 / 16, h))}px`;
}

async function mountVideo(box, scene, onFail, { synced = false, onEnded, next, onScene } = {}) {
  const YT = await loadYouTube();
  box.innerHTML = '';
  const holder = document.createElement('div');
  box.append(holder);
  if (!observedBoxes.has(box)) {
    observedBoxes.add(box);
    new ResizeObserver(() => fitCover(box)).observe(box);
  }
  let retried = false;
  let skips = 0;
  const playNext = target => {
    scene = next();
    target.loadVideoById({ videoId: scene.id, startSeconds: scene.start, endSeconds: scene.end });
    onScene?.(scene);
  };
  return new Promise(resolve => {
    const player = new YT.Player(holder, {
      videoId: scene.id,
      host: 'https://www.youtube-nocookie.com',
      playerVars: {
        autoplay: synced ? 0 : 1, mute: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3,
        modestbranding: 1, playsinline: 1, rel: 0, start: scene.start, end: scene.end,
      },
      events: {
        onReady: e => {
          e.target.mute();
          fitCover(box);
          if (synced) return resolve(player);
          e.target.playVideo();
          const kick = tries => setTimeout(() => {
            const state = e.target.getPlayerState?.();
            if (tries > 0 && (state === YT.PlayerState.UNSTARTED || state === YT.PlayerState.CUED)) {
              e.target.seekTo(scene.start, true);
              e.target.playVideo();
              kick(tries - 1);
            }
          }, 3000);
          kick(4);
          resolve(player);
        },
        onError: e => {
          if (next && skips < CRUISES.length) {
            skips++;
            return playNext(e.target);
          }
          if (retried || [2, 100, 101, 150].includes(e.data)) return onFail?.(e.data);
          retried = true;
          e.target.cueVideoById({ videoId: scene.id, startSeconds: scene.start, endSeconds: scene.end });
          if (!synced) e.target.playVideo();
        },
        onStateChange: e => {
          if (e.data !== YT.PlayerState.ENDED) return;
          if (synced) return onEnded?.();
          if (next) {
            skips = 0;
            return playNext(e.target);
          }
          e.target.seekTo(scene.start, true);
          e.target.playVideo();
        },
      },
    });
  });
}

function toggleSound(player, button) {
  if (!player) return false;
  const turnOn = player.isMuted();
  if (turnOn) {
    player.unMute();
    player.setVolume(80);
  } else {
    player.mute();
  }
  button.setAttribute('aria-pressed', turnOn);
  return true;
}

let cardVideo = { p: null, player: null, sync: null, scene: null };
const cardSyncUi = () => ({ status: $('#c-video-sync'), wait: $('#c-video-wait') });

function resetCardVideo() {
  stopSync(cardVideo.sync);
  cardVideo.player?.destroy();
  cardVideo = { p: null, player: null, sync: null, scene: null };
  $('#c-video-sync').textContent = '';
  $('#c-video-wait').hidden = true;
  $('#c-video').classList.remove('waiting');
  $('#c-video-box').innerHTML = '';
  $('#c-video').hidden = true;
  $('#c-photo').hidden = false;
  $('#c-video-sound').setAttribute('aria-pressed', false);
}

on('card', ({ p, fresh }) => {
  if (fresh && cardVideo.p !== p) resetCardVideo();
  if (cardVideo.p !== p && !landingAtHeathrow(p)) return;
  const scene = landingSceneFor(p);
  if (cardVideo.p === p && (cardVideo.scene?.id === scene.id || cardVideo.sync?.state === 'done')) return;
  if (cardVideo.p === p) resetCardVideo();
  cardVideo.p = p;
  cardVideo.scene = scene;
  $('#c-photo').hidden = true;
  $('#c-video').hidden = false;
  $('#c-video-title').textContent = scene.sameType
    ? `${scene.emoji} The same kind of plane — ${/^[AEIOU]/.test(scene.type) ? 'an' : 'a'} ${scene.type} landing at Heathrow!`
    : `${scene.emoji} What pilots see landing at Heathrow`;
  $('#c-video-credit').textContent = `${scene.title} · video: ${scene.credit} on YouTube`;
  const onFail = () => { if (cardVideo.p === p) resetCardVideo(); };
  mountVideo($('#c-video-box'), scene, onFail, { synced: true, onEnded: () => finishSync(cardVideo.sync) }).then(player => {
    if (cardVideo.p !== p) return player.destroy();
    cardVideo.player = player;
    cardVideo.sync = startSync(player, scene, p, cardSyncUi());
    if (ck.p) suspendCardVideo(true);
  });
});

const landingVideoActive = p => cardVideo.p === p && !!cardVideo.sync;

function landingSim(p) {
  const s = [cardVideo.sync, ck.sync].find(x => x && x.p === p && x.eta && x.fix);
  if (!s) return null;
  const now = performance.now();
  const e = s.eta.seconds - (now - s.at) / 1000;
  if (e > 35 && !p.gone && now - p.base.t < 3000) return null;
  const v0 = (s.fix.gs ?? 140) * .514444, vf = Math.min(FINAL_SPEED_MS, v0);
  if (e > 0) {
    const ratio = Math.max(0, Math.min(1, s.eta.kmAt(e) / Math.max(s.eta.pathKm, .01)));
    const aboveRunway = Math.max(0, (s.fix.alt ?? LHR_ELEVATION_FT) - LHR_ELEVATION_FT);
    const speed = vf + (v0 - vf) * ratio;
    return { alt: Math.round(LHR_ELEVATION_FT + aboveRunway * ratio), gs: speed / .514444, rate: -speed * Math.tan(3 * RAD) * 196.85 };
  }
  return { alt: 'ground', gs: Math.max(TAXI_MS, vf + ROLLOUT_DECEL * e) / .514444, rate: 0 };
}

function suspendCardVideo(paused) {
  const s = cardVideo.sync;
  if (!s) return;
  s.suspended = paused;
  if (paused) return s.player.pauseVideo?.();
  if (s.state !== 'done') s.state = 'new';
  updateSync(s, performance.now());
}
on('card:close', resetCardVideo);
$('#c-video-sound').addEventListener('click', () => toggleSound(cardVideo.player, $('#c-video-sound')));
