'use strict';
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  // Die Dateivorschau arbeitet mit den mitgelieferten Ergebnissen.
  const file = location.protocol === 'file:';

  Atlas.addOptions('years', Atlas.years);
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
  let pair = Atlas.pairs[Math.max(1, years.indexOf(initialYear))-1],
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
    mode = 'winner',
    party = 'SPD',
    picked = null;
  let vintage = '',
    areas,
    side,
    scale,
    roster = [],
    results = {},
    version = 0;
  let slider = new URLSearchParams(location.search).get('vergleich') === '1',
    preferredLevel = 'districts';
  const isCompare = () => slider || mode === 'delta';
  const forcedStates = () => isCompare() && stored.byState;
  const states = () => preferredLevel === 'states' || forcedStates();
  const active = () => (isCompare() ? 'new' : year);
  const geoYear = () => (states() ? 'states' : active());
  const voteTitle = () => (ballot === 'second' ? 'Zweitstimmen' : 'Erststimmen');
  let names = { old: pair.split('-')[0], new: pair.split('-')[1], prior: pair.split('-')[0] };
  const title = () => (isCompare() ? names.old + ' und ' + names.new : names[year]);
  const get = (set, nr) => results[set === 'states' ? active() : set]?.[nr];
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
    fit(limits);
  };
  function keyFor(nr) {
    return vintage === 'states' ? Atlas.states[nr] : stored[vintage][nr];
  }
  const controls = Atlas.classControls($('scaleRow'), redraw);
  const leftControls = Atlas.classControls($('leftScaleRow'), redraw);
  const partyMode = () => mode === 'winner' || mode === 'lead';
  // Prozentpunkte aus ungerundeten Stimmen. Sammelposten zählen nicht als Partei.
  function lead(row) {
    const ordered = Object.values(row.p).sort((a, b) => b - a);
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
    const rows = Atlas.prepareRows(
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
    for (const row of Object.values(rows)) {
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
  const showNames = () => ballot === 'first' && !states();
  const person = (nr) => showNames() ? Atlas.direct.lookup(names[active()], nr, rawResults[active()]?.[nr]) : null;
  function tooltip(nr) {
    const w = person(nr);
    const line = nr + ' · ' + keyFor(nr).name + (w
      ? '\n' + names[active()] + ' · ' + Atlas.direct.label(w) + '\n' + Atlas.direct.status(w)
      : '');
    if (partyMode() || mode === 'national')
      return [
        line,
        ...(slider ? ['prior', active()] : [active()]).map((k) => {
          const r = get(k, nr),
            p = partyMode() ? top(r) : party;
          let value = names[k] + (k === 'prior' && w ? ' (umgerechnet)' : '') + ' · ' + p + ' ' + percent(share(r, p));
          if (mode === 'lead') value += ' · Vorsprung ' + signed(lead(r));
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
      smoothFactor: 0,
      onEachFeature(f, l) {
        paths.set(f.id, l);
        l.bindTooltip(() => asText('div', tooltip(f.id)), { sticky: true, opacity: 1 });
        l.on('click', () => select(f.id));
        l.on('mouseover', () => l.setStyle({ color: '#162842', weight: 2 }));
        l.on('mouseout', () => l.setStyle(outline(f.id)));
      },
    }).addTo(map);
    side = L.geoJSON(list, { renderer: priorRenderer, interactive: false, smoothFactor: 0 });
    switchGeometry(isLand ? null : names[vintage], areas, side);

    $('search').value = '';
  }
  function outline(nr) {
    return nr === picked ? { weight: 2.6, color: '#0f2c48' } : { weight: 0.85, color: '#fff' };
  }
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
  function select(nr) {
    picked = nr;
    paint();
    chart(nr);
    $('chart').scrollTop = 0;
    paths.get(nr).closeTooltip();
    $('search').value = nr + ' · ' + keyFor(nr).name;
  }
  const searchKey = s => s.toLocaleLowerCase('de-DE').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
  function refreshSearch() {
    const type = states() ? 'Bundesland' : 'Wahlkreis';
    $('search').placeholder = showNames() ? 'Name, Wahlkreis, Nr.' : type + ' oder Nr.';
    $('search').setAttribute('aria-label', showNames() ? 'Erstplatzierte, Wahlkreis oder Nummer suchen' : type + ' oder Nummer suchen');
    $('districts').replaceChildren(...ids.map(n => {
      const w = person(n);
      return new Option(n + ' · ' + keyFor(n).name + (w ? ' · ' + w.name : ''));
    }));
  }
  function search() {
    const q = $('search').value.trim().toLowerCase();
    const code = q.match(/^(\d{1,3})(?:\s*·.*)?$/);
    let rows = code
      ? [code[1].padStart(vintage === 'states' ? 2 : 3, '0')].filter((n) => paths.has(n))
      : ids.filter(n => q && (searchKey(keyFor(n).name).includes(searchKey(q)) || searchKey(person(n)?.name || '').includes(searchKey(q))));
    if (!code && rows.length > 1 && showNames()) {
      const exact = rows.filter(n => searchKey(person(n)?.name || '') === searchKey(q));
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
    select(nr);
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
    results[active()] = normalize(active(), stored[active()], names[active()]);
    if (isCompare())
      results.prior = states()
        ? normalize('old', stored.old, names.old)
        : normalize('prior', stored.new, names.old);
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
      ['levels', states() ? 'states' : 'districts'],
    ]) {
      for (const b of $(id).children)
        b.setAttribute(
          'aria-pressed',
          String(
            id === 'years' && isCompare() ? pair.split('-').includes(b.dataset.val) : b.dataset.val === value,
          ),
        );
    }
    $('pairRow').hidden = !isCompare();
    $('years').hidden = isCompare();
    for (const link of document.querySelectorAll('.sections a')) {
      if (link.dataset.view === (isCompare() ? 'pair' : 'bt')) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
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
        ? 'Nur Bundesländer · keine vergleichbaren Wahlkreisgrenzen'
        : states()
          ? '16 Bundesländer · Originalstimmen je Land summiert'
          : 'Wahlkreisgrenzen ' + names.new + ' · Vorwahl umgerechnet';
      if (names.old === '1990' && !partyMode()) note += ' · 1990 inkl. B90/Gr bei GRÜNE';
      if (pair.includes('2021')) note += ' · inkl. Teilwiederholung in Berlin';
      if (pair.includes('2005')) note += ' · inkl. Nachwahl Dresden I';
    } else if (states()) note = note.split(' · ')[0] + ' · 16 Bundesländer';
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
    const start = years.indexOf(names[isCompare() ? 'old' : year]),
      end = years.indexOf(names[active()]);
    const caption = {
      winner: 'Stärkste Partei',
      share: 'Stimmenanteil',
      lead: 'Vorsprung',
      national: 'Abstand zum Bund',
      delta: 'Gewinn / Verlust',
    }[mode];
    $('caption').textContent =
      (isCompare() ? names.old + ' – ' + names.new : names[year]) +
      ' · ' +
      caption +
      ' · ' +
      (states() ? 'Bundesländer' : 'Wahlkreise');
    $('earlier').disabled = start === 0;
    $('later').disabled = end === years.length - 1;
    ticks.forEach((el, i) => {
      const marked = i === start || i === end;
      el.setAttribute('aria-pressed', String(marked));
      el.classList.toggle('between', i > start && i < end);
      el.classList.toggle('span', i >= start && i < end);
      el.title = isCompare() ? years[Math.max(0, i - 1)] + ' – ' + years[Math.max(i, 1)] : years[i];
      el.setAttribute('aria-label', el.title);
    });
    if (isCompare()) $('ticks').ariaLabel = 'Vergleich bis zum gewählten Jahr mit der vorherigen Wahl';
    else $('ticks').ariaLabel = 'Wahljahr auswählen';
    refreshSearch();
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
  function jump(x) {
    const index = Math.max(1, years.indexOf(x));
    changePair(Atlas.pairs[index - 1], isCompare() ? years[index] : x);
  }
  function shift(step) {
    if (!isCompare()) return jump(years[years.indexOf(names[year]) + step]);
    const a = years[years.indexOf(names.old) + step],
      b = years[years.indexOf(names.new) + step];
    if (a && b) changePair(a + '-' + b, b);
  }
  $('earlier').onclick = () => shift(-1);
  $('later').onclick = () => shift(1);
  $('from').onchange = $('to').onchange = () => {
    const a = $('from').value,
      b = $('to').value;
    if (a < b) changePair(a + '-' + b, b);
  };
  bindGroup('years', jump);
  bindGroup('levels', (level) => {
    preferredLevel = level;
    redraw();
  });
  bindGroup('modes', (x) => {
    mode = x;
    redraw();
  });
  $('compare').onclick = () => {
    slider = !slider;
    redraw();
  };
  $('seats').onclick = () => Atlas.openSeats(isCompare() ? [names.old, names.new] : [names[year]]);
  bindGroup('ballots', (x) => {
    ballot = x;
    load();
  });
  $('party').onchange = () => chooseParty($('party').value);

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
      const data = await Atlas.loadSeries(pair, ballot, req.signal, stored);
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
