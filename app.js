/* Election Atlas: choropleth map from public Supabase Edge Function. */
'use strict';

const API_BASE = String(window.ELECTION_ATLAS_API_BASE || '').replace(/\/$/, '');

function endpoint(action, party = null) {
  if (!API_BASE.startsWith('https://') || API_BASE.includes('DEIN-PROJEKT')) {
    throw new Error('Bitte die Supabase-Funktions-URL in config.js eintragen.');
  }
  const url = new URL(API_BASE);
  url.searchParams.set('action', action);
  if (action !== 'elections') url.searchParams.set('layer', layer.value);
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
    ['Stimmen', properties.stimmen === null ? 'Keine Angabe' : numberFormat.format(properties.stimmen)],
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


const byId=id=>document.getElementById(id);
const kind=byId('kind'), year=byId('year'), election=byId('election'), layer=byId('layer');
const retry=byId('retry');
const types={BT:'Bundestagswahl',LT:'Landtagswahl',EU:'Europawahl',EP:'Europawahl',KW:'Kommunalwahl',LR:'Landratswahl',AGH:'Abgeordnetenhauswahl'};
const ballots={second:'Zweitstimmen',first:'Erststimmen',single:'Stimmen',list:'Listenstimmen'};
const levels={bundestagswahlkreis:'Bundestagswahlkreise',landtagswahlkreis:'Landtagswahlkreise',gemeinde:'Gemeinden',kreis:'Kreise'};
let catalog=[], lastLayer='', preferred='SPD';

function fill(select,items,choice) {
  const values=new Map(items);
  select.replaceChildren(...Array.from(values,([value,text])=>new Option(text,value)));
  if(values.has(choice)) select.value=choice;
  select.disabled=values.size<2;
  if(select===election) select.parentElement.hidden=values.size<2;
  select.title=select.selectedOptions[0]?.textContent || "";
}

// Jedes Menü grenzt das nächste ein. Die ID trennt auch gleichzeitige Wahlen.
function filter(changed) {
  if(!changed) fill(kind,catalog.map(x=>[x.kind,types[x.kind]||x.kind]),'BT');
  let rows=catalog.filter(x=>x.kind===kind.value);
  if(!changed || changed===kind) fill(year,rows.map(x=>[x.day.slice(0,4),x.day.slice(0,4)]),year.value);
  rows=rows.filter(x=>x.day.startsWith(year.value));
  if(!changed || changed===kind || changed===year)
    fill(election,rows.map(x=>[x.election,x.title+' · '+x.day.split('-').reverse().join('.')+' · '+x.boundary]),election.value);
  rows=rows.filter(x=>x.election===election.value);
  if(changed!==layer) fill(layer,rows.map(x=>[x.id,(ballots[x.ballot]||x.ballot)+' · '+(levels[x.level_code]||x.level_code)+' · '+x.boundary+' · Runde '+x.round_no]),
    rows.find(x=>x.ballot==='second' && x.round_no==='1')?.id);
  const x=rows.find(x=>x.id===layer.value);
  byId('atlas-title').textContent=(types[x.kind]||x.kind)+' '+year.value;
  document.querySelector('.lead').textContent=x.title+' · '+x.day.split('-').reverse().join('.')+' · '+x.boundary;
  document.querySelector('.sidebar-bottom').hidden=!(x.kind==='BT' && x.day==='2025-02-23' && x.boundary==='DE-BTW-2025');
  document.title='Election Atlas · '+byId('atlas-title').textContent;
  load(true);
}

// Eine verspätete Antwort darf niemals die neuere Auswahl überschreiben.
async function load(refresh) {
  activeRequest?.abort();
  activeRequest=new AbortController();
  const {signal}=activeRequest;
  retry.hidden=true;
  if(geojsonLayer) map.removeLayer(geojsonLayer);
  geojsonLayer=null;
  regionsCountEl.textContent=resultsCountEl.textContent='–';
  try {
    if(refresh) {
      dataBounds=null;
      fill(partySelect,[]);
      setStatus('Parteien werden geladen …');
      const {parties}=await getJSON(endpoint('parties'),signal);
      if(signal.aborted) return;
      if(!parties?.length) throw new Error('Keine Parteien verfügbar.');
      fill(partySelect,parties.map(p=>[p,p]),preferred);
    }
    const party=partySelect.value;
    setStatus('Lade Ergebnisse für '+party+' …');
    const collection=await getJSON(endpoint('results',party),signal);
    if(signal.aborted) return;
    if(collection.metadata?.id!==layer.value || !collection.features?.length)
      throw new Error('Keine passenden Geometrien für diese Wahl.');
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
    if (lastLayer!==layer.value && dataBounds.isValid()) {
      map.fitBounds(dataBounds, { padding: [12, 12], maxZoom: 14 });
      lastLayer = layer.value;
    }
    const withResult = collection.features.filter(f => f.properties.prozent !== null).length;
    regionsCountEl.textContent = numberFormat.format(collection.features.length);
    resultsCountEl.textContent = numberFormat.format(withResult);
    setStatus(`${party}: ${withResult} von ${collection.features.length} Gebieten mit Ergebnissen.` + (collection.metadata.missing ? ` Ohne Geometrie: ${collection.metadata.missing}.` : ""));

  } catch(error) {
    if(signal.aborted) return;
    retry.hidden=false;
    setStatus(error.message,true);
  }
}
async function start(){
  retry.hidden=true;
  try {
    const data=await getJSON(endpoint('elections'));
    if(!data.elections?.length) throw new Error('Keine kartierbaren Wahlen gefunden.');
    catalog=data.elections;
    filter(null);
  } catch(error) {
    setStatus(error.message,true);
    document.querySelector('.lead').textContent='Wahlverzeichnis nicht verfügbar.';
    retry.hidden=false;
  }
}
for(const control of [kind,year,election,layer]) control.onchange=()=>filter(control);
partySelect.onchange=()=>{partySelect.title=partySelect.value;preferred=partySelect.value;load(false);};
retry.onclick=()=>catalog.length?load(true):start();
resetMapButton.onclick=()=>{if(dataBounds?.isValid()) map.fitBounds(dataBounds,{padding:[12,12],maxZoom:14});};
start();
