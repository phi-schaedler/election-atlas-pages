'use strict';
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  // Die Dateivorschau arbeitet mit den mitgelieferten Ergebnissen.
  const file = location.protocol === 'file:';

  Atlas.addOptions('ticks', Atlas.years);
  const years = Atlas.years;
  const ticks = Array.from($('ticks').children);
  ticks.forEach((b, i) => {
    b.dataset.year = years[i];
    b.removeAttribute('data-val');
    b.onclick = () => jump(years[i]);
  });
  for (const id of ['from', 'to']) $(id).replaceChildren(...years.map((y) => new Option(y, y)));
  const params = new URLSearchParams(location.search);
  const initialYear = years.includes(params.get('jahr')) ? params.get('jahr') : years.at(-1);
  let pair = Atlas.pairs[Math.max(1, years.indexOf(initialYear)) - 1],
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
  let year = initialYear === years[0] ? 'old' : 'new',
    ballot = params.get('stimme') === 'erste' ? 'first' : 'second',
    mode = params.get('modus') === 'delta' && params.get('vergleich') === '1' ? 'delta' : 'winner',
    party = 'SPD',
    picked = null;
  let vintage = '',
    areas,
    side,
    scale,
    roster = [],
    results = {},
    version = 0;
  let slider = params.get('vergleich') === '1' && mode !== 'delta',
    preferredLevel = 'districts';
  const isCompare = () => slider || mode === 'delta';
  const forcedStates = () => isCompare() && stored.byState;
  const states = () => preferredLevel === 'states' || forcedStates();
  const active = () => (isCompare() ? 'new' : year);
  let gemeinde = null,
    gemRequest = 0,
    gemAbort,
    gemKind = params.get('auszaehlung') === 'urne' ? 'urn' : 'total';
  const era = () => (isCompare() ? 'pair' : names[year]);
  const canGem = () => (isCompare() ? pair === '2021-2025' : ['2021', '2025'].includes(names[year]));
  const municipal = () => preferredLevel === 'gemeinden' && canGem() && gemeinde?.era === era();
  const geoYear = () =>
    municipal() ? 'gem-' + gemeinde.era + '-' + gemeinde.kind : states() ? 'states' : active();
  const single = () => !isCompare() && names[year] === '1949';
  const voteTitle = () =>
    single()
      ? 'Stimmen'
      : (isCompare() && names.old === '1949' ? 'Stimme 1949 / ' : '') +
        (ballot === 'second' ? 'Zweitstimmen' : 'Erststimmen');
  let names = { old: pair.split('-')[0], new: pair.split('-')[1], prior: pair.split('-')[0] };
  const title = () => (isCompare() ? names.old + ' und ' + names.new : names[year]);
  const get = (set, nr) => results[set === 'states' || set.startsWith('gem-') ? active() : set]?.[nr];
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
    if (b.unabhaengig) return 'Parteilos';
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
    map.fitBounds(bounds, { animate: false, paddingTopLeft: [16, 64], paddingBottomRight: [16, 111] });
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
    if (limits.isValid()) fit(limits);
  };
  function keyFor(nr) {
    return vintage.startsWith('gem-')
      ? gemeinde.meta[nr]
      : vintage === 'states'
        ? Atlas.states[nr]
        : stored[vintage][nr];
  }
  const controls = Atlas.classControls($('scaleRow'), redraw);
  const leftControls = Atlas.classControls($('leftScaleRow'), redraw);
  const partyMode = () => mode === 'winner' || mode === 'lead';
  // Prozentpunkte aus ungerundeten Stimmen. Sammelposten zählen nicht als Partei.
  function lead(row) {
    const ordered = Object.values(row.p).sort((a, b) => b - a);
    if ((row.other.Parteilose || 0) > ordered[1]) return null;
    return ordered.length < 2 || !row.valid ? null : ((ordered[0] - ordered[1]) * 100) / row.valid;
  }
  function shade(p, i, n) {
    const weight = n === 1 ? 1 : 0.2 + (0.8 * i) / (n - 1);
    const channels = main(p)
      .slice(1)
      .match(/../g)
      .map((c) => Math.round(255 + (parseInt(c, 16) - 255) * weight));
    return (
      '#' +
      channels
        .map((x) => x.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase()
    );
  }
  // Gesamtanteil aus den historischen Originalstimmen, auch wenn die Karte umgerechnete Wahlkreise verwendet.
  function nationalShare(key) {
    const source = key === 'prior' ? 'old' : key;
    const rows = municipal()
      ? results[key]
      : Atlas.prepareRows(
          rawResults[source],
          stored[source],
          names[source],
          false,
          isCompare(),
          names,
          isCompare(),
        );
    let sum = 0,
      total = 0,
      listed = false;
    for (const row of municipal() ? ids.map((n) => rows[n]) : Object.values(rows)) {
      total += row.valid;
      if (Object.hasOwn(row.p, party)) {
        listed = true;
        sum += row.p[party];
      }
    }
    return listed && total > 0 ? (sum * 100) / total : null;
  }
  let benchmarks = {};
  function deviation(key, nr) {
    const x = share(get(key, nr)),
      ref = benchmarks[key];
    return x == null || ref == null ? null : x - ref;
  }
  const statistics = { lead, shade, deviation, reference: (key) => percent(benchmarks[key]) };
  function detail(nr) {
    const entries = slider ? ['prior', active()] : [active()];
    if (mode === 'lead')
      return entries
        .map((k) => {
          const r = get(k, nr),
            v = lead(r);
          return names[k] + ' · ' + top(r) + ' · Vorsprung ' + (v == null ? '–' : signed(v));
        })
        .join(' / ');
    if (mode === 'national')
      return (
        party +
        ' · ' +
        entries
          .map((k) => names[k] + ' · Bund ' + statistics.reference(k) + ' · ' + signed(deviation(k, nr)))
          .join(' / ')
      );
    return '';
  }
  // Der linke Vergleichswert liegt auf neueren Grenzen und hat keine eigene Person.
  const showNames = () => (single() || ballot === 'first') && !states() && !municipal();
  const person = (nr) =>
    showNames() ? Atlas.direct.lookup(names[active()], nr, rawResults[active()]?.[nr]) : null;
  function tooltip(nr) {
    const w = person(nr);
    const line =
      (keyFor(nr).label || nr) +
      ' · ' +
      keyFor(nr).name +
      (w ? '\n' + names[active()] + ' · ' + Atlas.direct.label(w) + '\n' + Atlas.direct.status(w) : '');
    if (partyMode() || mode === 'national')
      return [
        line,
        ...(slider ? ['prior', active()] : [active()]).map((k) => {
          const r = get(k, nr),
            p = partyMode() ? top(r) : party;
          let value =
            names[k] + (k === 'prior' && w ? ' (umgerechnet)' : '') + ' · ' + p + ' ' + percent(share(r, p));
          if (mode === 'lead') value += ' · Vorsprung ' + (lead(r) == null ? '–' : signed(lead(r)));
          if (mode === 'national') value += ' · zum Bund ' + signed(deviation(k, nr));
          return value;
        }),
      ].join('\n');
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
    return line + '\n' + party + '  ' + percent(share(get(year, nr)));
  }
  const paths = new Map();
  const switchGeometry = Atlas.wk.control(map, (message) => {
    $('boundaryQuality').textContent = message;
  });
  function makeLayers() {
    if (areas) areas.remove();
    if (side) side.remove();
    paths.clear();
    const geo = vintage === 'old' ? stored.historicGeo : stored.recentGeo;
    const isLand = vintage === 'states';
    ids = Object.keys(municipal() ? gemeinde.meta : isLand ? Atlas.states : stored[vintage]).sort();
    if (isLand) ids = ids.filter((id) => results[active()][id] && (!isCompare() || results.prior[id]));
    // Westerheim weist 2021 nur einen ungetrennten Datensatz aus.
    if (municipal() && gemeinde.kind === 'urn' && era() !== '2025') ids = ids.filter((k) => k !== '08425134');
    const item = municipal() ? 'Gemeinde' : isLand ? 'Bundesland' : 'Wahlkreis';
    $('search').placeholder = item + ' oder Nr.';
    $('search').setAttribute('aria-label', item + ' oder Nummer suchen');
    $('go').setAttribute('aria-label', item + ' anzeigen');
    $('chart').setAttribute('aria-label', 'Ergebnisse · ' + item);
    const list = ids.map((id) => ({
      type: 'Feature',
      id,
      properties: {},
      geometry: municipal() ? gemeinde.meta[id].geometry : isLand ? Atlas.states[id].geometry : geo[id],
    }));
    areas = L.geoJSON(list, {
      renderer: baseRenderer,
      smoothFactor: municipal() ? 0.45 : 0,
      onEachFeature(f, l) {
        paths.set(f.id, l);
        l.bindTooltip(() => asText('div', tooltip(f.id)), { sticky: true, opacity: 1 });
        l.on('click', () => select(f.id));
        l.on('mouseover', () => l.setStyle({ color: '#162842', weight: 2 }));
        l.on('mouseout', () => l.setStyle(outline(f.id)));
      },
    }).addTo(map);
    side = L.geoJSON(municipal() && !isCompare() ? [] : list, {
      renderer: priorRenderer,
      interactive: false,
      smoothFactor: municipal() ? 0.45 : 0,
    });
    switchGeometry(isLand || municipal() ? null : names[vintage], areas, side);

    $('search').value = '';
  }
  function outline(nr) {
    return nr === picked
      ? { weight: 2.6, color: '#0f2c48' }
      : { weight: municipal() ? (map.getZoom() < 7 ? 0.21 : 0.68) : 0.85, color: '#fff' };
  }
  map.on('zoomend', () => {
    if (municipal() && areas) {
      for (const layer of slider ? [areas, side] : [areas])
        layer.eachLayer((l) => l.setStyle(outline(l.feature.id)));
    }
  });
  function style(nr, before) {
    let fill;
    const row = get(before ? 'prior' : vintage, nr);
    if (mode === 'winner') fill = top(row) === 'Gleichstand' ? zero : main(top(row));
    else if (mode === 'lead') fill = scale.winnerFill(top(row), lead(row));
    else if (mode === 'national') fill = scale.paint(deviation(before ? 'prior' : active(), nr));
    else if (mode === 'delta') fill = before ? scale.left.paint(share(row)) : scale.paint(diff(nr));
    else fill = scale.paint(share(row));
    return { ...outline(nr), fillColor: fill, fillOpacity: 1, opacity: 1, fill: true };
  }
  function paint() {
    areas.setStyle((f) => style(f.id, false));
    if (slider) {
      if (!map.hasLayer(side)) side.addTo(map);
      side.setStyle((f) => style(f.id, true));
      clip();
    } else side.remove();
    if (picked) {
      paths.get(picked).bringToFront();
      if (slider)
        side.eachLayer((l) => {
          if (l.feature.id === picked) l.bringToFront();
        });
    }
  }
  function options() {
    const available = new Map();
    for (const nr of ids) {
      for (const slot of isCompare() ? ['new', 'prior'] : [active()]) {
        for (const [p, n] of Object.entries(get(slot, nr).p)) {
          if (mode === 'delta' && diff(nr, p) == null) continue;
          available.set(p, (available.get(p) || 0) + n);
        }
      }
    }
    roster = [...available.keys()].sort(
      (a, b) => available.get(b) - available.get(a) || a.localeCompare(b, 'de'),
    );
    if (!roster.length) throw Error('Keine Parteien verfügbar');
    party = selectedParty(party) || (party === 'B90/Gr' && roster.includes('GRÜNE') ? 'GRÜNE' : roster[0]);
    $('party').replaceChildren(...roster.map((p) => new Option(p, p)));
    $('party').value = party;
  }
  function chooseParty(p) {
    const pick = selectedParty(p);
    if (!pick) return;
    party = pick;
    if (partyMode()) mode = 'share';
    redraw();
  }

  function legend() {
    if (mode === 'national')
      benchmarks = {
        [active()]: nationalShare(active()),
        prior: slider ? nationalShare('prior') : null,
      };
    scale = Atlas.legend({
      statistics,
      controls,
      leftControls,
      active,
      $,
      asText,
      mode,
      party,
      ballot,
      ids,
      get,
      vintage,
      top,
      slider,
      voteTitle,
      chooseParty,
      diff,
      names,
      share,
    });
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
    if (municipal()) Atlas.gem.explain($('bars'), keyFor(nr), gemeinde.kind, get(vintage, nr));
    const w = person(nr);
    if (w) $('bars').prepend(Atlas.direct.card(w, names[active()], isCompare() ? names.old : ''));
    if (detail(nr)) $('stats').textContent += ' · ' + detail(nr);
  }
  function closeChart() {
    picked = null;
    $('chart').hidden = true;
    $('search').value = '';
    if (areas) paint();
  }
  $('close').onclick = closeChart;
  function select(nr, matchName) {
    picked = nr;
    paint();
    chart(nr);
    if (matchName && municipal() && keyFor(nr).members.length > 1) {
      $('districtName').textContent = matchName + ' und ' + (keyFor(nr).members.length - 1) + ' weitere Orte';
      if (keyFor(nr).members.length === 2) $('districtName').textContent = keyFor(nr).name;
    }
    $('chart').scrollTop = 0;
    paths.get(nr).closeTooltip();
    $('search').value =
      municipal() && keyFor(nr).members.length > 1 ? keyFor(nr).name : nr + ' · ' + keyFor(nr).name;
  }
  const searchKey = (s) =>
    s
      .toLocaleLowerCase('de-DE')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ß/g, 'ss');
  // Manche KERG-Dateien schreiben z. B. MUENCHEN und KOELN.
  // Nur beim Suchen eine zweite Schreibweise zulassen, den Originalnamen erhalten.
  const variant = (s) => searchKey(s).replace(/([aou])e/g, '$1');
  const matchesKey = (name, query) =>
    searchKey(name).includes(searchKey(query)) || variant(name).includes(variant(query));
  function gemMatches(q) {
    const query = searchKey(q.split(' · ')[0].trim());
    if (!query) return [];
    return gemeinde.search
      .filter(
        ([a, n]) => paths.has(gemeinde.index[a]) && (a.startsWith(query) || searchKey(n).includes(query)),
      )
      .sort(
        (a, b) =>
          Number(searchKey(b[1]) === query) - Number(searchKey(a[1]) === query) ||
          a[1].localeCompare(b[1], 'de'),
      );
  }
  function refreshSearch() {
    if (municipal()) {
      $('search').placeholder = 'Gemeinde oder AGS';
      $('search').setAttribute('aria-label', 'Gemeinde oder Gemeindeschlüssel suchen');
      $('districts').replaceChildren();
      return;
    }
    const type = states() ? 'Bundesland' : 'Wahlkreis';
    $('search').placeholder = showNames() ? 'Name, Wahlkreis, Nr.' : type + ' oder Nr.';
    $('search').setAttribute(
      'aria-label',
      showNames() ? 'Erstplatzierte, Wahlkreis oder Nummer suchen' : type + ' oder Nummer suchen',
    );
    $('districts').replaceChildren(
      ...ids.map((n) => {
        const w = person(n);
        return new Option(n + ' · ' + keyFor(n).name + (w ? ' · ' + w.name : ''));
      }),
    );
  }
  function search() {
    const q = $('search').value.trim().toLowerCase();
    const match = q.match(/^(\d{8})(?:\s*·.*)?$/);
    const code = municipal() ? match : q.match(/^(\d{1,3})(?:\s*·.*)?$/);
    let rows, matchName;
    if (municipal()) {
      const hits = gemMatches(q),
        exact = hits.filter(([a, n]) => a === q.split(' · ')[0] || searchKey(n) === searchKey(q));
      const matches = exact.length ? exact : hits;
      rows = matches.map((r) => r[2]).filter((id) => paths.has(id));
      matchName = matches[0]?.[1];
    } else
      rows = code
        ? [code[1].padStart(vintage === 'states' ? 2 : 3, '0')].filter((n) => paths.has(n))
        : ids.filter((n) => q && (matchesKey(keyFor(n).name, q) || matchesKey(person(n)?.name || '', q)));
    if (!code && rows.length > 1 && showNames()) {
      const exact = rows.filter((n) => searchKey(person(n)?.name || '') === searchKey(q));
      if (exact.length === 1) rows = exact;
    }
    if (rows.length !== 1) {
      $('search').setCustomValidity(
        rows.length ? 'Bitte einen der Treffer auswählen.' : 'Kein passendes Gebiet.',
      );
      $('search').reportValidity();
      return;
    }
    const nr = rows[0];
    select(nr, matchName);
    const wide = window.innerWidth > 760;
    map.fitBounds(paths.get(nr).getBounds(), {
      maxZoom: 12,
      animate: false,
      paddingTopLeft: [16, 72],
      paddingBottomRight: wide
        ? [Math.min(390, map.getSize().x * 0.52), 112]
        : [16, Math.floor(map.getSize().y * 0.67)],
    });
  }
  $('search').oninput = () => {
    $('search').setCustomValidity('');
    if (municipal()) {
      const q = $('search').value;
      if (/^\d{8} · /.test(q)) search();
      else
        $('districts').replaceChildren(
          ...gemMatches(q)
            .slice(0, 40)
            .map(([a, n]) => new Option(a + ' · ' + n)),
        );
      return;
    }
    if (/^\d{2,3} · /.test($('search').value)) search();
  };
  $('search').onkeydown = (e) => {
    if (e.key === 'Enter') search();
  };
  $('go').onclick = search;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) closeChart();
  });
  function redraw() {
    $('gemButton').hidden = !canGem();
    if (preferredLevel === 'gemeinden' && !municipal()) {
      preferredLevel = 'districts';
      if (canGem()) loadGem(gemKind, ballot);
    }
    $('gemKind').hidden = !municipal();
    if (!canGem()) $('gemMessage').hidden = true;
    const next = geoYear(),
      initial = !areas;
    // Nur Originalzahlen auf Landesebene. Auf Wahlkreisebene liegt die Vorwahl auf den neueren Grenzen.
    const normalize = (key, geos, when) =>
      Atlas.prepareRows(
        rawResults[key],
        geos,
        when,
        states(),
        isCompare(),
        names,
        isCompare() && !partyMode(),
      );
    results = {};
    results[active()] = municipal() ? gemeinde.rows : normalize(active(), stored[active()], names[active()]);
    if (isCompare())
      results.prior = municipal()
        ? gemeinde.prior
        : states()
          ? normalize('old', stored.old, names.old)
          : normalize('prior', stored.new, names.old);
    const countChanged =
      next === 'states' && ids.length !== Object.keys(isCompare() ? results.prior : results[active()]).length;
    const newCoverage = next !== vintage || countChanged;
    if (newCoverage) {
      picked = null;
      $('chart').hidden = true;
      vintage = next;
      makeLayers();
    }
    for (const [id, value] of [
      ['modes', mode],
      ['ballots', ballot],
      ['gemKind', gemKind],
      ['levels', municipal() ? 'gemeinden' : states() ? 'states' : 'districts'],
    ]) {
      for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.dataset.val === value));
    }
    $('pairRow').hidden = !isCompare();
    $('berlin').hidden = +(isCompare() ? names.old : names[year]) < 1990;
    $('ballots').hidden = single();
    $('ballots').setAttribute(
      'aria-label',
      isCompare() && names.old === '1949' ? 'Stimmenart der späteren Wahl' : 'Stimmenart',
    );
    $('timeline').hidden = isCompare();
    window.walView(isCompare() ? 'pair' : 'bt');
    $('compare').setAttribute('aria-checked', String(slider));
    $('levels').firstElementChild.disabled = forcedStates();
    $('levels').firstElementChild.title = forcedStates()
      ? 'Für dieses Paar fehlen umgerechnete Wahlkreisdaten.'
      : '';
    $('from').value = names.old;
    $('to').value = names.new;
    for (const el of $('from').options) el.disabled = el.value >= names.new;
    for (const el of $('to').options) el.disabled = el.value <= names.old;
    const labels = document.querySelectorAll('.tags b');
    labels[0].textContent = names.old + (mode === 'delta' ? ' · Anteil' : '');
    labels[1].textContent = mode === 'delta' ? 'Δ ' + names.new + ' − ' + names.old : names.new;
    let note = Atlas.dates[names[year]];
    if (isCompare()) {
      note = forcedStates()
        ? ids.length + ' gemeinsame Länder · keine umgerechneten Wahlkreisdaten'
        : states()
          ? '16 Bundesländer · Originalstimmen je Land summiert'
          : 'Wahlkreisgrenzen ' + names.new + ' · Vorwahl umgerechnet';
      if (names.old === '1990' && !partyMode()) note += ' · 1990 inkl. B90/Gr bei GRÜNE';
      if (pair.includes('2021')) note += ' · inkl. Teilwiederholung in Berlin';
      if (pair.includes('2005')) note += ' · inkl. Nachwahl Dresden I';
      if (names.old === '1949') note += ' · 1949 eine Stimme, Auswahl gilt für ' + names.new;
    } else if (states()) note = note.split(' · ')[0] + ' · ' + ids.length + ' Bundesländer';
    if (single()) note += ' · Eine Stimme pro Person';
    if (+(isCompare() ? names.old : names[year]) < 1990) {
      note += ' · Ohne Berlin und ostdeutsche Länder';
      if (+(isCompare() ? names.old : names[year]) < 1957) note += ' und Saarland';
    }
    if (!isCompare() && ['1980', '1983'].includes(names[year]) && ballot === 'second')
      note +=
        ' · WK 247: ' + (names[year] === '1980' ? '80 Stimmen' : 'eine Stimme') + ' weniger als Wählende';
    if (municipal()) {
      const n = gemeinde.kind === 'urn';
      note = isCompare()
        ? '2021 → 2025 · Gemeinsame Vergleichsgebiete.'
        : names[year] +
          ' · ' +
          (n ? 'Nur Urnen- und Sonderwahl. ' : 'Mit Briefwahl. ') +
          Object.values(gemeinde.meta).filter((m) => m.members.length > 1).length +
          ' Gebiete gemeinsam ausgezählt.';
      if (era() !== '2025') note += ' Inkl. Teilwiederholung Berlin 2024.';
      if (n && era() !== '2025')
        note += ' Westerheim (08425134) ohne getrennten Briefwahlnachweis ausgeblendet.';
    }
    $('subtitle').textContent = note;
    $('partyRow').hidden = partyMode();
    $('scaleRow').hidden = mode === 'winner';
    $('leftOptions').hidden = mode !== 'delta' || !slider;
    $('scaleRow').querySelector('label').textContent =
      mode === 'delta' ? 'Differenz' : mode === 'national' ? 'Abstand' : 'Methode';
    $('divider').hidden = !slider;
    $('swipe').setAttribute(
      'aria-label',
      mode === 'delta'
        ? 'Trennlinie zwischen früherem Anteil und Veränderung'
        : 'Trennlinie zwischen den Wahlen',
    );
    const position = years.indexOf(names[year]);
    const caption = {
      winner: 'Stärkste Partei',
      share: 'Stimmenanteil',
      lead: 'Vorsprung',
      national: 'Abstand zum Bund',
      delta: 'Gewinn / Verlust',
    }[mode];
    $('caption').textContent =
      caption + ' · ' + (municipal() ? 'Gemeinden' : states() ? 'Bundesländer' : 'Wahlkreise');
    $('earlier').disabled = position === 0;
    $('later').disabled = position === years.length - 1;
    ticks.forEach((el, i) => {
      el.setAttribute('aria-pressed', String(i === position));
      el.setAttribute('aria-label', 'Bundestagswahl ' + years[i]);
    });
    $('ticks').setAttribute('aria-label', 'Wahljahr auswählen');
    if (!isCompare()) centerYear();
    refreshSearch();
    if (source) status(source, sourceState);
    options();
    legend();
    paint();
    if (picked) chart(picked);
    if (
      initial ||
      // Wer etwa von Berlin auf 1987 umschaltet, soll keine leere Karte sehen.
      (newCoverage &&
        picked === null &&
        !municipal() &&
        !Array.from(paths.values()).some((layer) => map.getBounds().intersects(layer.getBounds())))
    )
      reset();
  }
  // Nur die Leiste selbst verschieben, damit die Karte auf dem Handy stehen bleibt.
  function centerYear() {
    const rail = $('ticks'),
      b = ticks[years.indexOf(names[year])];
    if (!b || !rail.clientWidth) return;
    const dx = b.getBoundingClientRect().left - rail.getBoundingClientRect().left;
    if (dx < 2 || dx + b.offsetWidth > rail.clientWidth - 2)
      rail.scrollLeft += dx + (b.offsetWidth - rail.clientWidth) / 2;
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
  // Die Zeitleiste gehört nur zur Einzelkarte. Im Rechner gilt Von/Bis.
  function jump(x) {
    if (!years.includes(x) || isCompare()) return;
    if (x !== names[year]) cancelGem();
    const index = Math.max(1, years.indexOf(x));
    changePair(Atlas.pairs[index - 1], x);
  }
  $('earlier').onclick = () => jump(years[years.indexOf(names[year]) - 1]);
  $('later').onclick = () => jump(years[years.indexOf(names[year]) + 1]);
  $('from').onchange = $('to').onchange = () => {
    const a = $('from').value,
      b = $('to').value;
    if (a < b) {
      cancelGem();
      changePair(a + '-' + b, b);
    }
  };
  // Langsame Antworten nach Wechsel des Jahres, der Ebene oder der Einwilligung verwerfen.
  function cancelGem() {
    gemRequest++;
    gemAbort?.abort();
    $('gemMessage').hidden = true;
  }
  async function loadGem(kind, requestedBallot) {
    if (!canGem()) return;
    cancelGem();
    const ticket = gemRequest,
      message = $('gemMessage');
    message.textContent = 'Gemeinden werden geladen …';
    message.hidden = false;
    const target = era();
    const valid = () => ticket === gemRequest && canGem() && target === era();
    let data;
    try {
      data = await Atlas.gem.local(kind, requestedBallot, target);
    } catch (e) {
      if (valid()) message.textContent = 'Laden fehlgeschlagen. Bitte Gemeinden erneut wählen.';
      return;
    }
    if (!valid()) return;
    const changed = ballot !== requestedBallot;
    ballot = requestedBallot;
    preferredLevel = 'gemeinden';
    gemKind = kind;
    gemeinde = { ...data, status: 'Lokaler Datenstand', style: 'local' };
    message.hidden = true;
    const online = !file && eaChoice.db();
    if (online) {
      gemeinde.status = 'Supabase wird geprüft …';
      gemeinde.style = 'loading';
    }
    if (changed) load();
    else redraw();
    if (!online) return;
    const ctrl = (gemAbort = new AbortController());
    const timer = setTimeout(() => ctrl.abort(), 22000);
    try {
      const result = await Atlas.gem.live(data, ctrl.signal);
      if (!valid()) return;
      gemeinde = { ...result, status: 'Supabase', style: 'live' };
      results[active()] = gemeinde.rows;
      if (isCompare()) results.prior = gemeinde.prior;
    } catch (e) {
      if (!valid()) return;
      gemeinde.status = 'Lokale Daten · Live-Prüfung fehlgeschlagen';
      gemeinde.style = 'fallback';
    } finally {
      clearTimeout(timer);
    }
    status(source, sourceState);
  }
  bindGroup('gemKind', (kind) => loadGem(kind, ballot));
  bindGroup('levels', (level) => {
    if (level === 'gemeinden') return loadGem(gemKind, ballot);
    cancelGem();
    preferredLevel = level;
    redraw();
  });
  // Beim Einstieg aus der Einzelkarte 2021 das verfügbare kommunale Paar wählen.
  function viewChange(fn) {
    const was = municipal(),
      before = isCompare();
    fn();
    if (before !== isCompare()) cancelGem();
    if (was && isCompare() && pair !== '2021-2025') changePair('2021-2025', '2025');
    else redraw();
  }
  bindGroup('modes', (x) =>
    viewChange(() => {
      mode = x;
    }),
  );
  $('compare').onclick = () =>
    viewChange(() => {
      slider = !slider;
    });
  $('seats').onclick = () => Atlas.openSeats(isCompare() ? [names.old, names.new] : [names[year]]);
  bindGroup('ballots', (x) => {
    if (municipal()) return loadGem(gemKind, x);
    cancelGem();
    ballot = x;
    load();
  });
  $('party').onchange = () => chooseParty($('party').value);

  $('sources').onclick = $('info').onclick = () => $('about').showModal();
  let pending;
  function status(text, state) {
    source = text;
    sourceState = state;
    if (municipal()) {
      $('status').textContent = gemeinde.status + ' · ' + number(ids.length) + ' Gebiete';
      $('status').className = gemeinde.style;
      $('status').title = '';
      $('retry').hidden = gemeinde.style !== 'fallback';
      return;
    }
    $('status').textContent =
      text + ' · ' + ids.length + (vintage === 'states' ? ' Bundesländer' : ' Wahlkreise');
    $('status').title = '';
    $('status').className = state;
    $('retry').hidden = state !== 'fallback';
  }
  function loadOriginal() {
    rawResults = {};
    for (const key of stored.byState ? ['old', 'new'] : ['old', 'new', 'prior']) {
      rawResults[key] = Object.fromEntries(
        Object.entries(stored[key]).map(([n, d]) => [
          n,
          { ...d[Atlas.stimme(names[key], ballot)], voters: d.voters, eligible: d.eligible },
        ]),
      );
    }
  }
  async function load() {
    // Die lokale Fassung ist sofort verfügbar. Eine veraltete Antwort wird ignoriert.
    const seq = ++version;
    pending?.abort();
    loadOriginal();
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
      const data = await Atlas.loadSeries(pair, ballot, req.signal, stored);
      if (seq !== version) return;
      rawResults = data;
      redraw();
      status('Supabase', 'live');
      $('registry').hidden = false;
    } catch (e) {
      if (seq !== version) return;
      console.warn('Wal-Atlas', e.message);
      status('API nicht verfügbar · lokale Daten', 'fallback');
      $('status').title = e.message;
    } finally {
      clearTimeout(timer);
    }
  }
  $('retry').onclick = () => (municipal() ? loadGem(gemKind, ballot) : load());
  window.addEventListener('ea-choice', (event) => {
    changeBackground(event);
    if (municipal()) loadGem(gemKind, ballot);
    if ((event.detail[0] === '1') !== eaChoice.db()) load();
    else redraw();
  });
  applyBackground();
  load();
  if (params.get('ebene') === 'gemeinden' && canGem()) loadGem(gemKind, ballot);
  const initialWK = params.get('wk');
  if (!isCompare() && /^\d{3}$/.test(initialWK) && paths.has(initialWK)) {
    $('search').value = initialWK;
    search();
  }
  let timer;
  new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      map.invalidateSize();
      if (!isCompare()) centerYear();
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
