'use strict';

const parseCoord = v => (/^\s*[-+]?\d+([.,]\d+)?\s*$/.test(v) ? parseFloat(v.replace(',', '.')) : NaN);
const roundCoord = v => Math.round(v * 1e4) / 1e4;

function showLocError(text) {
  $('#loc-err').textContent = text;
}

function openLocation() {
  if (tourTimer) setTour(false);
  $('#loc-lat').value = home ? home[0] : '';
  $('#loc-lon').value = home ? home[1] : '';
  showLocError('');
  $('#loc').hidden = false;
}

function closeLocation() {
  $('#loc').hidden = true;
}

function saveLocation(lat, lon) {
  const pos = [roundCoord(lat), roundCoord(lon)];
  if (!validLatLon(pos)) return false;
  store.set(LOC_KEY, pos);
  setHome(pos, true);
  closeLocation();
  if (!nearCoverage(pos)) {
    toast({ emoji: '📡', title: 'Our antenna is near London', text: 'Planes show up only around London, so they will be far from you.', speak: false });
  }
  return true;
}

$('#loc-save').addEventListener('click', () => {
  const lat = parseCoord($('#loc-lat').value), lon = parseCoord($('#loc-lon').value);
  if (!Number.isFinite(lat) || Math.abs(lat) > 90) return showLocError('Latitude must be a number from -90 to 90.');
  if (!Number.isFinite(lon) || Math.abs(lon) > 180) return showLocError('Longitude must be a number from -180 to 180.');
  saveLocation(lat, lon);
});

const gpsButton = $('#loc-gps');
if (!window.isSecureContext || !navigator.geolocation) gpsButton.hidden = true;
gpsButton.addEventListener('click', () => {
  showLocError('');
  gpsButton.disabled = true;
  gpsButton.textContent = '📍 Finding you…';
  navigator.geolocation.getCurrentPosition(
    pos => {
      gpsButton.disabled = false;
      gpsButton.textContent = '📍 Use my location';
      saveLocation(pos.coords.latitude, pos.coords.longitude);
    },
    () => {
      gpsButton.disabled = false;
      gpsButton.textContent = '📍 Use my location';
      showLocError('Could not get your location. Type it in or tap on the map.');
    },
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
  );
});

let picking = false;
function endPick() {
  picking = false;
  $('#pick-banner').hidden = true;
  map.getContainer().classList.remove('picking');
}

$('#loc-pick').addEventListener('click', () => {
  closeLocation();
  picking = true;
  $('#pick-banner').hidden = false;
  map.getContainer().classList.add('picking');
});
map.on('click', e => {
  if (!picking) return;
  endPick();
  saveLocation(e.latlng.lat, ((e.latlng.lng + 540) % 360) - 180);
});
$('#pick-cancel').addEventListener('click', () => {
  endPick();
  openLocation();
});

$('#loc-close').addEventListener('click', closeLocation);
$('#btn-loc').addEventListener('click', openLocation);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#loc').hidden) closeLocation(); });

