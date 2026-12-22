'use strict';
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  // Die Dateivorschau arbeitet mit den mitgelieferten Ergebnissen.
  const file = location.protocol === 'file:';

  Atlas.addOptions('years', Atlas.years);
  Atlas.addOptions('pairs', Atlas.pairs);
  let pair = Atlas.pairs.at(-1),
    stored;
  try {
    for (const item of Atlas.pairs) Atlas.series(item);
    stored = Atlas.series(pair);
  } catch (error) {
    $('status').textContent = error.message + ' · Bitte den Ordner data prüfen.';
    $('retry').hidden = false;
    $('retry').onclick = () => location.reload();
    return;
  }
  let ids = [],
    rawResults = {},
    source = '',
    sourceState = '';
  const number = (n) => n.toLocaleString('de-DE');
  const fixed = (n, k = 2) =>
    n.toLocaleString('de-DE', { minimumFractionDigits: k, maximumFractionDigits: k });
  const percent = (n) => (n == null ? '–' : (n > 0 && n < 0.005 ? '< 0,01' : fixed(n)) + ' %');
  const signed = (n) =>
    n == null
      ? '–'
      : (n > 0 ? '+' : n < 0 ? '−' : '') +
        (n !== 0 && Math.abs(n) < 0.005 ? '< 0,01' : fixed(Math.abs(n))) +
        ' Pp.';

  const asText = (tag, value, cls) => {
    const el = document.createElement(tag);
    el.textContent = value;
    if (cls) el.className = cls;
    return el;
  };
  let year = 'old',
    ballot = 'second',
    mode = 'winner',
    party = 'SPD',
    picked = null;
  let vintage = '',
    areas,
    side,
    scale,
    roster = [],
    winners = {},
    results = {},
    version = 0;
  const isCompare = () => mode === 'swipe' || mode === 'delta';
  const geoYear = () => (stored.byState && isCompare() ? 'states' : isCompare() ? 'new' : year);
  const voteTitle = () => (ballot === 'second' ? 'Zweitstimmen' : 'Erststimmen');
  let names = { old: pair.split('-')[0], new: pair.split('-')[1], prior: pair.split('-')[0] };
  const title = () => (isCompare() ? names.old + ' und ' + names.new : names[year]);
  const get = (set, nr) => results[set === 'states' ? 'new' : set]?.[nr];
  function share(b, p = party) {
    return b && Object.hasOwn(b.p, p) && b.valid > 0 ? (b.p[p] * 100) / b.valid : null;
  }
  function diff(nr, p = party) {
    const before = share(get('prior', nr), p),
      after = share(get('new', nr), p);
    return before === null || after === null ? null : after - before;
  }
  // Erst exakte Stimmen vergleichen, erst danach zur Anzeige runden.
  function top(b) {
    const max = Math.max(...Object.values(b.p));
    const lead = Object.keys(b.p).filter((k) => b.p[k] === max);
    return lead.length === 1 ? lead[0] : 'Gleichstand';
  }
  const selectedParty = (p) => roster.find((a) => partyKey(p) === partyKey(a));
  const clipPaneName = 'beforePane';
  const map = L.map('map', {
    zoomControl: false,
    preferCanvas: false,
    zoomSnap: 0.1,
    zoomDelta: 0.5,
    minZoom: 4,
    maxZoom: 14,
    zoomAnimation: false,
    attributionControl: false,
  }).setView([51, 10], 5);
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  L.control.attribution({ prefix: false }).addTo(map);
  // Die Schalter werden aus denselben Wahljahren wie die Datenzuordnung erzeugt.
  const { applyBackground, changeBackground } = Atlas.background(map);
  const beforePane = map.createPane(clipPaneName);
  beforePane.style.pointerEvents = 'none';
  beforePane.style.zIndex = '405';
  const baseRenderer = L.svg({ padding: 0.32 }).addTo(map);
  const priorRenderer = L.svg({ padding: 0.32, pane: clipPaneName }).addTo(map);
  // Die beiden roten Parteien bleiben auch in der Flächenkarte unterscheidbar.
  const svgTag = (name, attrs) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  };
  const defs = svgTag('defs', {}),
    pattern = svgTag('pattern', {
      id: 'leftHatch',
      width: 6,
      height: 6,
      patternUnits: 'userSpaceOnUse',
      patternTransform: 'rotate(40)',
    });
  pattern.append(
    svgTag('rect', { width: 6, height: 6, fill: main('Die Linke') }),
    svgTag('rect', { width: 1.55, height: 6, fill: 'white' }),
  );
  defs.append(pattern);
  $('map').querySelector('.leaflet-overlay-pane svg').prepend(defs);
  function clip() {
    const split = Number($('swipe').value);
    $('divider').style.setProperty('--split', split + '%');
    const a = map.containerPointToLayerPoint([0, 0]),
      b = map.containerPointToLayerPoint([(map.getSize().x * split) / 100, map.getSize().y]);
    beforePane.style.clipPath =
      'polygon(' +
      [
        [a.x, a.y],
        [b.x, a.y],
        [b.x, b.y],
        [a.x, b.y],
      ]
        .map((p) => p.join('px ') + 'px')
        .join(',') +
      ')';
  }
  $('swipe').oninput = clip;
  map.on('move zoom resize', clip);
  function fit(bounds) {
    map.fitBounds(bounds, { animate: false, paddingTopLeft: [16, 64], paddingBottomRight: [16, 48] });
    clip();
  }
  function reset() {
    closeChart();
    fit(areas.getBounds());
  }
  $('all').onclick = reset;
  $('berlin').onclick = () => {
    closeChart();
    const limits = L.latLngBounds([]);
    areas.eachLayer((l) => {
      if (keyFor(l.feature.id).land === '11') limits.extend(l.getBounds());
    });
    fit(limits);
  };
  function keyFor(nr) {
    return vintage === 'states' ? Atlas.states[nr] : stored[vintage][nr];
  }
  function tooltip(nr) {
    const line = nr + ' · ' + keyFor(nr).name;
    if (isCompare())
      return (
        line +
        '\n' +
        party +
        '  ' +
        percent(share(get('prior', nr))) +
        ' → ' +
        percent(share(get('new', nr))) +
        '\n' +
        signed(diff(nr))
      );
    const p = mode === 'winner' ? winners[nr] : party;
    return line + '\n' + p + '  ' + percent(share(get(year, nr), p));
  }
  const paths = new Map();
  function makeLayers() {
    if (areas) areas.remove();
    if (side) side.remove();
    paths.clear();
    const geo = vintage === 'old' ? stored.historicGeo : stored.recentGeo;
    const isLand = vintage === 'states';
    ids = Object.keys(isLand ? Atlas.states : stored[vintage]).sort();
    const item = isLand ? 'Bundesland' : 'Wahlkreis';
    $('search').placeholder = item + ' oder Nr.';
    $('search').setAttribute('aria-label', item + ' oder Nummer suchen');
    $('go').setAttribute('aria-label', item + ' anzeigen');
    $('chart').setAttribute('aria-label', 'Ergebnisse · ' + item);
    const list = ids.map((id) => ({
      type: 'Feature',
      id,
      properties: {},
      geometry: isLand ? Atlas.states[id].geometry : geo[id],
    }));
    areas = L.geoJSON(list, {
      renderer: baseRenderer,
      smoothFactor: 0.25,
      onEachFeature(f, l) {
        paths.set(f.id, l);
        l.bindTooltip(() => asText('div', tooltip(f.id)), { sticky: true, opacity: 1 });
        l.on('click', () => select(f.id));
        l.on('mouseover', () => l.setStyle({ color: '#162842', weight: 2 }));
        l.on('mouseout', () => l.setStyle(outline(f.id)));
      },
    }).addTo(map);
    side = L.geoJSON(list, { renderer: priorRenderer, interactive: false, smoothFactor: 0.25 });
    $('districts').replaceChildren(...ids.map((n) => new Option(n + ' · ' + keyFor(n).name)));
    $('search').value = '';
  }
  function outline(nr) {
    return nr === picked ? { weight: 2.6, color: '#0f2c48' } : { weight: 0.85, color: '#fff' };
  }
  function style(nr, before) {
    let fill;
    if (mode === 'winner') fill = linke(winners[nr]) ? 'url(#leftHatch)' : main(winners[nr]);
    else if (mode === 'delta') fill = scale.paint(diff(nr));
    else fill = scale.paint(share(get(before ? 'prior' : vintage, nr)));
    return { ...outline(nr), fillColor: fill, fillOpacity: 1, opacity: 1, fill: true };
  }
  function paint() {
    areas.setStyle((f) => style(f.id, false));
    if (mode === 'swipe') {
      if (!map.hasLayer(side)) side.addTo(map);
      side.setStyle((f) => style(f.id, true));
      clip();
    } else side.remove();
    if (picked) {
      paths.get(picked).bringToFront();
      if (mode === 'swipe')
        side.eachLayer((l) => {
          if (l.feature.id === picked) l.bringToFront();
        });
    }
  }
  function options() {
    // Ein fehlendes Ergebnis bleibt auch im Vergleich fehlend.
    const available = new Map();
    for (const nr of ids) {
      const row = get(geoYear(), nr);
      for (const [p, n] of Object.entries(row.p)) {
        if (isCompare() && diff(nr, p) == null) continue;
        available.set(p, (available.get(p) || 0) + n);
      }
    }
    roster = [...available.keys()].sort(
      (a, b) => available.get(b) - available.get(a) || a.localeCompare(b, 'de'),
    );
    if (!roster.length) throw Error('Keine Parteien verfügbar');
    party = selectedParty(party) || roster[0];
    $('party').replaceChildren(...roster.map((p) => new Option(p, p)));
    $('party').value = party;
  }
  function chooseParty(p) {
    const pick = selectedParty(p);
    if (!pick) return;
    party = pick;
    if (mode === 'winner') mode = 'share';
    redraw();
  }

  function legend() {
    ({ winners, scale } = Atlas.legend({
      $,
      asText,
      mode,
      party,
      ballot,
      ids,
      get,
      year,
      vintage,
      top,
      voteTitle,
      chooseParty,
      diff,
      names,
      share,
      isCompare,
    }));
  }
  function chart(nr) {
    Atlas.chart(nr, {
      $,
      asText,
      keyFor,
      get,
      vintage,
      isCompare,
      title,
      voteTitle,
      names,
      number,
      percent,
      share,
      party,
      mode,
      roster,
      chooseParty,
      signed,
    });
  }
  function closeChart() {
    picked = null;
    $('chart').hidden = true;
    $('search').value = '';
    if (areas) paint();
  }
  $('close').onclick = closeChart;
  function select(nr) {
    picked = nr;
    paint();
    chart(nr);
    $('chart').scrollTop = 0;
    paths.get(nr).closeTooltip();
    $('search').value = nr + ' · ' + keyFor(nr).name;
  }
  function search() {
    const q = $('search').value.trim().toLowerCase();
    const code = q.match(/^(\d{1,3})(?:\s*·.*)?$/);
    let rows = code
      ? [code[1].padStart(vintage === 'states' ? 2 : 3, '0')].filter((n) => paths.has(n))
      : ids.filter((n) => q && keyFor(n).name.toLowerCase().includes(q));
    if (rows.length !== 1) {
      $('search').setCustomValidity(
        rows.length ? 'Bitte einen der Treffer auswählen.' : 'Kein passendes Gebiet.',
      );
      $('search').reportValidity();
      return;
    }
    const nr = rows[0];
    select(nr);
    const wide = window.innerWidth > 760;
    map.fitBounds(paths.get(nr).getBounds(), {
      maxZoom: 12,
      animate: false,
      paddingTopLeft: [16, 72],
      paddingBottomRight: wide ? [390, 55] : [16, Math.floor(map.getSize().y * 0.68)],
    });
  }
  $('search').oninput = () => {
    $('search').setCustomValidity('');
    if (/^\d{3} · /.test($('search').value)) search();
  };
  $('search').onkeydown = (e) => {
    if (e.key === 'Enter') search();
  };
  $('go').onclick = search;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('about').open) closeChart();
  });
  function redraw() {
    const next = geoYear(),
      initial = !areas;
    results =
      next === 'states'
        ? {
            prior: Atlas.aggregate(rawResults.old, stored.old, names.old),
            new: Atlas.aggregate(rawResults.new, stored.new, names.new),
          }
        : rawResults;
    if (next !== vintage) {
      picked = null;
      $('chart').hidden = true;
      vintage = next;
      makeLayers();
    }
    for (const [id, value] of [
      ['years', names[year]],
      ['modes', mode],
      ['ballots', ballot],
      ['pairs', pair],
    ]) {
      for (const b of $(id).children)
        b.setAttribute(
          'aria-pressed',
          String(
            id === 'years' && isCompare()
              ? pair.split('-').includes(b.dataset.val)
              : b.dataset.val === value,
          ),
        );
    }
    $('pairRow').hidden = !isCompare();
    const labels = document.querySelectorAll('.tags b');
    labels[0].textContent = names.old;
    labels[1].textContent = names.new;
    const dates = Atlas.dates;
    $('subtitle').textContent = isCompare()
      ? vintage === 'states'
        ? '16 Bundesländer · Stimmen je Land summiert' +
          (names.old === '1990' ? ' · GRÜNE 1990 inkl. B90/Gr' : '')
        : 'Vergleich auf Grenzen von ' +
          names.new +
          (pair.includes('2005')
            ? ' · 2005 einschließlich Nachwahl Dresden I.'
            : pair.includes('2021')
              ? ' · 2021 einschließlich Teilwiederholung in Berlin.'
              : ' · Amtlich umgerechnete Vorwahlwerte für ' + names.old + '.')
      : dates[names[year]];
    $('partyRow').hidden = mode === 'winner';
    $('scaleRow').hidden = mode === 'winner' || mode === 'delta';
    $('divider').hidden = mode !== 'swipe';
    $('caption').textContent =
      mode === 'swipe'
        ? names.old + ' links · ' + names.new + ' rechts'
        : mode === 'delta'
          ? 'Gewinn / Verlust · ' + names.new + ' minus ' + names.old
          : 'Wahlkreis anklicken für alle Ergebnisse';
    if (source) status(source, sourceState);
    options();
    legend();
    paint();
    if (picked) chart(picked);
    if (initial) reset();
  }
  function bindGroup(id, fn) {
    for (const b of $(id).children) b.onclick = () => fn(b.dataset.val);
  }
  // Beim Wechsel des Gebietsstands wird die bisherige Wahlkreisauswahl aufgehoben.
  function changePair(next, selected) {
    if (next !== pair) {
      pair = next;
      const [old, recent] = pair.split('-');
      names = { old, new: recent, prior: old };
      stored = Atlas.series(pair);
      vintage = '';
      picked = null;
      year = selected === old ? 'old' : 'new';
      load();
    } else {
      year = selected === names.old ? 'old' : 'new';
      redraw();
    }
  }
  bindGroup('years', (x) => {
    if (isCompare()) mode = 'share';
    const defaultPairs = Object.fromEntries(
      Atlas.years.map((y, i) => [y, Atlas.pairs[i] || Atlas.pairs.at(-1)]),
    );
    changePair(defaultPairs[x], x);
  });
  bindGroup('pairs', (x) => changePair(x, x.split('-')[1]));
  bindGroup('modes', (x) => {
    mode = x;
    redraw();
  });
  bindGroup('ballots', (x) => {
    ballot = x;
    load();
  });
  $('party').onchange = () => chooseParty($('party').value);
  $('scale').onchange = redraw;
  $('sources').onclick = $('info').onclick = () => $('about').showModal();
  let pending;
  function status(text, state) {
    source = text;
    sourceState = state;
    $('status').textContent =
      text + ' · ' + ids.length + (vintage === 'states' ? ' Bundesländer' : ' Wahlkreise');
    $('status').title = '';
    $('status').className = state;
    $('retry').hidden = state !== 'fallback';
  }
  async function load() {
    // Die lokale Fassung ist sofort verfügbar. Eine veraltete Antwort wird ignoriert.
    const seq = ++version;
    pending?.abort();
    rawResults = {};
    for (const key of stored.byState ? ['old', 'new'] : ['old', 'new', 'prior']) {
      rawResults[key] = Object.fromEntries(
        Object.keys(stored[key]).map((n) => {
          const d = stored[key][n];
          return [n, { ...d[ballot], voters: d.voters, eligible: d.eligible }];
        }),
      );
    }
    redraw();
    $('registry').hidden = !eaChoice.db();
    if (file || !eaChoice.db()) {
      status('Lokaler Datenstand', 'local');
      return;
    }
    status('Datenbank wird abgefragt …', 'loading');
    const req = new AbortController();
    pending = req;
    const timer = setTimeout(() => req.abort(), 20000);
    try {
      const data = await Atlas.fetchPair(pair, ballot, req.signal, stored);
      if (seq !== version) return;
      rawResults = data;
      redraw();
      status('Supabase', 'live');
      $('registry').hidden = false;
    } catch (e) {
      if (seq !== version) return;
      console.warn('Election Atlas', e.message);
      status('API nicht verfügbar · lokale Daten', 'fallback');
      $('status').title = e.message;
    } finally {
      clearTimeout(timer);
    }
  }
  $('retry').onclick = load;
  window.addEventListener('ea-choice', (event) => {
    changeBackground(event);
    if ((event.detail[0] === '1') !== eaChoice.db()) load();
    else redraw();
  });
  applyBackground();
  load();
  let timer;
  new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      map.invalidateSize();
      if (!picked && map.getZoom() < 7) fit(areas.getBounds());
      clip();
    }, 100);
  }).observe($('map'));
})();

if (location.hash === '#quellen') {
  const dialog = document.getElementById('about');
  dialog.showModal();
  document.getElementById('quellen').scrollIntoView({ block: 'start' });
  dialog.addEventListener(
    'close',
    () => history.replaceState(null, '', location.pathname + location.search),
    { once: true },
  );
}
