'use strict';
(() => {
  if (!window.L) {
    document.getElementById('status').textContent =
      'Leaflet konnte nicht geladen werden. Bitte die mitgelieferte Datei prüfen.';
    const button = document.getElementById('retry');
    button.hidden = false;
    button.onclick = () => location.reload();
    return;
  }
  const endpoint = (action, party = null) => Atlas.endpoint(action, layer.value, party);
  const getJSON = Atlas.getJSON;
  const partySelect = document.getElementById('party-select');
  const statusEl = document.getElementById('status');
  const regionsCountEl = document.getElementById('regions-count');
  const resultsCountEl = document.getElementById('results-count');
  const resetMapButton = document.getElementById('reset-map');

  const map = L.map('map', {
    minZoom: 4,
    maxZoom: 14,
    zoomControl: false,
    preferCanvas: false,
    renderer: L.svg({ padding: 0.25 }),
  }).setView([51.15, 10.25], 6);
  L.control.zoom({ position: 'topright' }).addTo(map);
  // Die Schalter werden aus denselben Wahljahren wie die Datenzuordnung erzeugt.
  const { applyBackground, changeBackground } = Atlas.background(map);
  let listRequest;
  const switchGeometry = Atlas.wk.control(map, (message) => {
    document.getElementById('boundaryQuality').textContent = message;
  });
  let geojsonLayer = null;
  let dataBounds = null;
  let activeRequest = null;
  const numberFormat = new Intl.NumberFormat('de-DE');
  const pctFormat = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });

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

  const legend = document.querySelector('.legend');

  const mode = document.getElementById('class-mode');
  const preview = document.getElementById('preview');
  const hint = document.getElementById('filter-hint');
  let current = null;

  function countValue(raw) {
    if (typeof raw === 'string') {
      raw = raw.trim();
      if (!/^\d+(?:\.0+)?$/.test(raw)) return null;
      raw = Number(raw);
    }
    return Number.isSafeInteger(raw) && raw >= 0 ? raw : null;
  }

  // Die absoluten Stimmen sind vorrangig. Kleine Anteile nicht auf 0 % runden.
  function shareForMap(p) {
    const votes = countValue(p.stimmen),
      total = countValue(p.gueltige_stimmen);
    if (votes !== null && total !== null) {
      if (!total || votes > total) return null;
      const value = (votes * 100) / total;
      return value;
    }
    const supplied = typeof p.prozent === 'string' ? p.prozent.trim().replace(/\s*%$/, '') : p.prozent;
    return parseShare(supplied);
  }

  // Die Vorschau zeigt sofort die Zielfarbe. Die Legende gehört zur sichtbaren Karte.
  function showRamp(party, colors) {
    preview.replaceChildren();
    for (const color of colors) {
      const chip = document.createElement('span');
      chip.style.backgroundColor = color;
      preview.append(chip);
    }
    const main = mainColors.get(partyKey(party));
    hint.textContent = party + ' · ' + (main ? 'Parteifarbe ' + main : 'Ersatzfarbe ' + fallback);
  }

  const updateControls = Atlas.classControls(document.getElementById('registerScale'), () =>
    current?.update(),
  );
  function drawLegend(party, scale, caption, shares) {
    updateControls('share', scale);
    const heading = document.createElement('h2');
    heading.textContent = party + ' · ' + caption;
    legend.replaceChildren(heading);
    Atlas.histogram(legend, scale, [{ name: 'Gebiete', values: shares }], '%');
  }

  function buildPopup(properties, selection) {
    const root = document.createElement('div');
    const heading = document.createElement('h3');
    heading.className = 'popup-title';
    heading.textContent = `${properties.wahlkreis_nr} · ${properties.wahlkreis_name}`;
    root.appendChild(heading);

    if (
      ['single', 'first'].includes(selection.ballot) &&
      selection.kind === 'BT' &&
      Atlas.direct.valid(properties.winner)
    ) {
      root.append(Atlas.direct.card(properties.winner, selection.day.slice(0, 4)));
      const subheading = document.createElement('strong');
      subheading.textContent = 'Ausgewählte Partei';
      root.append(subheading);
    }
    const dl = document.createElement('dl');
    dl.className = 'popup-details';
    const rows = [
      ['Partei', displayParty(properties.partei)],
      ['Stimmen', properties.stimmen === null ? 'Keine Angabe' : numberFormat.format(properties.stimmen)],
      [
        'Gültige Stimmen',
        properties.gueltige_stimmen === null
          ? 'Keine Angabe'
          : numberFormat.format(properties.gueltige_stimmen),
      ],
      [
        'Anteil',
        properties.prozent === null
          ? 'Nicht angetreten / keine Angabe'
          : `${pctFormat.format(properties.prozent)} %`,
      ],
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

  const byId = (id) => document.getElementById(id);
  const kind = byId('kind'),
    year = byId('year'),
    election = byId('election'),
    layer = byId('layer');
  const retry = byId('retry');
  const types = {
    BT: 'Bundestagswahl',
    LT: 'Landesparlamentswahl',
    EU: 'Europawahl',
    EP: 'Europawahl',
    KW: 'Kommunalwahl',
    LR: 'Landratswahl',
    AGH: 'Abgeordnetenhauswahl',
  };
  const ballots = {
    second: 'Zweitstimmen',
    first: 'Erststimmen',
    single: 'Eine Stimme je Person',
    list: 'Listenstimmen',
  };
  const levels = {
    bundestagswahlkreis: 'Bundestagswahlkreise',
    landtagswahlkreis: 'Landtagswahlkreise',
    gemeinde: 'Gemeinden',
    kreis: 'Kreise',
  };
  let catalog = [],
    lastLayer = '',
    preferred = 'SPD';

  function fill(select, items, choice) {
    const values = new Map(items);
    select.replaceChildren(...Array.from(values, ([value, text]) => new Option(text, value)));
    if (values.has(choice)) select.value = choice;
    select.disabled = values.size < 2;
    if (select === election) select.parentElement.hidden = values.size < 2;
    select.title = select.selectedOptions[0]?.textContent || '';
  }

  // Jedes Menü grenzt das nächste ein. Die ID trennt auch gleichzeitige Wahlen.
  function filter(changed) {
    if (!changed)
      fill(
        kind,
        catalog.map((x) => [x.kind, types[x.kind] || x.kind]),
        'BT',
      );
    let rows = catalog.filter((x) => x.kind === kind.value);
    if (!changed || changed === kind)
      fill(
        year,
        rows.map((x) => [x.day.slice(0, 4), x.day.slice(0, 4)]),
        year.value,
      );
    rows = rows.filter((x) => x.day.startsWith(year.value));
    if (!changed || changed === kind || changed === year)
      fill(
        election,
        rows.map((x) => [
          x.election,
          x.title + ' · ' + x.day.split('-').reverse().join('.') + ' · ' + x.boundary,
        ]),
        election.value,
      );
    rows = rows.filter((x) => x.election === election.value);
    if (changed !== layer)
      fill(
        layer,
        rows.map((x) => [
          x.id,
          (ballots[x.ballot] || x.ballot) +
            ' · ' +
            (levels[x.level_code] || x.level_code) +
            ' · ' +
            x.boundary +
            ' · Runde ' +
            x.round_no,
        ]),
        rows.find((x) => x.ballot === 'second' && x.round_no === '1')?.id,
      );
    const x = rows.find((x) => x.id === layer.value);
    byId('atlas-title').textContent = (types[x.kind] || x.kind) + ' ' + year.value;
    document.querySelector('.lead').textContent = [
      ...new Set([x.title, x.day.split('-').reverse().join('.'), x.boundary]),
    ].join(' · ');
    document.title = 'Wal-Atlas · ' + byId('atlas-title').textContent;
    load(true);
  }

  // Große GeoJSON-Daten in Blöcken lesen. Der sichtbare Fortschritt unterscheidet
  // eine laufende Übertragung von einem abgebrochenen Datenabruf.
  async function fetchMap(url, signal, message) {
    if (!eaChoice.db()) throw new Error('Supabase ist deaktiviert.');
    const response = await fetch(url, {
      credentials: 'omit',
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || 'Serverfehler HTTP ' + response.status + '.');
    }
    if (!response.body?.getReader) return response.json();
    const reader = response.body.getReader(),
      decoder = new TextDecoder();
    const parts = [];
    let bytes = 0,
      shown = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (signal.aborted) throw new Error('Datenabruf beendet.');
      if (done) break;
      bytes += value.byteLength;
      parts.push(decoder.decode(value, { stream: true }));
      if (bytes - shown >= 250000) {
        statusForSelection(message + ' ' + (bytes / 1e6).toFixed(1).replace('.', ',') + ' MB empfangen.');
        shown = bytes;
      }
    }
    parts.push(decoder.decode());
    return JSON.parse(parts.join(''));
  }

  // Kleine Ergebnistabellen für einen erneuten Parteiwechsel fünf Minuten behalten.
  // Alle Parteien derselben Ebene teilen sich dieselben Wahlkreisgeometrien.
  let cachedLayer = '';
  let shapes = new Map();
  const savedResults = new Map();
  function readResults(id, party) {
    const saved = savedResults.get(party);
    if (cachedLayer !== id || !saved || Date.now() - saved.at >= 300000) return null;
    return {
      type: 'FeatureCollection',
      metadata: saved.metadata,
      features: saved.rows.map(({ id, properties }) => ({
        type: 'Feature',
        id,
        properties,
        geometry: shapes.get(id),
      })),
    };
  }

  function rememberResults(id, party, collection) {
    if (id !== cachedLayer) {
      savedResults.clear();
      cachedLayer = id;
      shapes = new Map();
    }
    const rows = collection.features.map((f) => {
      shapes.set(f.id, f.geometry);
      return { id: f.id, properties: f.properties };
    });
    savedResults.set(party, { at: Date.now(), rows, metadata: collection.metadata });
  }

  function statusForSelection(message, error = false) {
    const suffix = current ? ' Weiter sichtbar: ' + current.caption + '.' : '';
    setStatus(message + suffix, error);
  }

  function showResults(collection, party, selection) {
    const shares = collection.features.map((f) => f.properties.prozent);
    const caption =
      (ballots[selection.ballot] || selection.ballot) +
      ' · ' +
      selection.day.split('-').reverse().join('.') +
      (selection.kind === 'BT' && selection.day < '1998' ? ' · Grenzen rekonstruiert von ZEIT ONLINE' : '');
    const data = {
      party,
      caption: party + ' · ' + caption + ' · ' + selection.boundary + ' · Runde ' + selection.round_no,
      scale: Atlas.stats.calculate('share', party, shares),
      shares,
    };

    // Leaflet legt für jeden Wahlkreis einen eigenen SVG-Pfad mit expliziter Füllung an.
    const style = (feature) => ({
      stroke: true,
      color: '#64748b',
      weight: 0.65,
      opacity: 0.85,
      fill: true,
      fillColor: data.scale.paint(feature.properties.prozent),
      fillOpacity: 1,
    });
    const next = L.geoJSON(collection, {
      smoothFactor: 0,
      style,
      onEachFeature(feature, polygon) {
        polygon.bindPopup(() => buildPopup(feature.properties, selection), { maxWidth: 315 });
        polygon.on({
          mouseover: () => polygon.setStyle({ weight: 2, color: '#213549' }),
          mouseout: () => polygon.setStyle(style(feature)),
        });
      },
    });
    // Auch bei abweichenden CSS-Vorgaben die konkrete Füllfarbe direkt am Pfad setzen.
    function applyFills() {
      next.eachLayer((polygon) => {
        const path = polygon.getElement?.();
        if (path && path.style.setProperty) {
          path.style.setProperty('fill', data.scale.paint(polygon.feature.properties.prozent), 'important');
          path.style.setProperty('fill-opacity', '1', 'important');
        }
      });
    }
    const bounds = next.getBounds();
    if (!bounds.isValid()) throw new Error('Die Wahlgebiete enthalten keine darstellbaren Flächen.');

    // Kein Leeren der Karte während des Downloads. Die nächste Ebene muss fertig sein.
    try {
      next.addTo(map);
      applyFills();
      if (selection.id !== lastLayer)
        map.fitBounds(bounds, { padding: [14, 14], maxZoom: 14, animate: false });
    } catch (error) {
      map.removeLayer(next);
      throw error;
    }
    if (geojsonLayer) map.removeLayer(geojsonLayer);
    geojsonLayer = next;
    const match = /^DE-BTW-([0-9]{4})$/.exec(selection.boundary);
    switchGeometry(
      selection.level_code === 'bundestagswahlkreis' && selection.kind === 'BT' ? match?.[1] : null,
      next,
    );
    lastLayer = selection.id;
    dataBounds = bounds;
    data.update = () => {
      data.scale = Atlas.stats.calculate('share', party, shares);
      next.setStyle(style);
      applyFills();
      drawLegend(party, data.scale, caption, shares);
      showRamp(party, data.scale.colors);
    };
    current = data;
    showRamp(party, data.scale.colors);
    drawLegend(party, data.scale, caption, shares);
    const count = shares.filter((value) => Number.isFinite(value)).length;
    regionsCountEl.textContent = numberFormat.format(shares.length);
    resultsCountEl.textContent = numberFormat.format(count);
    const absent = collection.metadata.missing;
    setStatus(
      party +
        ' · ' +
        (ballots[selection.ballot] || selection.ballot) +
        ' · ' +
        count +
        ' von ' +
        shares.length +
        ' Gebieten mit Ergebnissen.' +
        (selection.kind === 'BT' && selection.day < '1998' ? ' Grenzen rekonstruiert von ZEIT ONLINE.' : '') +
        (absent ? ' Ohne Geometrie: ' + absent + '.' : ''),
    );
  }

  async function load(refresh) {
    if (!eaChoice.db()) return;
    activeRequest?.abort();
    const controller = new AbortController();
    activeRequest = controller;
    const { signal } = controller;
    const selection = catalog.find((x) => x.id === layer.value);
    const timer = setTimeout(() => controller.abort(), 60000);
    retry.hidden = true;
    mode.disabled = true;
    statusEl.setAttribute('aria-busy', 'true');
    try {
      if (!selection) throw new Error('Bitte eine gültige Wahl auswählen.');
      if (refresh) {
        fill(partySelect, []);
        statusForSelection('Parteien werden geladen.');
        const { parties } = await getJSON(endpoint('parties'), signal);
        if (activeRequest !== controller) return;
        if (!parties?.length) throw new Error('Keine Parteien verfügbar.');
        fill(
          partySelect,
          parties.map((p) => [p, displayParty(p)]),
          parties.find((p) => partyKey(p) === partyKey(preferred)) || preferred,
        );
      }
      const apiParty = partySelect.value;
      const party = displayParty(apiParty);
      showRamp(party, ramp(mainColors.get(partyKey(party)) || fallback, 6));
      const message = 'Lade ' + party + ' · ' + (ballots[selection.ballot] || selection.ballot) + ' …';
      statusForSelection(message);
      const saved = readResults(selection.id, party);
      const collection = saved || (await fetchMap(endpoint('results', apiParty), signal, message));
      if (activeRequest !== controller) return;
      if (
        collection.metadata?.id !== selection.id ||
        !collection.features?.length ||
        (collection.metadata.partei && collection.metadata.partei !== apiParty)
      )
        throw new Error('Die Ergebnisse passen nicht zur Auswahl.');
      if (!saved) {
        for (const { properties: p } of collection.features) {
          p.prozent = shareForMap(p);
          p.stimmen = countValue(p.stimmen);
          p.gueltige_stimmen = countValue(p.gueltige_stimmen);
        }
      }
      if (!collection.features.some((f) => Number.isFinite(f.properties.prozent)))
        throw new Error('Für ' + party + ' kam kein gültiger Stimmenanteil an.');
      showResults(collection, party, selection);
      if (!saved) rememberResults(selection.id, party, collection);
      mode.disabled = !!Atlas.stats.config('share').locked;
    } catch (error) {
      if (activeRequest !== controller) return;
      retry.hidden = false;
      const message = signal.aborted
        ? 'Zeitüberschreitung beim Abruf der Wahldaten.'
        : error instanceof TypeError
          ? 'Kartendaten konnten nicht geladen oder dargestellt werden. ' + error.message
          : error.message;
      statusForSelection(message, true);
    } finally {
      clearTimeout(timer);
      if (activeRequest === controller) statusEl.setAttribute('aria-busy', 'false');
    }
  }

  async function start() {
    if (!eaChoice.db()) return;
    listRequest?.abort();
    retry.hidden = true;
    mode.disabled = true;
    statusEl.setAttribute('aria-busy', 'true');
    setStatus('Wahlverzeichnis wird geladen …');
    const controller = new AbortController();
    listRequest = controller;
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const data = await getJSON(endpoint('elections'), controller.signal);
      if (!eaChoice.db() || listRequest !== controller) return;
      if (!data.elections?.length) throw new Error('Keine kartierbaren Wahlen gefunden.');
      catalog = data.elections;
      filter(null);
    } catch (error) {
      setStatus('Wahlverzeichnis nicht verfügbar. ' + error.message, true);
      statusEl.setAttribute('aria-busy', 'false');
      document.querySelector('.lead').textContent = 'Bitte Verbindung zu Supabase prüfen.';
      retry.hidden = false;
    } finally {
      clearTimeout(timer);
    }
  }
  for (const control of [kind, year, election, layer]) {
    control.onchange = () => {
      control.title = control.selectedOptions[0]?.textContent || '';
      filter(control);
    };
  }
  partySelect.onchange = () => {
    partySelect.title = displayParty(partySelect.value);
    preferred = partySelect.value;
    load(false);
  };
  retry.onclick = () => (catalog.length ? load(!partySelect.value) : start());
  resetMapButton.onclick = () => {
    if (dataBounds?.isValid()) map.fitBounds(dataBounds, { padding: [14, 14], maxZoom: 14 });
  };
  // Nach dem Wechsel zwischen Seitenleiste und mobiler Ansicht das Gebiet neu einpassen.
  const layout = matchMedia('(max-width: 780px)');
  layout.addEventListener('change', () =>
    requestAnimationFrame(() => {
      map.invalidateSize();
      if (dataBounds?.isValid())
        map.fitBounds(dataBounds, { padding: [14, 14], maxZoom: 14, animate: false });
    }),
  );
  function setRegister() {
    document.getElementById('registerScale').hidden = !eaChoice.db();
    document.getElementById('ea-return').hidden = eaChoice.db();
    if (eaChoice.db()) {
      document.querySelector('.lead').textContent = 'Verfügbare Wahlen werden geladen …';
      start();
      return;
    }
    listRequest?.abort();
    listRequest = null;
    activeRequest?.abort();
    activeRequest = null;
    if (geojsonLayer) geojsonLayer.remove();
    switchGeometry(null);
    geojsonLayer = null;
    dataBounds = null;
    current = null;
    lastLayer = '';
    cachedLayer = '';
    savedResults.clear();
    shapes.clear();
    catalog = [];
    for (const control of [kind, year, election, layer, partySelect]) {
      control.replaceChildren(new Option('Supabase deaktiviert', ''));
      control.disabled = true;
    }
    document.getElementById('atlas-title').textContent = 'Wahlregister';
    document.querySelector('.lead').textContent =
      'Das Register benötigt Supabase. Du kannst den Dienst in den Cookie-Einstellungen erlauben oder die Hauptkarte ohne externe Dienste nutzen.';
    regionsCountEl.textContent = resultsCountEl.textContent = '–';
    document.querySelector('.legend').textContent = '';
    document.getElementById('preview').replaceChildren();
    document.getElementById('filter-hint').textContent = '';
    document.querySelector('.sidebar-bottom').hidden = false;
    retry.hidden = true;
    mode.disabled = true;
    statusEl.setAttribute('aria-busy', 'false');
    setStatus('Live-Wahldaten deaktiviert');
  }
  window.addEventListener('ea-choice', (e) => {
    changeBackground(e);
    if ((e.detail[0] === '1') !== eaChoice.db()) setRegister();
  });
  applyBackground();
  setRegister();
})();
