'use strict';

const ROUTE_POINTS = 64;
let routeView = null;

function toVec([lat, lon]) {
  const a = lat * RAD, b = lon * RAD;
  return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)];
}

function greatCircle(from, to, n = ROUTE_POINTS) {
  const A = toVec(from), B = toVec(to);
  const d = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])));
  if (d < 1e-6) return [from, to];
  const pts = [];
  let prevLon = from[1];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const k1 = Math.sin((1 - f) * d) / Math.sin(d), k2 = Math.sin(f * d) / Math.sin(d);
    const x = k1 * A[0] + k2 * B[0], y = k1 * A[1] + k2 * B[1], z = k1 * A[2] + k2 * B[2];
    let lon = Math.atan2(y, x) / RAD;
    while (lon - prevLon > 180) lon -= 360;
    while (lon - prevLon < -180) lon += 360;
    prevLon = lon;
    pts.push([Math.atan2(z, Math.hypot(x, y)) / RAD, lon]);
  }
  return pts;
}

const airportPos = ap => (ap?.latitude != null && ap?.longitude != null ? [ap.latitude, ap.longitude] : null);

function fullRoute(p) {
  const rt = routeOf(p);
  const from = airportPos(rt?.origin), to = airportPos(rt?.destination);
  return from && to ? { rt, from, to } : null;
}

function pinIcon(emoji, ap, color) {
  return L.divIcon({
    className: 'route-pin', iconSize: [0, 0], iconAnchor: [0, 0],
    html: `<div class="rp" style="--c:${color}"><span class="rp-label">${emoji} <b>${esc(cityOf(ap))}</b> ${flag(ap.country_iso_name)}</span><i class="rp-dot"></i></div>`,
  });
}

function drawRouteView() {
  const v = routeView;
  for (const l of v.layers) map.removeLayer(l);
  const here = [v.p.disp.lat, v.p.disp.lon];
  const flown = greatCircle(v.from, here, 32), left = greatCircle(here, v.to, 32);
  const color = v.p.color.hex;
  v.layers = [
    L.polyline(flown, { color, weight: 5, opacity: .9, interactive: false }).addTo(map),
    L.polyline(left, { color, weight: 5, opacity: .9, dashArray: '2 12', lineCap: 'round', interactive: false }).addTo(map),
    L.marker(v.from, { interactive: false, keyboard: false, icon: pinIcon('🛫', v.rt.origin, color) }).addTo(map),
    L.marker(v.to, { interactive: false, keyboard: false, icon: pinIcon('🛬', v.rt.destination, color) }).addTo(map),
  ];
  return [...flown, ...left];
}

function routeNumbers(v) {
  const here = [v.p.disp.lat, v.p.disp.lon];
  const total = gcDist(v.from, v.to), flown = gcDist(v.from, here), toGo = gcDist(here, v.to);
  const pct = Math.max(0, Math.min(100, Math.round(flown / Math.max(flown + toGo, 1) * 100)));
  return { total: Math.round(total), flown: Math.round(flown), toGo: Math.round(toGo), pct };
}

function renderRouteInfo() {
  const v = routeView;
  const n = routeNumbers(v);
  const info = $('#c-route-info');
  info.hidden = false;
  info.innerHTML = `<b>${esc(cityOf(v.rt.origin))} → ${esc(cityOf(v.rt.destination))}: ${n.total.toLocaleString('en-GB')} km</b>
    <span class="ri-bar"><i style="width:${n.pct}%"></i></span>
    <small>Flown ${n.flown.toLocaleString('en-GB')} km · ${n.toGo.toLocaleString('en-GB')} km to go</small>`;
}

function fitRoute(points) {
  const card = $('#card');
  const wide = innerWidth >= 900;
  map.flyToBounds(L.latLngBounds(points), {
    paddingTopLeft: [wide ? 110 : 70, 170],
    paddingBottomRight: wide ? [card.offsetWidth + 110, 140] : [70, card.offsetHeight + 50],
    maxZoom: 9, duration: 1.2,
  });
}

function fadeOthers(on) {
  document.body.classList.toggle('route-view', on);
  for (const q of planes.values()) q.trail.setStyle({ opacity: on ? 0 : .5 });
}

function enterRouteView(p) {
  const r = fullRoute(p);
  if (!r) return;
  if (tourTimer) setTour(false);
  routeView = { p, ...r, layers: [], back: { center: map.getCenter(), zoom: map.getZoom() } };
  routeMode = true;
  fadeOthers(true);
  for (const l of routeLayers) map.removeLayer(l);
  routeLayers = [];
  renderRouteInfo();
  renderRouteButton(p);
  if (innerWidth < 900) $('#card').scrollTop = $('#c-route-btn').offsetTop - 12;
  fitRoute(drawRouteView());
  if (voiceOn) {
    const n = routeNumbers(routeView);
    say(`This plane is flying from ${cityOf(r.rt.origin)} to ${cityOf(r.rt.destination)}. The whole trip is ${n.total} kilometres. It has ${n.toGo} kilometres to go.`);
  }
}

function exitRouteView(restore) {
  if (!routeView) return;
  const { layers, back, p } = routeView;
  for (const l of layers) map.removeLayer(l);
  routeView = null;
  routeMode = false;
  fadeOthers(false);
  $('#c-route-info').hidden = true;
  if (restore) map.flyTo(back.center, back.zoom, { duration: 1 });
  if (selected === p) {
    drawRoute(p);
    renderRouteButton(p);
  }
}

function renderRouteButton(p) {
  const btn = $('#c-route-btn');
  btn.hidden = !fullRoute(p);
  btn.textContent = routeView?.p === p ? '✈️ Back to the plane' : '🗺️ Show the whole route';
  btn.classList.toggle('on', routeView?.p === p);
}

$('#c-route-btn').addEventListener('click', () => {
  if (!selected) return;
  if (routeView?.p === selected) exitRouteView(true);
  else enterRouteView(selected);
});

on('card', ({ p }) => {
  if (routeView && routeView.p !== p) exitRouteView(false);
  renderRouteButton(p);
});
on('select', ({ p }) => { if (routeView && routeView.p !== p) exitRouteView(false); });
on('card:close', () => exitRouteView(true));

let routeTick = 0;
on('tick', now => {
  if (!routeView || now - routeTick < 3000) return;
  routeTick = now;
  if (!routeView.p.gone) drawRouteView();
  renderRouteInfo();
});
on('plane:new', q => { if (routeView) q.trail.setStyle({ opacity: 0 }); });
