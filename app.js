/* Election Atlas: choropleth map from public Supabase Edge Function. */
'use strict';

const API_BASE = String(window.ELECTION_ATLAS_API_BASE || '').replace(/\/$/, '');

function endpoint(action, party = null) {
  if (!API_BASE.startsWith('https://') || API_BASE.includes('DEIN-PROJEKT')) {
    throw new Error('Bitte die Supabase-Funktions-URL in config.js eintragen.');
  }
  const url = new URL(API_BASE);
  url.searchParams.set('action', action);
  if (party !== null) url.searchParams.set('party', party);
  return url.toString();
}

const partySelect = document.getElementById('party-select');
const statusEl = document.getElementById('status');
const regionsCountEl = document.getElementById('regions-count');
const resultsCountEl = document.getElementById('results-count');
const resetMapButton = document.getElementById('reset-map');

const map = L.map('map', { zoomControl: false, preferCanvas: true }).setView([51.15, 10.25], 6);
L.control.zoom({ position: 'topright' }).addTo(map);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap-Mitwirkende</a>',
  maxZoom: 18
}).addTo(map);

let geojsonLayer = null;
let dataBounds = null;
let activeRequest = null;
const numberFormat = new Intl.NumberFormat('de-DE');
const pctFormat = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
}

function colorForShare(value) {
  if (value === null || !Number.isFinite(value)) return '#d7dce2';
  if (value < 5) return '#eff6ff';
  if (value < 10) return '#cfe4ff';
  if (value < 15) return '#a5c9f5';
  if (value < 20) return '#76a8e8';
  if (value < 30) return '#4485d1';
  return '#1b5baf';
}

function buildPopup(properties) {
  const root = document.createElement('div');
  const heading = document.createElement('h3');
  heading.className = 'popup-title';
  heading.textContent = `${properties.wahlkreis_nr} · ${properties.wahlkreis_name}`;
  root.appendChild(heading);

  const dl = document.createElement('dl');
  dl.className = 'popup-details';
  const rows = [
    ['Partei', properties.partei],
    ['Zweitstimmen', properties.stimmen === null ? 'Keine Angabe' : numberFormat.format(properties.stimmen)],
    ['Gültige Stimmen', properties.gueltige_stimmen === null ? 'Keine Angabe' : numberFormat.format(properties.gueltige_stimmen)],
    ['Anteil', properties.prozent === null ? 'Nicht angetreten / keine Angabe' : `${pctFormat.format(properties.prozent)} %`]
  ];
  for (const [label, value] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    dl.append(dt, dd);
  }
  root.appendChild(dl);
  return root;
}

async function getJSON(url, signal) {
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  let body;
  try { body = await response.json(); } catch { throw new Error(`Ungültige Serverantwort (HTTP ${response.status}).`); }
  if (!response.ok) throw new Error(body.error || `Serverfehler HTTP ${response.status}`);
  return body;
}

async function loadParty(party) {
  if (activeRequest) activeRequest.abort();
  activeRequest = new AbortController();
  const signal = activeRequest.signal;
  setStatus(`Lade Zweitstimmen: ${party} …`);
  partySelect.disabled = true;

  try {
    const collection = await getJSON(endpoint('results', party), signal);
    if (collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)) {
      throw new Error('Das GeoJSON-Format ist unerwartet.');
    }

    const newLayer = L.geoJSON(collection, {
      style: (feature) => ({
        color: '#ffffff', weight: 0.8, opacity: 1,
        fillColor: colorForShare(feature.properties.prozent), fillOpacity: 0.9
      }),
      onEachFeature: (feature, layer) => {
        layer.bindPopup(() => buildPopup(feature.properties));
        layer.on({
          mouseover: () => layer.setStyle({ weight: 2, color: '#243c5d' }),
          mouseout: () => newLayer.resetStyle(layer),
          click: () => layer.openPopup()
        });
      }
    });

    if (geojsonLayer) map.removeLayer(geojsonLayer);
    geojsonLayer = newLayer.addTo(map);
    dataBounds = geojsonLayer.getBounds();
    if (!map._atlasInitialFit && dataBounds.isValid()) {
      map.fitBounds(dataBounds, { padding: [12, 12], maxZoom: 8 });
      map._atlasInitialFit = true;
    }
    const withResult = collection.features.filter(f => f.properties.prozent !== null).length;
    regionsCountEl.textContent = numberFormat.format(collection.features.length);
    resultsCountEl.textContent = numberFormat.format(withResult);
    setStatus(`${party}: ${withResult} von ${collection.features.length} Wahlkreisen mit Ergebnissen.`);
  } catch (error) {
    if (error.name !== 'AbortError') setStatus(`Fehler: ${error.message}`, true);
  } finally {
    if (!signal.aborted) partySelect.disabled = false;
  }
}

resetMapButton.addEventListener('click', () => {
  if (dataBounds && dataBounds.isValid()) map.fitBounds(dataBounds, { padding: [12, 12], maxZoom: 8 });
  else map.setView([51.15, 10.25], 6);
});
partySelect.addEventListener('change', () => { if (partySelect.value) loadParty(partySelect.value); });

(async function init() {
  try {
    const response = await getJSON(endpoint('parties'));
    const parties = Array.isArray(response.parties) ? response.parties : [];
    if (!parties.length) throw new Error('Keine Parteien gefunden. Ist der Ergebnisimport abgeschlossen?');
    partySelect.replaceChildren();
    for (const party of parties) {
      const option = document.createElement('option');
      option.value = party;
      option.textContent = party;
      partySelect.appendChild(option);
    }
    partySelect.value = parties.includes('SPD') ? 'SPD' : parties[0];
    await loadParty(partySelect.value);
  } catch (error) {
    setStatus(`Fehler: ${error.message}`, true);
  }
})();
