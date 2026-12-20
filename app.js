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
const pctFormat = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
}

// PostgreSQL kann Zahlen auch als Text liefern. Fehlende Werte bleiben null.
function parseShare(raw) {
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (!/^\d+(?:[.,]\d+)?$/.test(text)) return null;
    raw = Number(text.replace(',', '.'));
  }
  return Number.isFinite(raw) && raw >= 0 && raw <= 100 ? raw : null;
}

// Nur Color Code Main aus german-party-color-codes.md verwenden.
const mainColors = new Map([["SPD", "#E3000F"],
  ["CDU", "#000000"],
  ["CSU", "#0570C9"],
  ["GRÜNE", "#1AA037"],
  ["DIE LINKE", "#E3000F"],
  ["FDP", "#FFEF00"],
  ["AFD", "#0489DB"],
  ["DIE PARTEI", "#B92837"],
  ["PIRATEN", "#FE7400"],
  ["FREIE WÄHLER", "#063E8F"],
  ["ÖDP", "#EE7100"],
  ["NPD", "#EB0019"],
  ["BP", "#0080FF"],
  ["REP", "#004385"],
  ["SSW", "#00277E"],
  ["DKP", "#E30018"],
  ["LKR", "#FE8100"],
  ["MLPD", "#ED0008"],
  ["TIERSCHUTZPARTEI", "#002B6C"],
  ["V-PARTEI³", "#93B90E"],
  ["PRO DEUTSCHLAND", "#25457D"],
  ["BÜSO", "#004B91"]]);
const fallback = '#5D527D';
const missing = '#CBD5E1';
const zero = '#FFFFFF';
const fixedCuts = [5, 10, 15, 20, 30];
const labelNumber = new Intl.NumberFormat('de-DE',{maximumFractionDigits:4});
const legend = document.querySelector('.legend');
legend.replaceChildren();
const mode = document.createElement('select');
mode.id = 'class-mode';
mode.style.marginBottom = '10px';
mode.append(new Option('Automatisch','auto'),new Option('Feste Klassen','fixed'),
  new Option('Quantile','adaptive'));
const modeLabel = document.createElement('label');
modeLabel.htmlFor = mode.id;
modeLabel.className = 'form-label';
modeLabel.textContent = 'Klasseneinteilung';
legend.before(modeLabel,mode);
let redrawScale = null;
mode.onchange = () => redrawScale?.();

// Unterhalb von 1 % die gröbere Rundung der API anhand der Stimmen verfeinern.
function shareForMap(p) {
  const reported = parseShare(p.prozent);
  const n = Number(p.stimmen), total = Number(p.gueltige_stimmen);
  if (reported !== null && reported < 1 && p.stimmen != null &&
      Number.isSafeInteger(n) && Number.isSafeInteger(total) && total > 0 && n >= 0 && n <= total) {
    const exact = 100*n/total;
    if (Math.abs(exact-reported) <= 0.005001) return Number(exact.toFixed(4));
  }
  return reported;
}

// Helle Töne entstehen durch Weißbeimischung. Bei sehr hellem Gelb
// wird die höchste Klasse zusätzlich abgedunkelt, damit sie lesbar bleibt.
function ramp(main, count) {
  const rgb = main.slice(1).match(/../g).map(v=>parseInt(v,16));
  const bright = (rgb[0]*0.213+rgb[1]*0.715+rgb[2]*0.072)>185;
  const anchor = bright && count>=4 ? count-2 : count-1;
  return Array.from({length:count},(_,i)=>{
    const amount = anchor===0 ? 1 : 0.12 + 0.88*i/anchor;
    const channels = rgb.map(v=>i>anchor ? v*0.72 : 255+(v-255)*amount);
    return '#'+channels.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase();
  });
}

function makeScale(party, shares, method) {
  const code = party.trim().normalize('NFC').toLocaleUpperCase('de-DE');
  const main = mainColors.get(code) || fallback;
  const values = shares.filter(v=>Number.isFinite(v) && v>0).sort((a,b)=>a-b);
  const median = values.length ? (values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2 : 0;
  const adaptive = method==='adaptive' || (method==='auto' && median<8);
  let cuts = fixedCuts;
  if (adaptive) {
    // Gleiche Ergebnisse bleiben zusammen. Keine doppelten Grenzen bei Gleichständen.
    const distinct = [...new Set(values)];
    cuts = distinct.slice(1);
    if (distinct.length>6) {
      const proposed = [1,2,3,4,5].map(k=>values[Math.floor(k*values.length/6)]);
      cuts = [...new Set(proposed)].filter(v=>v>values[0]);
      if (cuts.length<2) cuts = [1,2,3,4,5].map(k=>distinct[Math.floor(k*distinct.length/6)]);
    }
  }
  const colors = ramp(main,cuts.length+1);
  function paint(value) {
    if (!Number.isFinite(value)) return missing;
    if (value===0) return zero;
    return colors[cuts.filter(c=>value>=c).length];
  }
  return {colors,cuts,paint,adaptive,known:mainColors.has(code),values};
}

function drawLegend(party,scale) {
  const heading=document.createElement('h2');
  heading.textContent=party+' · Stimmenanteil';
  const info=document.createElement('p');
  info.textContent=(scale.adaptive ? 'Angepasste Klassen je Auswahl. Farbintensität nur innerhalb dieser Ansicht vergleichen.' :
    'Feste Grenzen für den Vergleich der Stimmenanteile.') + (scale.known?'':' Ersatzfarbe für fehlenden Farbcode.');
  legend.replaceChildren(heading,info);
  const row=(color,label)=>{
    const line=document.createElement('div'),chip=document.createElement('i');
    line.className='legend-row';
    chip.style.backgroundColor=color;
    line.append(chip,' '+label);
    legend.append(line);
  };
  const n=v=>labelNumber.format(v);
  row(zero,'0 %');
  const {cuts,colors,values}=scale;
  if (values.length) colors.forEach((color,i)=>{
    const lo=i ? n(cuts[i-1]) : 'über 0';
    const label=cuts.length===0 ? n(values[0])+' %' :
      i<cuts.length ? lo+' bis unter '+n(cuts[i])+' %' : 'ab '+lo+' %';
    row(color,label);
  });
  row(missing,'Nicht angetreten / keine Angabe');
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
  redrawScale=null;
  legend.replaceChildren();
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
    // Farbklasse, Popup und Ergebniszähler nutzen denselben geprüften Wert.
    for (const feature of collection.features) {
      const props = feature.properties;
      props.prozent = shareForMap(props);
    }

    const shares=collection.features.map(f=>f.properties.prozent);
    let scale=makeScale(party,shares,mode.value);
    const style=feature=>({
      color: '#8695A6', weight: 0.65, opacity: 1,
      fillColor: scale.paint(feature.properties.prozent), fillOpacity: 1
    });
    const newLayer = L.geoJSON(collection, {
      style,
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
    drawLegend(party,scale);
    redrawScale=()=>{
      scale=makeScale(party,shares,mode.value);
      newLayer.setStyle(style);
      drawLegend(party,scale);
    };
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
