'use strict';
// Die drei neuen Karten und „Vor Ort“ nutzen denselben geprüften Datenstand.
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, cls) => {
    const a = document.createElement(tag);
    if (text != null) a.textContent = text;
    if (cls) a.className = cls;
    return a;
  };
  const button = (text, action, cls) => {
    const a = el('button', text, cls);
    a.type = 'button';
    a.onclick = action;
    return a;
  };
  const format = (x) => x.toLocaleString('de-DE');
  const fixed = (x) => x.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const percent = (n) => (Number.isFinite(n) ? fixed(n) + ' %' : '–');
  const difference = (n) => (Number.isFinite(n) ? (n > 0 ? '+' : '') + fixed(n) + ' Pp.' : '–');
  const sortName = (a, b) => a.localeCompare(b, 'de');
  const names = {
    eu: 'Europawahl',
    compare: 'Vergleichsrechner',
    region: 'Landesparlamentswahl',
    place: 'Vor Ort',
  };
  const choice = new URLSearchParams(location.search).get('view');
  const view = Object.hasOwn(names, choice) ? choice : 'eu';

  document.title = names[view] + ' · Wal-Atlas';
  $('title').textContent = ['eu', 'region'].includes(view) ? 'Wahldaten' : names[view];
  $('sources').onclick = $('info').onclick = () => $('about').showModal();
  let selection;
  const clearSelection = () => {
    selection?.remove();
    selection = null;
  };
  const close = () => {
    clearSelection();
    $('chart').hidden = true;
  };
  $('close').onclick = close;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
  const data = (Atlas.extra = {});
  const loading = new Map();
  // Nur interne Dateipfade aus den nachfolgenden festen Wahllisten laden.
  function load(file) {
    if (!loading.has(file))
      loading.set(
        file,
        new Promise((resolve, reject) => {
          const script = document.createElement('script');
          const version = ({ 'boundaries/2005': '4b64552a8a59', 'atlas/therst': '4137bac30b14', 'atlas/bwerst': 'cb31c7c00d94', 'atlas/sterst': '90d5a92faa79', 'atlas/snerst': '4f4455245885', 'atlas/mverst': 'd6a1798a4fd9', 'atlas/bberst': 'eefaee1ee3ab', 'atlas/beerst': 'fe6c7ba7171d', 'atlas/landdetails': '984ab464a0b0', 'atlas/parlamente': '97ab8e22ab68' })[file] || '20261228a';
          script.src = 'data/' + file + '.js?v=' + version;
          script.onload = resolve;
          script.onerror = () => {
            loading.delete(file);
            reject(Error('Datei fehlt: ' + file + '.js'));
          };
          document.head.append(script);
        }),
      );
    return loading.get(file);
  }
  // Der zusätzliche Dienst wird erst nach separater Einrichtung und Freigabe genutzt.
  // Identische Gebietslisten und amtliche Kontrollsummen schützen vor Teillieferungen.
  const remoteJobs = new Map(),
    actual = new Set();
  const survey = () => {
    $('delivery').textContent = actual.has('fallback')
      ? 'Ersatzdaten aus dem Website-Paket'
      : actual.has('live')
        ? 'Europa und Regionen · Supabase'
        : 'Europa und Regionen · Website-Paket';
  };
  survey();
  const parliamentChecks = {
    '14-1990': [2633422, 160, 0],
    '14-1994': [2063782, 120, 0],
    '14-1999': [2164072, 120, 0],
    '14-2004': [2080135, 124, 0],
    '14-2009': [1797349, 132, 0],
    '14-2014': [1637499, 126, 0],
    '13-1990': [895999, 66, 0],
    '13-1994': [977867, 71, 0],
    '13-1998': [1084611, 71, 0],
    '13-2002': [970031, 71, 0],
    '13-2006': [818061, 71, 0],
    '13-2011': [681375, 71, 0],
    '13-2016': [806419, 71, 0],
    '12-1990': [1273906, 88, 0],
    '12-1994': [1072019, 88, 0],
    '12-1999': [1102360, 89, 0],
    '12-2004': [1168909, 88, 0],
    '12-2009': [1388722, 88, 0],
    '12-2014': [987321, 88, 0],
    '11-1990': [2019198, 241, 23],
    '11-1995': [1669186, 206, 23],
    '11-1999': [1563576, 169, 23],
    '11-2001': [1623338, 141, 12],
    '11-2006': [1377355, 149, 12],
    '11-2011': [1461185, 149, 12],
    '11-2016': [1635169, 160, 12],
    '11-2021': [1821664, 147, 12],
    '08-2026': [5375109, 157, 0],
    '08-1992': [4949199, 146, 0],
    '08-1996': [4784129, 155, 0],
    '08-2001': [4530763, 128, 0],
    '08-2006': [3960615, 139, 0],
    '08-2011': [4983719, 138, 0],
    '08-2016': [5361250, 143, 0],
    '08-2021': [4859651, 154, 0],
    '09-2023': [13658782, 203, 0],
    '09-2018': [13564747, 205, 0],
    '11-2026': [1825672, 153, 12],
    '11-2023': [1516860, 159, 0],
    '12-2024': [1501619, 88, 0],
    '12-2019': [1265106, 88, 0],
    '04-2023': [1263908, 87, 0],
    '04-2019': [1469506, 84, 0],
    '02-2025': [4371246, 121, 0],
    '02-2020': [4062376, 123, 0],
    '06-2023': [2813313, 133, 0],
    '06-2018': [2881261, 137, 0],
    '13-2026': [1015323, 71, 8],
    '13-2021': [913863, 79, 8],
    '03-2022': [3623886, 146, 0],
    '03-2017': [3827850, 137, 0],
    '05-2022': [7146831, 195, 0],
    '05-2017': [8487413, 199, 0],
    '07-2026': [2028230, 105, 0],
    '07-2021': [1934879, 101, 0],
    '10-2022': [452411, 51, 0],
    '10-2017': [533783, 51, 0],
    '14-2024': [2347973, 120, 0],
    '14-2019': [2166457, 119, 419],
    '15-2026': [1315282, 83, 14],
    '15-1990': [1412512, 106, 0],
    '15-1994': [1134430, 99, 0],
    '15-1998': [1495531, 116, 0],
    '15-2002': [1160985, 115, 0],
    '15-2006': [902254, 97, 0],
    '15-2011': [993502, 105, 0],
    '15-2016': [1122877, 87, 0],
    '15-2021': [1063697, 97, 14],
    '01-2022': [1387398, 69, 0],
    '01-2017': [1474508, 73, 0],
    '16-1990': [1403354, 89, 0],
    '16-1994': [1421748, 88, 0],
    '16-1999': [1161181, 88, 0],
    '16-2004': [1010578, 88, 0],
    '16-2009': [1054297, 88, 0],
    '16-2014': [941719, 91, 0],
    '16-2024': [1207883, 88, 0],
    '16-2019': [1108388, 90, 0],
  };
  const packageTotals = {
    ...Atlas.totals,
    ...Object.fromEntries(Atlas.euBerlin.years.map((y) => ['eube' + y, true])),
    parlamente: parliamentChecks,
    landdetails: true,
    beerst: true,
    bberst: true,
    therst: true,
    bwerst: true,
    sterst: true,
    snerst: true,
    mverst: true,
  };
  function checkParliaments(values) {
    const sum = (obj) =>
      Object.values(obj).reduce((a, b) => (Number.isSafeInteger(b) && b >= 0 ? a + b : NaN), 0);
    if (Object.keys(values).length !== Object.keys(parliamentChecks).length) throw Error('Wahl fehlt');
    for (const [k, [votes, total, count]] of Object.entries(parliamentChecks)) {
      const r = values[k];
      if (
        !r ||
        r.valid !== votes ||
        sum(r.p) !== votes ||
        r.total !== total ||
        sum(r.seats) !== total ||
        !r.name ||
        !r.date.endsWith(k.slice(3)) ||
        !(r.voters > 0 && r.voters <= r.eligible) ||
        Object.keys(r.areas || {}).length !== count
      )
        throw Error('Landesergebnis fehlerhaft');
      if (k === '13-1990') {
        const direct = Object.values(r.directOnly || {});
        if (direct.length !== 33 || direct.filter(d => d[2] === 'CDU').length !== 29 ||
            direct.filter(d => d[2] === 'SPD').length !== 4 ||
            direct.some(([area, person, , share]) => !area || !person || !Number.isFinite(share) || share <= 0 || share > 100))
          throw Error('Direktmandate 1990 unvollständig');
      }
      if (k.startsWith('14-') && k < '14-2004') {
        const all = Object.values(r.archive || {});
        const first = all.filter(t => t.first);
        const firstTotal = { '14-1990': 2603388, '14-1994': 1652827, '14-1999': 2140314 }[k];
        if (all.length !== (k === '14-1990' ? 80 : 60) || first.length !== (k === '14-1994' ? 49 : all.length) ||
            all.some(t => !t.name || sum(t.second.p) !== t.second.valid) ||
            all.reduce((n,t) => n + t.second.valid,0) !== votes ||
            first.some(t => sum(t.first.p) !== t.first.valid) ||
            first.reduce((n,t) => n + t.first.valid,0) !== firstTotal ||
            (k !== '14-1994' && (r.first?.valid !== firstTotal || sum(r.first.p) !== firstTotal)))
          throw Error('Wahlkreisarchiv Sachsen unvollständig');
      }
      if (!count) continue;
      if (k === '14-2019') {
        const gs = Object.values(r.areas);
        if (gs.some(g => !g.name || g.first?.valid !== sum(g.first.p)) ||
            gs.reduce((n,g) => n + g.first.valid,0) !== 2159850)
          throw Error('Direktstimmen der sächsischen Gemeinden unvollständig');
      }
      const parts = Object.values(r.areas);
      if (
        parts.some((a) => a.valid !== sum(a.p)) ||
        parts.reduce((n, a) => n + a.valid, 0) !== votes ||
        Object.entries(r.p).some(([p, v]) => parts.reduce((n, a) => n + (a.p[p] || 0), 0) !== v)
      )
        throw Error('Gebietsprüfung fehlgeschlagen');
    }
  }
  function checkDelivery(key, values) {
    if (key.startsWith('eube')) return Atlas.euBerlin.validate(key.slice(4), values);
    if (key === 'therst') return Atlas.agh.validateTH(values);
    if (key === 'bwerst') return Atlas.agh.validateBW(values);
    if (key === 'sterst') return Atlas.agh.validate(values, false, false, false, true);
    if (key === 'snerst') return Atlas.agh.validate(values, false, false, true);
    if (key === 'beerst' || key === 'bberst' || key === 'mverst') return Atlas.agh.validate(values, key === 'bberst', key === 'mverst');
    if (key === 'landdetails') return Atlas.parliament.validate(values);
    if (key === 'parlamente') return checkParliaments(values);
    const groups = key.startsWith('ew') ? { [key]: values } : values;
    const expected = packageTotals[key];
    if (!groups || Object.keys(groups).length !== Object.keys(expected).length) throw Error('Fehlende Wahl');
    for (const [group, totals] of Object.entries(expected)) {
      const incoming = groups[group];
      if (!incoming || Object.keys(incoming).length !== Object.keys(totals).length)
        throw Error('Fehlende Gebiete');
      for (const [id, n] of Object.entries(totals)) {
        const r = incoming[id];
        if (
          !r ||
          typeof r.name !== 'string' ||
          !r.name ||
          r.valid !== n ||
          !r.p ||
          !Object.values(r.p).every((v) => Number.isSafeInteger(v) && v >= 0) ||
          Object.values(r.p).reduce((a, b) => a + b, 0) !== n
        )
          throw Error('Fehler in den Stimmen');
        if (
          key !== 'regional' &&
          (!Number.isSafeInteger(r.eligible) ||
            !Number.isSafeInteger(r.voters) ||
            !Number.isSafeInteger(r.invalid) ||
            r.voters > r.eligible ||
            r.valid + r.invalid !== r.voters)
        )
          throw Error('Beteiligung fehlerhaft');
      }
    }
  }
  const live = () => Atlas.europaLive === true && eaChoice.db() && /^https?:$/.test(location.protocol);
  const connected = live();
  window.addEventListener('ea-choice', () => {
    if (live() !== connected) location.reload();
  });
  const checkedLocal = new WeakSet();
  function extra(key) {
    if (!Object.hasOwn(packageTotals, key) || !live())
      return load('atlas/' + key).then(() => {
        if ((key === 'beerst' || key === 'bberst' || key === 'mverst' || key === 'therst' || key === 'bwerst' || key === 'sterst' || key === 'snerst' || key === 'landdetails' || key === 'parlamente' || key.startsWith('eube')) && !checkedLocal.has(data[key])) {
          checkDelivery(key, data[key]);
          checkedLocal.add(data[key]);
        }
      });
    if (!remoteJobs.has(key))
      remoteJobs.set(
        key,
        (async () => {
          const controller = new AbortController(),
            timer = setTimeout(() => controller.abort(), 9000);
          try {
            const url = new URL('./atlas-ergebnisse', Atlas.api);
            url.searchParams.set('paket', key);
            if (key === 'landdetails' || key === 'parlamente') url.searchParams.set('v', 'th1990');
            const response = await fetch(url, { credentials: 'omit', signal: controller.signal });
            if (!response.ok) throw Error('Dienst nicht erreichbar');
            const payload = await response.json();
            if (payload.paket !== key) throw Error('Falsches Paket');
            checkDelivery(key, payload.daten);
            data[key] = payload.daten;
            actual.add('live');
          } catch {
            actual.add('fallback');
            await load('atlas/' + key);
            if (key === 'beerst' || key === 'bberst' || key === 'mverst' || key === 'therst' || key === 'bwerst' || key === 'sterst' || key === 'snerst' || key === 'landdetails' || key === 'parlamente' || key.startsWith('eube')) checkDelivery(key, data[key]);
          } finally {
            clearTimeout(timer);
            survey();
          }
        })(),
      );
    return remoteJobs.get(key);
  }

  const euYears = Array.from({ length: 10 }, (_, i) => String(1979 + 5 * i));
  const local = {
    be23: [
      'Abgeordnetenhaus Berlin 2023',
      'Berlin 2023',
      'bezirke',
      'Bezirk',
      'Wiederholungswahl · Zweitstimmen',
    ],
    be14: ['Europawahl 2014', 'EU 2014', 'bezirke', 'Bezirk', 'Stimmen'],
    be19: ['Europawahl 2019', 'EU 2019', 'bezirke', 'Bezirk', 'Stimmen'],
    be24: ['Europawahl 2024', 'EU 2024', 'bezirke', 'Bezirk', 'Stimmen'],
    be25: ['Bundestagswahl 2025', 'BT 2025', 'bezirke', 'Bezirk', 'Zweitstimmen'],
    bblt: ['Landtag Brandenburg 2024', 'LT 2024', 'bb', 'Gemeinde / Amt', 'Zweitstimmen'],
    bb24: ['Europawahl 2024', 'EU 2024', 'bb', 'Gemeinde / Amt', 'Stimmen'],
    bb25: ['Bundestagswahl 2025', 'BT 2025', 'bb', 'Gemeinde / Amt', 'Zweitstimmen'],
    sn24: ['Europawahl 2024', 'EU 2024', 'sn', 'Vergleichsgebiet', 'Stimmen'],
    sn25: ['Bundestagswahl 2025', 'BT 2025', 'sn', 'Vergleichsgebiet', 'Zweitstimmen'],
    snland: ['Landtag Sachsen 2024', 'LT 2024', 'sn', 'Vergleichsgebiet', 'Listenstimmen'],
    snlt: ['Landtag Sachsen 2024', 'LT 2024', 'gemeinden14', 'Gemeinde', 'Listenstimmen'],
  };
  const labels = {
    ...Object.fromEntries(euYears.map((y) => ['eu' + y, 'Europawahl ' + y])),
    ...Object.fromEntries(Atlas.years.map((y) => ['bt' + y, 'Bundestagswahl ' + y])),
    ...Object.fromEntries(Object.entries(local).map(([k, v]) => [k, v[0]])),
  };
  const short = (k) =>
    parliamentChecks[k]
      ? house(k) + ' ' + k.slice(3) + (k === '11-2021' ? ' (ungültig erklärt)' : '')
      : local[k]?.[1] || k.slice(0, 2).toUpperCase() + ' ' + k.slice(2);
  const states = Object.fromEntries(Object.entries(Atlas.states).map(([k, v]) => [k, v.geometry]));
  const fields = $('fields'),
    legend = $('legend');
  const map = L.map('map', {
    zoomControl: false,
    zoomAnimation: false,
    zoomSnap: 0.1,
    zoomDelta: 0.5,
    minZoom: 4,
    maxZoom: 16,
    attributionControl: false,
  }).setView([51, 10], 5);
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  const credits = L.control.attribution({ prefix: false }).addTo(map);
  credits.addAttribution(
    '© <a href="https://www.bundeswahlleiterin.de/">Bundeswahlleiterin</a> · © <a href="https://www.bkg.bund.de/">BKG</a> (2026) <a href="https://www.govdata.de/dl-de/by-2-0">dl-de/by-2-0</a> · <a href="https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf">Datenquellen</a> · bearbeitet',
  );
  if (view === 'place')
    credits.addAttribution(
      'ZEIT ONLINE 1949–1994 · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>',
    );
  if (view === 'eu')
    credits.addAttribution(
      'Berlin · <a href="https://www.statistik-berlin-brandenburg.de/wahlen-berlin-wahlbezirksergebnisse/">Amt für Statistik Berlin-Brandenburg</a>',
    );
  if (view === 'region' || view === 'place') credits.addAttribution(
    '<a href="https://www.laiv-mv.de/Wahlen/Landtagswahlen/">Landeswahlleitung MV</a> · © BKG 2026, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> (bearbeitet)');
  if (view === 'region' || view === 'place')
    credits.addAttribution('<a href="https://www.wahlen.sachsen.de/">Statistisches Landesamt Sachsen</a> · © GeoSN 2019/2023, <a href="https://www.govdata.de/dl-de/by-2-0">dl-de/by-2-0</a> (bearbeitet)');
  if (view === 'region' || view === 'place')
    credits.addAttribution('<a href="https://wahlergebnisse.sachsen-anhalt.de/">Statistisches Landesamt Sachsen-Anhalt, Halle (Saale)</a> · bearbeitet');
  if (view === 'region' || view === 'place') credits.addAttribution(
    '<a href="https://wahlen.thueringen.de/landtagswahlen/lw_wahlergebnisse.asp">Thüringer Landesamt für Statistik</a> · ' +
    'TH 1990 nach <a href="https://commons.wikimedia.org/wiki/File:1990_Thuringian_state_election.svg">Erinthecute</a> ' +
    '(<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, bearbeitet)');
  if (view !== 'eu') credits.addAttribution('AfS Berlin-Brandenburg · Geoportal Berlin · StLA Sachsen');
  if (view === 'place' || view === 'region')
    credits.addAttribution(
      '© <a href="https://www.statistik-bw.de/service/karten-und-atlanten/wahlkreiskarten/">Statistisches Landesamt Baden-Württemberg, Stuttgart 2020 und Fellbach 2025</a> · <a href="https://opendata.stuttgart.de/de/dataset/kleinraumige-gliederung">Stadt Stuttgart</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, bearbeitet)',
    );
  if (view === 'region' || view === 'place')
    credits.addAttribution(
      '© <a href="https://geobasis-bb.de/lgb/de/geodaten/weitere-digitale-produkte/digitale-verwaltungsgrenzen/">GeoBasis-DE/LGB</a>, <a href="https://www.govdata.de/dl-de/by-2-0">dl-de/by-2-0</a> (Daten geändert) · <a href="https://opendata.potsdam.de/explore/assets/stadtteile/">Potsdam</a>',
    );
  if (view === 'region' || view === 'place')
    credits.addAttribution(
      '<a href="https://www.berlin.de/wahlen/historie/berliner-wahlen/artikel.778846.php">Berlin · Landeswahlleitung und AfS</a> · bearbeitet',
    );
  if (view === 'region') {
    // Auch bei schmalen Bildschirmen die Quellen unterhalb der Zeitleiste freihalten.
    const element = credits.getContainer();
    new ResizeObserver(() => {
      $('timeline').style.bottom = Math.max(24, element.offsetHeight + 6) + 'px';
    }).observe(element);
  }
  const bg = Atlas.background(map);
  bg.applyBackground();
  window.addEventListener('ea-choice', bg.changeBackground);
  const pane = map.createPane('beforePane');
  pane.style.pointerEvents = 'none';
  pane.style.zIndex = '405';
  const left = L.svg({ pane: 'beforePane', padding: 0.3 }).addTo(map);
  const right = L.svg({ padding: 0.3 }).addTo(map);
  const layers = L.featureGroup().addTo(map);
  function clip() {
    const s = +$('swipe').value;
    $('divider').style.setProperty('--split', s + '%');
    const a = map.containerPointToLayerPoint([0, 0]),
      b = map.containerPointToLayerPoint([(map.getSize().x * s) / 100, map.getSize().y]);
    // Im Detailvergleich dürfen auch auf abweichenden Umrissen keine Flächen durchscheinen.
    const end = map.containerPointToLayerPoint(map.getSize());
    map.getPane('overlayPane').style.clipPath =
      !$('divider').hidden && $('map').classList.contains('eube-pair')
        ? 'polygon(' +
          [
            [b.x, a.y],
            [end.x, a.y],
            [end.x, b.y],
            [b.x, b.y],
          ]
            .map((p) => p.join('px ') + 'px')
            .join(',') +
          ')'
        : '';
    pane.style.clipPath =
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
  new ResizeObserver(() => map.invalidateSize()).observe($('map'));
  function fit(bounds, maxZoom = 14) {
    if (bounds?.isValid())
      map.fitBounds(bounds, {
        animate: false,
        paddingTopLeft: [14, 72],
        paddingBottomRight: [20, $('timeline').hidden ? 55 : 120],
        maxZoom,
      });
    clip();
  }
  $('extent').onclick = () => {
    close();
    fit(layers.getBounds());
  };
  function fail(e) {
    console.error(e);
    $('note').classList.add('error');
    $('note').textContent =
      'Laden fehlgeschlagen. ' + e.message + ' Bitte die Dateien im Ordner data prüfen und neu laden.';
  }
  function options(s, arr, selected) {
    s.replaceChildren(...arr.map(([k, t]) => new Option(t, k)));
    if (selected != null) s.value = selected;
  }
  function select(id, label, arr, val, fn) {
    const host = el('label', label),
      s = el('select');
    s.id = id;
    options(s, arr, val);
    s.onchange = () => fn(s.value);
    host.append(s);
    fields.append(host);
    return s;
  }
  function buttons(host, arr, selected, fn) {
    host.replaceChildren(
      ...arr.map(([k, t]) => {
        const b = button(t, () => fn(k));
        b.dataset.val = k;
        b.setAttribute('aria-pressed', String(selected === k));
        return b;
      }),
    );
  }
  function press(host, key) {
    for (const b of host.children) b.setAttribute('aria-pressed', String(b.dataset.val === key));
  }
  function canonical(k) {
    if (isLeft(k)) return 'Die Linke';
    if (partyKey(k) === 'TIERSCHUTZPARTEI') return 'Tierschutzpartei';
    return displayParty(k);
  }
  // Originalzählungen bleiben erhalten. Landeswerte sind Summen, keine Mittelwerte der Prozente.
  // Berlin 1990 hatte zwei getrennte grüne Listen.
  mainColors.set('GRÜNE/AL', '#1AA037');
  mainColors.set('LL/PDS', main('Die Linke'));
  const cache = new WeakMap();
  function normalize(r, land) {
    if (!r) return null;
    if (r.winningShare != null) return r;
    if (cache.has(r)) return cache.get(r);
    const p = {};
    let historical = false;
    for (const [raw, n] of Object.entries(r.p)) {
      if (!Number.isFinite(n)) continue;
      const k = canonical(raw);
      if (((land === '09' && k === 'CDU') || (land && land !== '09' && k === 'CSU')) && n === 0) continue;
      if (raw === 'PDS') historical = true;
      p[k] = (p[k] || 0) + n;
    }
    const list = Object.keys(p).sort((a, b) => p[b] - p[a] || sortName(a, b));
    const winner = p[list[0]] === p[list[1]] ? 'Gleichstand' : list[0];
    const row = { ...r, p, list, winner, historical };
    if (r.seats) {
      row.seats = {};
      for (const [party, seats] of Object.entries(r.seats)) {
        const name = canonical(party);
        row.seats[name] = (row.seats[name] || 0) + seats;
      }
    }
    cache.set(r, row);
    return row;
  }
  const partyLabel = (p, row) => (p === 'Die Linke' && row?.historical ? 'PDS' : p);
  const value = (row, k) =>
    row?.winningShare != null && k === row.winner ? row.winningShare :
    row?.valid > 0 && Number.isFinite(row.p[k]) ? (100 * row.p[k]) / row.valid : null;
  const delta = (a, b, k) => {
    const l = value(a, k),
      r = value(b, k);
    return l == null || r == null ? null : r - l;
  };
  const rows = (d, getLand) =>
    Object.fromEntries(
      Object.entries(d)
        .filter(([id]) => id !== 'D')
        .map(([id, r]) => [id, normalize(r, getLand?.(id))]),
    );
  const btStates = {};
  function bundes(y) {
    if (btStates[y]) return btStates[y];
    const sums = {};
    for (const r of Object.values(Atlas.results[y])) {
      const t = (sums[r.land] ??= {
        name: Atlas.states[r.land].name,
        p: {},
        valid: 0,
        eligible: 0,
        voters: 0,
        invalid: 0,
      });
      const ballot = r[Atlas.stimme(y)];
      t.valid += ballot.valid;
      t.invalid += ballot.invalid;
      t.eligible += r.eligible;
      t.voters += r.voters;
      for (const [raw, v] of Object.entries({ ...ballot.p, ...(y === '1949' ? ballot.other : {}) }))
        t.p[raw] = (t.p[raw] || 0) + v;
    }
    // Einige historische Tabellen enthalten Nullspalten für alle Länder.
    for (const t of Object.values(sums)) for (const p in t.p) if (!t.p[p]) delete t.p[p];
    return (btStates[y] = rows(sums, (k) => k));
  }
  async function series(k) {
    const y = k.slice(2);
    if (['be14', 'be19', 'be24'].includes(k))
      return rows((await be.layer(beYear(k), 'bezirk', load, extra)).records);
    if (k.startsWith('eu')) {
      await extra('europa');
      return rows(data.europa[y], (id) => id);
    }
    if (k.startsWith('bt')) {
      await load('results/' + y);
      return bundes(y);
    }
    await Promise.all([extra('regional'), extra(local[k][2])]);
    return rows(data.regional[k]);
  }
  function card(name, caption, r, other = null, headings = []) {
    if (!r && !other) {
      close();
      return;
    }
    clearSelection();
    $('kicker').textContent = caption;
    $('districtName').textContent = name;
    const bins = $('bars');
    bins.replaceChildren();
    const stat = (t) =>
      t
        ? format(t.valid) +
          ' gültige Stimmen' +
          (t.eligible ? ' · ' + percent((t.voters / t.eligible) * 100) + ' Beteiligung' : '')
        : 'Keine Angabe';
    if (r?.winningShare != null) {
      $('stats').textContent = 'Direktmandat · Erststimmen';
      const box = el('section', null, 'wk-person');
      box.style.setProperty('--wk-party', main(r.winner));
      box.append(el('div', 'Direkt gewählt · 1990', 'wk-heading'),
        el('strong', r.firstPlace.name, 'wk-name'),
        el('div', r.winner + ' · ' + r.winningShare.toFixed(1).replace('.', ',') + ' %', 'wk-result'));
      bins.append(box, el('p', r.note, 'chartInfo'));
    } else if (headings.length) {
      $('stats').textContent = headings.map((label, i) => label + ' · ' + stat([r, other][i])).join(' / ');
      for (const note of new Set([r?.note, other?.note])) if (note) bins.append(el('p', note, 'chartInfo'));
      const head = el('div', null, 'comparisonRow');
      for (const t of ['Partei', ...headings]) head.append(el('b', t));
      bins.append(head);
      const parties = new Set([...(r?.list || []), ...(other?.list || [])]);
      const ordered = [...parties].sort(
        (a, b) => Math.max(value(r, b), value(other, b)) - Math.max(value(r, a), value(other, a)),
      );
      for (const k of ordered) {
        const item = el('div', null, 'comparisonRow');
        const n = el('span', aliasName(k, [r, other]));
        const dist = delta(r, other, k);
        if (headings[0] !== 'Direkt') n.append(el('small', difference(dist)));
        item.append(n);
        for (const t of [r, other]) {
          const count = el('span', percent(value(t, k)));
          count.append(el('small', t?.p[k] == null ? '' : format(t.p[k])));
          item.append(count);
        }
        bins.append(item);
      }
    } else {
      $('stats').textContent = stat(r) + (r.total ? ' · ' + r.total + ' Sitze' : '');
      if (r.firstPlace) {
        const box = Atlas.direct.card(r.firstPlace, r.year);
        if (r.parent) {
          box.querySelector('.wk-heading').textContent = 'Wahlkreis ' + r.parentName + ' · mit Briefwahl';
          box.append(button('Zum gesamten Wahlkreis', async () => {
            const ticket = version + 1;
            setRegionLevel('wk');
            await refresh();
            if (version === ticket && model?.geo[r.parent]) chooseDistrict(r.parent);
          }, 'agh-parent'));
        }
        bins.append(box);
      }
      if (r.note) bins.append(el('p', r.note, 'chartInfo'));
      for (const k of r.list) {
        const tr = el('div', null, 'bar');
        const width = value(r, k);
        tr.append(el('b', partyLabel(k, r)), el('span', percent(width) + ' · ' + format(r.p[k])));
        if (r.seats?.[k])
          tr.firstChild.append(el('small', ' · ' + r.seats[k] + (r.seats[k] === 1 ? ' Sitz' : ' Sitze')));
        const name = r.names?.[partyLabel(k, r)];
        if (name) {
          tr.dataset.party = partyLabel(k, r);
          tr.firstChild.append(el('small', name, 'agh-candidate'));
        }
        const track = el('span', null, 'track'),
          i = el('i');
        i.style.width = width + '%';
        i.style.backgroundColor = main(k);
        track.append(i);
        tr.append(track);
        bins.append(tr);
      }
    }
    $('chart').hidden = false;
    $('chart').scrollTop = 0;
    if (matchMedia('(max-width:760px)').matches) $('map').scrollIntoView({ block: 'center' });
  }
  function aliasName(p, rs) {
    if (p !== 'Die Linke') return p;
    const t = rs.filter((r) => r?.p[p] != null);
    return t.some((r) => r.historical)
      ? t.some((r) => !r.historical)
        ? 'PDS → Die Linke'
        : 'PDS'
      : 'Die Linke';
  }
  function partyOptions(rs, all = false) {
    const totals = {};
    for (const r of rs) for (const [k, v] of Object.entries(r.p)) totals[k] = (totals[k] || 0) + v;
    const labels = Object.keys(totals)
      .filter((k) => totals[k] > 0)
      .sort((a, b) => totals[b] - totals[a])
      .map((k) => [k, aliasName(k, rs)]);
    if (all) labels.unshift(['', 'Stärkste Partei']);
    if (!labels.length) { $('party').replaceChildren(); return; }
    const current = $('party').value;
    options(
      $('party'),
      labels,
      labels.some(([k]) => k === current) ? current : all ? '' : totals.SPD ? 'SPD' : labels[0][0],
    );
  }
  function chooseDistrict(id) {
    zoomId(id);
    showArea(id);
  }
  // Eingaben bleiben im Browser. Auf Smartphones ist auch die Trefferliste antippbar.
  function candidateSearch(areas) {
    const form = el('form');
    form.id = 'aghFind';
    form.setAttribute('role','search');
    const input = el('input');
    const hits = el('div');
    hits.setAttribute('aria-live','polite');
    input.type = 'search';
    input.autocomplete = 'off';
    input.placeholder = (['14','15'].includes(selectedLand) || (selectedLand === '16' && region < '16-2004')) ? 'Gewählte Person, Wahlkreis oder Nr.' : 'Name, Wahlkreis oder Nummer';
    input.setAttribute('aria-label', input.placeholder);
    const fold = s => s.toLowerCase().replaceAll('ß','ss').normalize('NFD')
      .replace(/[\u0300-\u036f]/g,'').replace(/ae/g,'a').replace(/oe/g,'o').replace(/ue/g,'u').trim();
    const items = Object.entries(areas).flatMap(([id, r]) => {
      const area = r.name + ' · ' + id;
      const people = Object.entries(r.names).sort((a,b) => Number(b[0]===r.firstPlace.party) - Number(a[0]===r.firstPlace.party));
      return people.map(([party,name],i) => ({
        id, party, winner: i === 0, text: name + ' · ' + party + ' · ' + area,
        key: fold(name + (i ? '' : ' ' + area + ' ' + Number(id))),
      }));
    });
    input.oninput = () => {
      hits.replaceChildren();
      const q = fold(input.value);
      if (!q) return;
      const matches = items.filter(t => q.split(/\s+/).every(word => t.key.includes(word)));
      if (!matches.length) hits.append(el('small','Keine Treffer in diesem Wahljahr.'));
      for (const t of matches.slice(0,6)) hits.append(button(t.text, () => {
        hits.replaceChildren();
        input.value = '';
        chooseDistrict(t.id);
        // Bei einer Suche nach einer anderen Person direkt zum passenden Balken springen.
        // Der feststehende Kopf soll auch auf schmalen Bildschirmen sichtbar bleiben.
        const match = [...$('bars').children].find(bar => bar.dataset.party === t.party);
        if (!match) return;
        match.classList.add('agh-selected');
        if (t.winner) return;
        match.tabIndex = -1;
        match.focus({ preventScroll: true });
        const top = $('chartHead').getBoundingClientRect().bottom;
        const bottom = $('chart').getBoundingClientRect().bottom;
        const rect = match.getBoundingClientRect();
        if (rect.bottom + 5 > bottom || rect.top < top)
          $('chart').scrollTop += (rect.top + rect.bottom - top - bottom) / 2;
      }));
    };
    form.onsubmit = e => { e.preventDefault(); hits.querySelector('button')?.click(); };
    input.onkeydown = e => { if (e.key === 'Escape') hits.replaceChildren(); };
    form.append(input, hits);
    $('pickRow').before(form);
  }
  function fillPick(areas, label, fn, additional = []) {
    $('pickRow').hidden = false;
    $('pickLabel').textContent = label;
    const list = Object.entries(areas)
      .map(([id, r]) => [id, (r.areaLabel || r.name + ' · ' + id) +
        (r.firstPlace && !r.parent ? ' · ' + r.firstPlace.name : '')])
      .sort((a, b) => sortName(a[1], b[1]));
    options($('pickArea'), [['', 'Gebiet auswählen …'], ...additional, ...list], '');
    $('pickArea').onchange = () => {
      const id = $('pickArea').value;
      if (id) fn(id);
      $('pickArea').value = '';
    };
  }
  let level = 'de',
    year = '2024',
    ewLevel = 'kreis',
    region,
    regionLevel,
    a = 'eu2024',
    b = 'bt2025',
    mode = 'winner',
    version = 0,
    model;
  const compare = view === 'compare';
  const scope = {
    de: [...euYears.map((y) => 'eu' + y).reverse(), ...Atlas.years.map((y) => 'bt' + y).reverse()],
    be: ['be24', 'be25', 'be23', 'be19', 'be14'],
    'be-urn': ['be19', 'be24', 'be14'],
    'be-brief': ['be19', 'be24', 'be14'],
    bb: ['bb24', 'bb25', 'bblt'],
    sn: ['sn24', 'sn25', 'snland'],
  };
  const controls = Atlas.classControls($('scaleRow'), () => paint());
  const preview = () => {
    if (model) paint();
  };
  function pairSelectors() {
    fields.replaceChildren();
    select(
      'space',
      'Gemeinsame Ebene',
      [
        ['de', 'Deutschland · Bundesländer'],
        ['be', 'Berlin · 12 Bezirke'],
        ['be-urn', 'Berlin · EU · Urnenwahl'],
        ['be-brief', 'Berlin · EU · mit Briefwahl'],
        ['bb', 'Brandenburg · 194 Gemeinden und Ämter'],
        ['sn', 'Sachsen · 365 Vergleichsgebiete'],
      ],
      level,
      (v) => {
        const keep =
          v.startsWith('be') && level.startsWith('be') && scope[v].includes(a) && scope[v].includes(b);
        level = v;
        if (!keep) [a, b] = scope[level];
        if (detailCompare() && mode === 'delta') {
          mode = 'share';
          press($('display'), mode);
        }
        pairSelectors();
        refresh(true);
      },
    );
    const opts = scope[level].map((k) => [k, labels[k]]);
    select('leftChoice', 'A · links', opts, a, (k) => {
      if (k === b) {
        b = a;
        $('rightChoice').value = b;
      }
      a = k;
      refresh();
    });
    select('rightChoice', 'B · rechts', opts, b, (k) => {
      if (k === a) {
        a = b;
        $('leftChoice').value = a;
      }
      b = k;
      refresh();
    });
    fields.append(
      button(
        '⇄  Seiten tauschen',
        () => {
          [a, b] = [b, a];
          $('leftChoice').value = a;
          $('rightChoice').value = b;
          refresh();
        },
        'plain',
      ),
    );
  }
  // Unterschiedliche Landeswahlen im selben Jahr bleiben einzeln anwählbar.
  // Nur die Wahltermine des aktuellen Landes stehen auf der Zeitleiste.
  const query = new URLSearchParams(location.search);
  const parliamentKeys = (code) =>
    Object.keys(parliamentChecks)
      .filter((k) => k.startsWith(code + '-'))
      .sort();
  let selectedLand = parliamentKeys(query.get('land')).length ? query.get('land') : '11';
  function house(key) {
    const code = key.slice(0, 2);
    return (
      { 11: 'Abgeordnetenhaus Berlin', '04': 'Bremische Bürgerschaft', '02': 'Hamburgische Bürgerschaft' }[
        code
      ] || 'Landtag ' + Atlas.states[code].name
    );
  }
  function ballot(key) {
    const code = key.slice(0, 2);
    if (key.startsWith('08-') && key <= '08-2021') return 'Eine Stimme pro Person';
    if (key === '11-2021') return 'Ungültig erklärt, 2023 vollständig wiederholt · Zweitstimmen';
    if (key === '11-2023') return 'Wiederholungswahl von 2021 · Zweitstimmen';
    return (
      {
        '02': 'Landesstimmen · bis zu fünf pro Person',
        '04': 'Stimmen · bis zu fünf pro Person',
        '09': 'Gesamtstimmen · Erst- und Zweitstimmen',
        '06': 'Landesstimmen',
        '07': 'Landesstimmen',
        10: 'Stimmen',
        14: 'Listenstimmen',
        16: 'Landesstimmen',
      }[code] || 'Zweitstimmen'
    );
  }
  const snArchive = () => selectedLand === '14' && region < '14-2004';
  // Vor dem ersten Aufbau der Zeitleiste ist region noch nicht gesetzt.
  const hasFirst = () => (selectedLand === '08' && (region ? region === '08-2026' : (query.get('jahr') || '2026') === '2026')) ||
    ['11', '12', '13', '15', '16'].includes(selectedLand) ||
    (selectedLand === '14' && region !== '14-1994');
  let first = query.get('stimme') === 'erste' && hasFirst();
  const regionalFirst = () => view === 'region' && hasFirst() && first;
  // Das Direktmandat hat immer den Wahlkreis als Bezug. In der Zweitstimmen-
  // ansicht bleibt die feinste vorhandene Ebene die Startansicht.
  const mandatesOnly = () => regionalFirst() && region === '13-1990';
  const defaultLevel = () => region === '13-1990' && !regionalFirst() ? 'land' : regionalFirst() ? 'wk' : Atlas.parliament.options(region)[0][0];
  function setRegionLevel(requested) {
    // Die 194 Gemeinde- und Amtswerte 2024 sind ein eigenes Zweitstimmenpaket.
    const choices = Atlas.parliament.options(region).filter(([level]) =>
      region === '13-1990' ? level === defaultLevel() :
      !(regionalFirst() && (['12', '13', '15'].includes(selectedLand) || region === '14-2024') && level === 'area'));
    regionLevel = choices.some(([key]) => key === requested) ? requested : defaultLevel();
    $('ballots').hidden = !hasFirst();
    press($('ballots'), regionalFirst() ? 'first' : 'second');
    const select = $('regionLevel');
    options(select, choices, regionLevel);
    select.parentElement.hidden = choices.length === 1;
    locationLink();
  }
  function locationLink() {
    if (location.protocol === 'file:') return;
    const url = new URL(location.href);
    url.searchParams.set('land', selectedLand);
    url.searchParams.set('jahr', region.slice(3));
    if (regionalFirst()) url.searchParams.set('stimme', 'erste');
    else if (region === '13-1990') url.searchParams.set('stimme','zweite');
    else url.searchParams.delete('stimme');
    if (regionLevel === defaultLevel()) url.searchParams.delete('ebene');
    else url.searchParams.set('ebene', regionLevel);
    history.replaceState(history.state, '', url);
  }
  function stateTimeline(code, requested, requestedLevel) {
    selectedLand = code;
    const keys = parliamentKeys(code);
    region = keys.find((k) => k.slice(3) === requested) || keys.at(-1);
    if (region === '13-1990') first = query.get('stimme') !== 'zweite' && requestedLevel !== 'land';
    timeline(
      keys.map((k) => [k, k.slice(3), Atlas.states[code].name]),
      region,
      (k) => {
        const wasDefault = regionLevel === defaultLevel();
        region = k;
        if (k === '13-1990') first = true;
        setRegionLevel(wasDefault ? undefined : regionLevel);
        refresh(true);
      },
    );
    setRegionLevel(requestedLevel);
  }
  function stateRow() {
    return normalize(regionalFirst() && !mandatesOnly() ? Atlas.agh.result(region).land : data.parlamente[region], selectedLand);
  }
  function stateLegend(row) {
    if (row.victories) {
      legend.append(el('h2','Erststimmen in ' + Atlas.states[selectedLand].name),
        el('p','Erststimmenanteil und gewonnene Wahlkreise' + (row.year === '2021' && selectedLand === '11' ? ' · Wahl ungültig' : '')));
      for (const party of row.list) {
        const n = row.victories[partyLabel(party,row)] || 0;
        if (!n) continue;
        const line = el('div', null, 'partyKey state-party');
        const chip = el('i');
        chip.style.backgroundColor = main(party);
        line.append(chip, el('span',partyLabel(party,row)), el('span',percent(value(row,party))), el('b',format(n)));
        legend.append(line);
      }
      legend.append(button('Alle Erststimmen', () => $('details').click(), 'state-all'));
      return;
    }
    legend.append(
      el('h2', 'Landesergebnis · ' + row.total + ' Sitze'),
      el('p', percent((100 * row.voters) / row.eligible) + ' Wahlbeteiligung'),
    );
    const strip = el('div', null, 'seat-strip');
    strip.setAttribute('aria-hidden', 'true');
    legend.append(strip);
    for (const party of row.list) {
      const n = row.seats[party] || 0;
      if (!n) continue;
      const section = el('i');
      section.style.flexGrow = n;
      section.style.backgroundColor = main(party);
      strip.append(section);
      const item = button(
        '',
        () => {
          if (mandatesOnly()) {
            first = false;
            setRegionLevel('land');
            refresh(true).then(() => {
              if (region !== '13-1990' || regionalFirst() || !model) return;
              $('party').value = party;
              mode = 'share';
              press($('display'), mode);
              paint();
            });
            return;
          }
          $('party').value = party;
          mode = 'share';
          press($('display'), mode);
          paint();
        },
        'partyKey state-party',
      );
      const chip = el('i');
      chip.style.backgroundColor = main(party);
      item.append(
        chip,
        el('span', partyLabel(party, row)),
        el('span', percent(value(row, party))),
        el('b', n + (n === 1 ? ' Sitz' : ' Sitze')),
      );
      legend.append(item);
    }
    legend.append(button('Alle Parteien und Stimmen', () => $('details').click(), 'state-all'));
  }
  function timeline(items, active, change) {
    const host = $('ticks'),
      earlier = $('earlier'),
      later = $('later');
    $('timeline').hidden = false;
    $('timeline').classList.toggle('wal-short', items.length <= 2);
    $('caption').textContent = view === 'region' ? Atlas.states[selectedLand].name : 'Europawahl';
    host.replaceChildren();
    let index = items.findIndex((row) => row[0] === active);
    const pick = (i) => {
      if (i < 0 || i >= items.length || i === index) return;
      index = i;
      update();
      change(items[i][0]);
    };
    const update = () => {
      press(host, items[index][0]);
      const activeTick = host.children[index];
      if (activeTick && host.scrollWidth > host.clientWidth) {
        const shift = activeTick.getBoundingClientRect().left - host.getBoundingClientRect().left;
        host.scrollLeft += shift - (host.clientWidth - activeTick.offsetWidth) / 2;
      }
      earlier.disabled = index === 0;
      later.disabled = index === items.length - 1;
    };
    items.forEach(([key, y, land], i) => {
      const b = button(y, () => pick(i));
      b.dataset.val = key;
      b.dataset.year = y;
      b.setAttribute('aria-label', land ? short(key) : 'Europawahl ' + y);
      host.append(b);
    });
    earlier.onclick = () => pick(index - 1);
    later.onclick = () => pick(index + 1);
    update();
  }
  const be = Atlas.euBerlin;
  let automatic = false;
  const euDetail = () => (automatic ? 'urn' : be.isBerlin(ewLevel) ? ewLevel : null);
  const detailCompare = () => level === 'be-urn' || level === 'be-brief';
  const beYear = (key) => '20' + key.slice(-2);
  function saveLink() {
    if (location.protocol === 'file:') return;
    const url = new URL(location.href);
    const p = url.searchParams;
    if (view === 'eu') {
      p.set('jahr', year);
      p.set('ebene', euDetail() || (+year < 1999 ? 'land' : ewLevel));
    } else if (compare) {
      p.set('raum', level);
      p.set('von', a);
      p.set('bis', b);
      if (mode === 'delta') p.set('modus', 'differenz');
      else p.delete('modus');
    } else return;
    history.replaceState(null, '', url);
  }
  function euOptions() {
    const active = be.supported(year);
    const items = [];
    if (+year >= 1999)
      items.push(['kreis', active ? 'Kreise · Berlin automatisch' : 'Kreise und kreisfreie Städte']);
    items.push(['land', 'Bundesländer']);
    if (active)
      items.push(
        ['urn', 'Berlin · Urnen ohne Briefwahl'],
        ['brief', 'Berlin · mit Briefwahl'],
        ['bezirk', 'Berlin · 12 Bezirke'],
      );
    options($('ewLevel'), items, +year < 1999 ? 'land' : ewLevel);
    $('caption').textContent = euDetail() ? 'Europawahl · Berlin' : 'Europawahl';
  }
  function setupEurope() {
    const first = query.get('jahr'),
      type = query.get('ebene');
    if (euYears.includes(first)) year = first;
    if (type === 'land' || (be.supported(year) && be.isBerlin(type))) ewLevel = type;
    timeline(
      euYears.map((y) => [y, y]),
      year,
      (y) => {
        const before = !!euDetail();
        year = y;
        if (!be.supported(y)) {
          automatic = false;
          if (be.isBerlin(ewLevel)) ewLevel = 'kreis';
        }
        euOptions();
        refresh(!before || !euDetail());
      },
    );
    select('ewLevel', 'Kartenebene', [], null, (v) => {
      const before = !!euDetail();
      automatic = false;
      ewLevel = v;
      euOptions();
      refresh(!before || !euDetail());
    });
    euOptions();
    map.on('moveend', () => {
      if (ewLevel !== 'kreis' || !be.supported(year)) return;
      const center = map.getCenter();
      const near = map.getZoom() >= 10 && contains(states['11'], center.lng, center.lat);
      if (near === automatic) return;
      automatic = near;
      euOptions();
      refresh(false);
    });
    $('extent').onclick = () => {
      if (euDetail()) {
        automatic = false;
        ewLevel = 'kreis';
        euOptions();
        refresh(true);
      } else {
        close();
        fit(layers.getBounds());
      }
    };
  }
  function districtMode() {
    const btn = $('display').querySelector('[data-val="delta"]');
    if (btn) btn.textContent = detailCompare() ? 'Differenz · Bezirke' : 'Differenz';
  }

  function setup() {
    const modes = [
      ['winner', 'Stärkste Partei'],
      ['share', 'Anteil'],
    ];
    if (compare) {
      const room = query.get('raum');
      if (Object.hasOwn(scope, room)) {
        level = room;
        const x = query.get('von'),
          y = query.get('bis');
        [a, b] = scope[level].includes(x) && scope[level].includes(y) && x !== y ? [x, y] : scope[level];
        if (!detailCompare() && query.get('modus') === 'differenz') mode = 'delta';
      }
      pairSelectors();
      modes.push(['delta', 'Differenz']);
    }
    if (view === 'eu') setupEurope();
    if (view === 'region') {
      const lands = Object.entries(Atlas.states)
        .filter(([id]) => parliamentKeys(id).length)
        .map(([id, r]) => [id, r.name])
        .sort((a, b) => sortName(a[1], b[1]));
      select('land', 'Bundesland', lands, selectedLand, (code) => {
        stateTimeline(code);
        refresh(true);
      });
      const ballots = el('div', null, 'switch');
      ballots.id = 'ballots';
      ballots.setAttribute('role','group');
      ballots.setAttribute('aria-label','Stimmenart');
      fields.append(ballots);
      buttons(ballots, [['first','Erststimmen'],['second','Zweitstimmen']], first ? 'first' : 'second', (value) => {
        if ((value === 'first') === regionalFirst()) return;
        first = value === 'first';
        setRegionLevel(first && regionLevel === 'urn' ? 'wk' : regionLevel);
        refresh();
      });
      select('regionLevel', 'Kartenebene', [], null, (v) => {
        setRegionLevel(v);
        refresh(true);
      });
      stateTimeline(selectedLand, query.get('jahr'), query.get('ebene'));
    }
    $('display').hidden = false;
    buttons($('display'), modes, mode, (k) => {
      mode = k;
      press($('display'), mode);
      if (detailCompare() && k === 'delta') {
        level = 'be';
        pairSelectors();
        refresh(true);
        return;
      }
      preview();
    });
    $('party').onchange = preview;
    refresh(true);
  }
  async function refresh(recenter = false) {
    if (view === 'region') {
      if (mandatesOnly()) { mode = 'winner'; press($('display'), mode); }
      $('display').hidden = mandatesOnly();
    }
    saveLink();
    districtMode();
    $('map').classList.remove('eube-pair');
    map.getPane('overlayPane').style.clipPath = '';
    if (view === 'eu') $('extent').textContent = euDetail() ? 'Deutschland' : 'Gesamtansicht';
    const request = ++version;
    model = null;
    close();
    layers.clearLayers();
    $('divider').hidden = true;
    legend.replaceChildren();
    $('snMapSource').hidden = !(view === 'region' && snArchive() && regionLevel === 'wk');
    $('note').textContent = 'Daten werden geladen …';
    $('note').className = '';
    $('pickRow').hidden = true;
    $('aghFind')?.remove();
    $('details').hidden = true;
    let geo,
      beforeGeo,
      sets,
      keys,
      title,
      note,
      unit,
      picker,
      levelHint = '';
    try {
      if (view === 'eu' && euDetail()) {
        const y = year,
          type = euDetail();
        const [detail] = await Promise.all([be.layer(y, type, load, extra), extra('europa')]);
        if (request !== version) return;
        geo = detail.geo;
        const areas = rows(detail.records);
        sets = [areas];
        keys = ['eu' + y];
        title = 'Berlin · Europawahl ' + y;
        unit = detail.unit;
        note =
          (automatic ? 'Automatisch · ' : '') +
          format(Object.keys(areas).length) +
          ' ' +
          unit +
          (type === 'urn'
            ? ' ohne Briefwahl.'
            : type === 'brief'
              ? '. Jede Briefwahl zählt einmal.'
              : ' mit Briefwahl.');
        if (type === 'urn') note += ' Für alle Stimmen „Berlin · mit Briefwahl“ wählen.';
        picker = () => {
          fillPick(
            areas,
            { urn: 'Urnenwahlbezirk', brief: 'Gemeinsames Gebiet', bezirk: 'Bezirk' }[type],
            (id) => {
              zoomId(id);
              showArea(id);
            },
          );
          $('details').textContent = 'Ergebnis Berlin';
          $('details').hidden = false;
          $('details').onclick = () =>
            card('Berlin', title + ' · mit Briefwahl', normalize(data.europa[y]['11'], '11'));
        };
      } else if (compare && detailCompare()) {
        keys = [a, b];
        const type = level.slice(3);
        const pair = await Promise.all(keys.map((k) => be.layer(beYear(k), type, load, extra)));
        if (request !== version) return;
        geo = pair[1].geo;
        beforeGeo = pair[0].geo;
        sets = pair.map((x) => rows(x.records));
        unit = pair[0].unit;
        title = short(a) + ' / ' + short(b);
        note =
          keys.map((key, i) => beYear(key) + ' · ' + format(Object.keys(sets[i]).length)).join('  /  ') +
          (type === 'urn' ? ' Urnenwahlbezirke ohne Briefwahl.' : ' Gebiete mit Briefwahl.') +
          ' Die Grenzen wechseln. Differenzen sind auf Bezirksebene verfügbar.';
        picker = () => {
          const both = {};
          sets.forEach((areas, i) => {
            for (const [id, r] of Object.entries(areas)) {
              both[i + '-' + id] = { areaLabel: beYear(keys[i]) + ' · ' + r.areaLabel };
            }
          });
          fillPick(both, 'Wahljahr und Gebiet', (choice) => {
            const i = +choice[0],
              id = choice.slice(2);
            $('swipe').value = i === 0 ? '100' : '0';
            clip();
            zoomId(id, i);
            showBerlinSide(i, id);
          });
        };
      } else if (view === 'eu') {
        const y = year,
          circles = +y >= 1999 && ewLevel === 'kreis';
        await Promise.all([extra('europa'), extra('ew' + y), ...(circles ? [extra('kreise' + y)] : [])]);
        if (request !== version) return;
        const counties = rows(data['ew' + y], (id) => id.slice(0, 2)),
          lands = rows(data.europa[y], (k) => k);
        geo = circles ? data['kreise' + y] : states;
        sets = [circles ? counties : lands];
        keys = ['eu' + y];
        title = 'Europawahl ' + y;
        unit = circles ? 'Kreise und Städte' : 'Länder';
        note =
          format(Object.keys(counties).length) +
          ' Kreisgebiete · ' +
          format(Object.keys(lands).length) +
          ' Länder. ' +
          (+y < 1999
            ? 'Historische Kreiswerte unter „Kreisergebnis“ auswählen. Die Karte zeigt Länder. '
            : '') +
          (+y < 1990 ? 'Damals zehn westdeutsche Länder ohne Berlin.' : '');
        if (circles && be.supported(y))
          note += ' Ab Zoomstufe 10 zeigt die Karte in Berlin die Urnenwahlbezirke.';
        picker = () => {
          fillPick(counties, 'Kreisergebnis · ' + y, (id) => {
            if (circles && id === '11000' && be.supported(y)) {
              ewLevel = 'urn';
              automatic = false;
              euOptions();
              refresh(true);
              return;
            }
            if (circles) zoomId(id);
            card(counties[id].name, title + ' · Kreisgebiet ' + id, counties[id]);
          });
          $('details').textContent = 'Bundesergebnis';
          $('details').hidden = false;
          $('details').onclick = () => card('Deutschland', title, normalize(data.europa[y].D));
        };
      } else if (view === 'region') {
        const k = region,
          code = selectedLand,
          choice = regionLevel;
        const existing = { '11-2023': 'be23', '12-2024': 'bblt', '14-2024': 'snlt' }[k];
        const areaKey = code === '11' ? 'bezirke' : 'kreise2024';
        const firstVote = regionalFirst();
        const [, detail] = await Promise.all([
          extra('parlamente'),
          choice === 'area'
            ? k === '14-2019' ? Atlas.parliament.saxony2019(load) : Atlas.parliament.oldBerlin(k)
              ? Atlas.parliament.oldDistricts(load)
              : existing && !firstVote ? series(existing) : extra(areaKey)
            : Atlas.parliament.layer(k, choice, load, extra),
          firstVote && !mandatesOnly() && !snArchive() && extra(code === '16' ? 'therst' : code === '08' ? 'bwerst' : code === '15' ? 'sterst' : code === '14' ? 'snerst' : code === '13' ? 'mverst' : code === '12' ? 'bberst' : 'beerst'),
          firstVote && !mandatesOnly() && !snArchive() && extra('landdetails'),
        ]);
        if (request !== version) return;
        const result = firstVote && !mandatesOnly() ? Atlas.agh.result(k) : null;
        const row = normalize(result ? result.land : data.parlamente[k], code);
        const ballotName = firstVote ? ballot(k).replace('Zweitstimmen','Erststimmen').replace('Listenstimmen','Direktstimmen').replace('Landesstimmen','Erststimmen') : ballot(k);
        keys = [k];
        title = short(k) + (firstVote ? ' · Erststimmen' : '');
        if (choice === 'urn' || choice === 'wk') {
          geo = detail.geo;
          sets = [rows(result ? (choice === 'wk' ? result.records : result.pollingPlaces(detail)) : detail.records)];
          unit = detail.unit;
          note = data.parlamente[k].date + ' · ' + ballotName + ' · ' + format(detail.count) + ' ' + unit;
          note += choice === 'urn' ? ' ohne Briefwahl. Mit Briefwahl siehe „Wahlkreise“.' : ' mit Briefwahl.' + Atlas.parliament.accuracy(k);
        } else if (choice === 'area') {
          if (existing && !firstVote) {
            sets = [detail];
            geo = data[local[existing][2]];
            unit = { be23: 'Bezirke', bblt: 'Gemeinden und Ämter', snlt: 'Gemeinden' }[existing];
          } else {
            sets = [rows(firstVote ? result.areas : row.areas)];
            const districtMap = k === '14-2019' || Atlas.parliament.oldBerlin(k) ? detail : data[areaKey];
            geo = Object.fromEntries(Object.keys(sets[0]).map((id) => [id, districtMap[id]]));
            unit = code === '14' ? 'Gemeinden' : code === '11' ? 'Bezirke' : 'Kreise und kreisfreie Städte';
          }
          note = data.parlamente[k].date + ' · ' + ballotName + ' · ' + format(Object.keys(geo).length) + ' ' + unit;
          if (code === '11') note += ' mit Briefwahl.';
          if (Atlas.parliament.oldBerlin(k)) note += ' Bezirke vor der Reform, Kartenstand 1999.';
          if (existing === 'bblt') note += '. Briefwahl gemeinsam je Amt.';
          if (k === '14-2019') note += '. Gemeinsame Briefwahl wird bei der auszählenden Gemeinde erfasst. Hinweise im Ergebnis beachten.';
          if (existing === 'snlt') note += '. Bei gemeinsamer Briefwahl die Hinweise im Ergebnis beachten.';
        } else {
          sets = [{ [code]: row }];
          geo = { [code]: states[code] };
          unit = 'Bundesland';
          note =
            data.parlamente[k].date +
            ' · ' +
            ballotName +
            ' · ' +
            (Atlas.parliament.options(k).length === 1 ? 'Nur Landesergebnis' : 'Landesergebnis');
        }
        if (k === '13-1990') note = '14.10.1990 · ' + (firstVote
          ? '33 Direktmandate mit gerundeten Siegeranteilen. Zweitstimmen nur für das Land.' + Atlas.parliament.accuracy(k)
          : 'Zweitstimmen nur für das gesamte Land. Unter Erststimmen siehst du die 33 Direktmandate. Landesumriss von heute.');
        if (snArchive()) {
          if (choice === 'wk') note = data.parlamente[k].date + ' · ' + ballotName +
            ' · ' + detail.count + ' Wahlkreise.' + Atlas.parliament.accuracy(k);
          if (k === '14-1994') note += ' Direktstimmen liegen für 49 von 60 Wahlkreisen im Detailfenster vor.';
        }
        if (k.startsWith('14-') && k <= '14-2004') note += k === '14-1990' ? ' LL-PDS als Die Linke geführt.' : ' PDS als Die Linke geführt.';
        if (code === '16') {
          if (firstVote && k < '16-2004') note += ' Namen nur für die Direktgewählten.';
          if (k === '16-1990') note += ' LL-PDS als Die Linke, NFGRDJ als GRÜNE geführt.';
          else if (k <= '16-2004') note += ' PDS als Die Linke geführt.';
        }
        if (k.startsWith('15-') && k <= '15-2006') note += k < '15-2006' ? ' PDS als Die Linke geführt.' : ' Linkspartei.PDS als Die Linke geführt.';
        if (k === '13-2011') note += ' Einschließlich Nachwahl in Rügen I am 18.09.2011.';
        picker = () => {
          if (unit !== 'Bundesland')
            fillPick(
              sets[0],
              choice === 'urn' ? 'Urnenwahlbezirk' : choice === 'wk' ? 'Wahlkreis' : code === '11' ? 'Bezirk' : 'Ergebnis im Gebiet',
              (id) => {
                zoomId(id);
                showArea(id);
              },
            );
          if (snArchive() && choice === 'land') {
            const list = Object.fromEntries(Object.entries(data.parlamente[k].archive).map(([id,t]) =>
              [id, { areaLabel: id + ' · ' + t.name + (t.first ? '' : ' · nur Liste') }]));
            fillPick(list, 'Wahlkreis', id => archiveCard(k, id));
          }
          if (firstVote && choice === 'wk' && !snArchive()) candidateSearch(sets[0]);
          $('details').textContent = 'Landesergebnis';
          $('details').hidden = false;
          $('details').textContent = mandatesOnly() ? 'Landesergebnis · Zweitstimmen' : 'Landesergebnis';
          $('details').onclick = () => card(row.name, k === '13-1990' ? 'Landtag 1990 · Zweitstimmen' : title, row);
        };
      } else {
        keys = [a, b];
        sets = await Promise.all(keys.map(series));
        if (request !== version) return;
        geo = level === 'de' ? states : data[local[a][2]];
        title = short(a) + ' / ' + short(b);
        unit = { de: 'Länder', be: 'Bezirke', bb: 'Gemeinden und Ämter', sn: 'Vergleichsgebiete' }[level];
        note =
          'EU-Stimmen und Zweitstimmen in Prozent der gültigen Stimmen. B − A in Prozentpunkten. Unterschiedliche Wahlberechtigung und Beteiligung beachten.';
        if (keys.every((k) => k.startsWith('bt')))
          note = 'Zweitstimmen auf Landesebene. Für Wahlkreise oben „Bundestagswahlen“ auswählen.';
        if (keys.every((k) => k.startsWith('eu')))
          note = 'Stimmenanteile je Land. Die Differenz zeigt B − A in Prozentpunkten.';
        if (level !== 'de' && !keys.some((k) => k.endsWith('24')))
          note = 'Zweit- bzw. Listenstimmen. B − A in Prozentpunkten.';
        if (level === 'sn' && keys.includes('snland') && keys.includes('sn24'))
          note = 'EU-Stimmen und Listenstimmen. B − A in Prozentpunkten.';
        if (level === 'sn') note += ' Für die Briefwahl sind 86 Gemeinden zu 33 Gruppen zusammengefasst.';
        if (level === 'bb') note += ' Briefwahl nach Gemeinden und Ämtern.';
        if (level === 'be')
          note = keys.every((k) => ['be14', 'be19', 'be24'].includes(k))
            ? 'Mit Briefwahl. Differenz B − A in Prozentpunkten für die zwölf Bezirke. Kleinere Wahlgebiete ändern sich je Jahr.'
            : 'Zwölf Bezirke mit Briefwahl. Europastimmen bzw. Zweitstimmen. Unterschiedliche Wahlberechtigung beachten.';
        if (keys.some((k) => k.startsWith('eu') && +k.slice(2) < 1990))
          note += ' Vor 1990 zehn westdeutsche Länder ohne Berlin.';
        if (keys.some((k) => k.startsWith('bt') && +k.slice(2) < 1990)) {
          if (keys.includes('bt1949'))
            note =
              '1949 eine Stimme je Person. Spätere Bundestagswahlen mit Zweitstimmen. B − A in Prozentpunkten.';
          note += ' Vor 1990 ohne Berlin und ostdeutsche Länder. Das Saarland wählte erstmals 1957.';
        }
        if (keys.includes('bt1990')) note += ' GRÜNE und B90/Gr sind 1990 getrennte Listen.';
      }
      model = { geo, beforeGeo, sets, keys, title, unit };
      $('note').textContent = note;
      partyOptions(sets.flatMap((s) => Object.values(s)));
      if (picker) picker();
      else
        fillPick(Object.assign({}, ...sets), 'Ergebnis im Gebiet', (id) => {
          zoomId(id);
          showArea(id);
        });
      paint();
      if (recenter) fit(layers.getBounds());
    } catch (e) {
      if (request === version) fail(e);
    }
  }
  const fine = () =>
    (view === 'region' && ['urn', 'wk'].includes(regionLevel)) ||
    (view === 'eu' && ['urn', 'brief'].includes(euDetail())) ||
    detailCompare();
  function showBerlinSide(i, id) {
    const row = model.sets[i][id];
    card(row.name, labels[model.keys[i]] + ' · ' + (i === 0 ? 'A · links' : 'B · rechts'), row);
    markArea((i === 0 ? model.beforeGeo : model.geo)[id], i);
  }
  const wkView = () => view === 'region' && regionLevel === 'wk';
  const shapeId = id => wkView() ? Atlas.parliament.footprint(region, id) : id;
  const members = id => wkView() ? Atlas.parliament.members(region, id) : [id];
  function zoomId(id, i = 1) {
    id = shapeId(id);
    const bounds = L.geoJSON((i === 0 ? model.beforeGeo : model.geo)[id]).getBounds();
    if (fine() && map.getSize().x > 760) {
      map.fitBounds(bounds, {
        animate: false,
        paddingTopLeft: [32, 85],
        paddingBottomRight: [400, 145],
        maxZoom: 16,
      });
    } else fit(bounds, fine() ? 16 : 12);
  }
  function archiveCard(k, id) {
    const t = data.parlamente[k].archive[id];
    const caption = 'Sachsen ' + k.slice(3) + ' · Wahlkreis ' + id;
    const info = (k === '14-1990' ? 'Die Linke steht für die damalige LL-PDS.' :
      'Die Linke steht für die damalige PDS.') + Atlas.parliament.accuracy(k);
    if (t.first) card(t.name, caption, normalize(t.first), normalize({ ...t.second, note: info }), ['Direkt', 'Liste']);
    else card(t.name, caption + ' · Liste', normalize({ ...t.second,
      note: 'Direktstimmen für diesen Wahlkreis fehlen in der Quelle. ' + info }));
  }
  function showArea(id) {
    // Bei einer Sammelfläche erst die Auswahl zeigen, keinen Wahlkreis unterstellen.
    const options = members(shapeId(id));
    if (options.length > 1 && !options.includes(id)) {
      clearSelection();
      $('kicker').textContent = model.title;
      $('districtName').textContent = 'Wahlkreise ' + id.replace('-', '–');
      $('stats').textContent = 'Gemeinsamer Umriss. Bitte einen Wahlkreis auswählen.';
      $('bars').replaceChildren(...options.map(n => {
        const r = model.sets[0][n];
        return button(n + ' · ' + r.name + ' · ' + (r.firstPlace?.name || r.winner),
          () => showArea(n), 'berlin-link');
      }));
      $('chart').hidden = false;
      $('chart').scrollTop = 0;
      markArea(model.geo[id]);
      return;
    }
    if (view === 'region' && snArchive() && regionLevel === 'wk') {
      archiveCard(region, id);
      markArea(model.geo[id]);
      return;
    }
    const { sets, keys, title } = model,
      rs = sets.map((s) => s[id]);
    const name = rs.find(Boolean)?.areaLabel || rs.find(Boolean)?.name || Atlas.states[id]?.name;
    if (!rs.some(Boolean)) {
      close();
      return;
    }
    card(name, title, rs[0], rs[1], compare ? keys.map(short) : []);
    if (fine()) markArea(model.geo[shapeId(id)]);
    if (options.length > 1) $('bars').prepend(button('Alle Wahlkreise der Sammelfläche', () => showArea(shapeId(id)), 'berlin-link'));
    if (view === 'eu' && be.supported(year)) {
      if (!euDetail() && (id === '11000' || id === '11')) {
        berlinLink('Urnenwahlbezirke anzeigen', 'urn');
      } else if (euDetail() === 'urn') {
        berlinLink('Gemeinsames Ergebnis mit Briefwahl', 'brief', rs[0].group);
      }
    }
  }
  function berlinLink(label, type, id) {
    const button = el('button', label, 'berlin-link');
    button.onclick = async () => {
      automatic = false;
      ewLevel = type;
      euOptions();
      const ticket = version + 1;
      await refresh(!id);
      if (id && ticket === version && model?.geo[id]) {
        $('pickArea').value = id;
        zoomId(id);
        showArea(id);
      }
    };
    $('bars').prepend(button);
  }
  // Kontur im selben Kartenbereich wie das gewählte Gebiet zeichnen.
  function markArea(geom, i = 1) {
    selection = L.layerGroup().addTo(map);
    for (const [weight, color] of [
      [5, '#13253e'],
      [2.5, '#ffec75'],
    ])
      L.geoJSON(geom, {
        pane: i === 0 ? 'beforePane' : 'overlayPane',
        renderer: i === 0 ? left : right,
        interactive: false,
        smoothFactor: 0.25,
        style: { fill: false, weight, color, opacity: 1 },
      }).addTo(selection);
  }
  // Beide Kartenhälften sind deckend und erhalten genau dieselbe Klassengrenze pro Farbe.
  function paint() {
    if (!model) return;
    close();
    layers.clearLayers();
    legend.replaceChildren();
    const { sets, geo, keys, title, unit } = model,
      p = $('party').value,
      ids = Object.keys(geo),
      idsFor = (i) => (i === 0 && model.beforeGeo ? Object.keys(model.beforeGeo) : ids),
      paired = compare && mode !== 'delta';
    const win = mode === 'winner';
    const urnMap =
      (view === 'region' && regionLevel === 'urn') ||
      (view === 'eu' && euDetail() === 'urn') ||
      level === 'be-urn';
    $('map').classList.toggle('eube-pair', !!model.beforeGeo);
    saveLink();
    $('partyRow').hidden = $('scaleRow').hidden = win;
    $('divider').hidden = !paired;
    $('maplabel').textContent = paired
      ? ''
      : mode === 'delta'
        ? short(keys[1]) + ' − ' + short(keys[0])
        : title;
    if (paired) document.querySelectorAll('.tags b').forEach((tag, i) => (tag.textContent = short(keys[i])));
    const calc = (i, id) => (mode === 'delta' ? delta(sets[0][id], sets[1][id], p) : value(sets[i][id], p));
    const series = (paired ? [0, 1] : [0]).map((i) => ({
      name: short(keys[i]),
      values: (wkView() ? Object.keys(sets[i]) : idsFor(i)).map((id) => calc(i, id)),
    }));
    const single = view === 'region' && unit === 'Bundesland';
    // Bei nur einem Landeswert wäre eine statistische Klasseneinteilung irreführend.
    if (single) $('scaleRow').hidden = true;
    const scale =
      win || single
        ? null
        : Atlas.stats.calculate(
            mode,
            p,
            series.flatMap((s) => s.values),
          );
    if (scale) controls(mode, scale);
    const shade = (i, id) => {
      if (members(id).length > 1) return missing;
      if (single && !win) return ramp(main(p), 51)[Math.min(50, Math.round(calc(i, id)))];
      if (!win) return scale.paint(calc(i, id));
      const row = sets[i][id];
      return row ? (row.winner === 'Gleichstand' ? zero : main(row.winner)) : missing;
    };
    const tip = (id) => {
      const wrap = el('div'),
        rs = sets.map((s) => s[id]);
      if (members(id).length > 1) {
        wrap.append(el('b', 'Sammelfläche · anklicken zur Auswahl'));
        for (const n of members(id)) {
          const r = sets[0][n];
          wrap.append(el('div', n + ' · ' + r.name + ' · ' + (win ? r.winner : percent(value(r, p)))));
        }
        return wrap;
      }
      wrap.append(el('b', rs.find(Boolean)?.areaLabel || rs.find(Boolean)?.name || Atlas.states[id]?.name));
      if (urnMap) wrap.append(el('div', 'Urnenwahl · ohne Briefwahl'));
      const r0 = rs[0];
      if (r0?.firstPlace) {
        if (r0.winningShare != null) {
          wrap.append(el('div', Atlas.direct.label(r0.firstPlace)), el('div', r0.winningShare.toFixed(1).replace('.', ',') + ' % der Erststimmen'));
          return wrap;
        }
        if (r0.parent) wrap.append(el('div', 'Im Wahlkreis ' + r0.parentName + ' mit Briefwahl'));
        wrap.append(el('strong', Atlas.direct.label(r0.firstPlace)), el('div', Atlas.direct.status(r0.firstPlace)));
      }
      rs.forEach((r, i) => {
        const who = win ? r?.winner : p;
        wrap.append(
          el(
            'div',
            short(keys[i]) +
              ' · ' +
              (!r || value(r, who) == null
                ? who === 'Gleichstand'
                  ? 'Gleichstand'
                  : 'Keine Angabe'
                : partyLabel(who, r) + ' ' + percent(value(r, who))),
          ),
        );
      });
      if (compare && !win) wrap.append(el('b', 'B − A  ' + difference(calcDelta(id))));
      return wrap;
    };
    const calcDelta = (id) => delta(sets[0][id], sets[1][id], p);
    // Im Detailvergleich trägt jede Seite die Grenzen ihres eigenen Jahres.
    // Eine übereinstimmende Gebietsnummer ist keine Zusicherung gleicher Flächen.
    if (model.beforeGeo) {
      [model.beforeGeo, geo].forEach((shapes, i) => {
        const renderer = i === 0 ? left : right;
        for (const [id, geometry] of Object.entries(shapes)) {
          const r = sets[i][id];
          const shape = L.geoJSON(geometry, {
            pane: i === 0 ? 'beforePane' : 'overlayPane',
            renderer,
            smoothFactor: 0.25,
            style: { fillColor: shade(i, id), fillOpacity: 1, weight: 0.48, color: '#fff', opacity: 1 },
          }).addTo(layers);
          shape.bindTooltip(
            () => {
              const t = el('div'),
                who = win ? r.winner : p;
              t.append(
                el('b', beYear(keys[i]) + ' · ' + r.name),
                el('div', level === 'be-urn' ? 'Nur Urnenwahl' : 'Einschließlich Briefwahl'),
                el('div', who === 'Gleichstand' ? who : partyLabel(who, r) + ' ' + percent(value(r, who))),
              );
              return t;
            },
            { sticky: true },
          );
          shape.on('click', () => showBerlinSide(i, id));
        }
      });
    } else
      for (const id of ids) {
        const style = (i) => ({
          fillColor: shade(i, id),
          fillOpacity: 1,
          weight: unit === 'Urnenwahlbezirke' ? 0.45 : unit === 'Länder' ? 1.4 : 0.75,
          color: '#fff',
          opacity: 1,
        });
        const shape = L.geoJSON(geo[id], {
          renderer: right,
          smoothFactor: fine() ? 0.25 : 1,
          style: style(paired ? 1 : 0),
        }).addTo(layers);
        shape.bindTooltip(() => tip(id), { sticky: true });
        shape.on('click', () => showArea(id));
        if (paired)
          L.geoJSON(geo[id], {
            renderer: left,
            pane: 'beforePane',
            interactive: false,
            style: style(0),
          }).addTo(layers);
      }
    clip();
    if (view === 'region') {
      const row = stateRow();
      if (single) {
        const who = win ? row.winner : p;
        const line = el('div', null, 'state-value');
        const chip = el('i');
        chip.style.background = shade(0, selectedLand);
        line.append(chip, el('b', partyLabel(who, row)), el('strong', percent(value(row, who))));
        legend.append(line);
        if (!win) {
          const scaleBar = el('div', null, 'state-ramp');
          scaleBar.style.background = 'linear-gradient(to right,' + ramp(main(p), 51).join(',') + ')';
          const ends = el('div', null, 'state-ends');
          ends.append(el('span', '0 %'), el('span', '25 %'), el('span', '≥ 50 %'));
          legend.append(scaleBar, ends);
        }
        $('maplabel').textContent = title + ' · ' + partyLabel(who, row) + ' ' + percent(value(row, who));
      }
      if (single || !['urn', 'wk'].includes(regionLevel)) stateLegend(row);
      if (single) return;
    }
    const rs = sets.flatMap((s) => Object.values(s));
    legend.append(
      el(
        'h2',
        win ? (regionalFirst() && regionLevel === 'wk' ? 'Gewonnene Wahlkreise' : 'Stärkste Partei') : aliasName(p, rs) + (mode === 'delta' ? ' · B − A' : ' · Stimmenanteil'),
      ),
    );
    legend.append(
      el(
        'p',
        (urnMap ? 'Urnenwahlbezirke ohne Briefwahl' : unit) +
          ' · ' +
          (paired ? keys.map(short).join(' / ') : mode === 'delta' ? 'Rot = niedriger, Grün = höher' : title),
      ),
    );
    if (wkView() && ids.some(id => members(id).length > 1)) {
      const row = el('p', ' Gemeinsame Fläche · Wahlkreise einzeln gezählt');
      const chip = el('span', '■');
      chip.style.color = missing;
      row.prepend(chip);
      legend.append(row);
    }
    if (win) {
      const counts = {};
      sets.forEach((s, i) =>
        (wkView() ? Object.keys(s) : idsFor(i)).forEach((id) => {
          const key = s[id]?.winner || 'Keine Angabe';
          (counts[key] ??= [0, 0])[i]++;
        }),
      );
      for (const [k, nums] of Object.entries(counts).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1])) {
        const row = button(
          '',
          () => {
            $('party').value = k;
            mode = 'share';
            press($('display'), mode);
            paint();
          },
          'partyKey',
        );
        const chip = el('i');
        chip.style.backgroundColor = k === 'Keine Angabe' ? missing : k === 'Gleichstand' ? zero : main(k);
        row.append(chip, el('span', aliasName(k, rs)), el('b', paired ? nums.join(' / ') : nums[0]));
        row.disabled = mandatesOnly() || ['Gleichstand', 'Keine Angabe'].includes(k);
        legend.append(row);
      }
    } else {
      Atlas.histogram(legend, scale, series, mode === 'delta' ? 'Prozentpunkte' : 'Prozent');
      if (!series.some((s) => s.values.some(Number.isFinite)))
        legend.append(el('p', 'Keine gemeinsamen Werte für diese Partei. Bitte eine andere Partei wählen.'));
    }
    legend.append(
      el(
        'p',
        paired
          ? model.beforeGeo
            ? 'Trennlinie verschieben. Ein Klick zeigt das Ergebnis der gewählten Seite.'
            : 'Trennlinie verschieben. Ein Klick zeigt beide Ergebnisse.'
          : mandatesOnly() ? 'Wahlkreis anklicken, um die direkt gewählte Person zu sehen.' : 'Gebiet anklicken, um alle Parteiergebnisse zu sehen.',
      ),
    );
    if (view === 'region' && ['urn', 'wk'].includes(regionLevel)) {
      legend.append(el('div', mandatesOnly() ? 'Landesergebnis · Zweitstimmen' : 'Mit Briefwahl', 'land-separator'));
      stateLegend(stateRow());
    }
  }
  // Punkt-in-Polygon mit Innenringen, Mehrfachflächen und zwischengespeicherten Rahmen.
  const boxes = new WeakMap();
  function contains(g, x, y, strict = false) {
    let edge = false;
    const polygons = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    function ring(coords) {
      let within = false;
      for (let i = 0, j = coords.length - 1; i < coords.length; j = i++) {
        const [xi, yi] = coords[i],
          [xj, yj] = coords[j];
        // Auf einer Grenzlinie ist die Zuordnung für Bundestagswahlen mehrdeutig.
        if (
          strict &&
          x >= Math.min(xi, xj) &&
          x <= Math.max(xi, xj) &&
          y >= Math.min(yi, yj) &&
          y <= Math.max(yi, yj) &&
          Math.abs((x - xi) * (yj - yi) - (y - yi) * (xj - xi)) <= 1e-12 * Math.hypot(xj - xi, yj - yi)
        )
          edge = true;
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) within = !within;
      }
      return within;
    }
    const inside = polygons.some((poly) => {
      const shell = poly[0];
      let box = boxes.get(shell);
      if (!box) {
        box = [Infinity, Infinity, -Infinity, -Infinity];
        for (const [u, v] of shell) {
          box[0] = Math.min(box[0], u);
          box[1] = Math.min(box[1], v);
          box[2] = Math.max(box[2], u);
          box[3] = Math.max(box[3], v);
        }
        boxes.set(shell, box);
      }
      return (
        x >= box[0] && y >= box[1] && x <= box[2] && y <= box[3] && ring(shell) && !poly.slice(1).some(ring)
      );
    });
    return inside && !edge;
  }
  function hit(shapes, x, y, strict = false) {
    const ids = Object.keys(shapes).filter((k) => contains(shapes[k], x, y, strict));
    return ids.length === 1 ? ids[0] : null;
  }
  const plain = (t) =>
    t
      .toLocaleLowerCase('de-DE')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const category = {
    Landesparlamentswahlen: '#a24b1d',
    Gemeinde: '#14766b',
    Regional: '#ed833a',
    Bundestag: '#3183eb',
    Europawahl: '#0bb39a',
  };
  let asLand = false,
    lastPoint = null;
  let chosen = 0,
    locationRows = [],
    point,
    locationTitle,
    base,
    loaded;
  function searchPlace() {
    fields.innerHTML =
      '<form class="placeBox" role="search"><input id="query" spellcheck="false" type="search" aria-label="Ort, Postleitzahl, Gemeindeschlüssel oder Adresse in Deutschland" autocomplete="off" placeholder="Ort, PLZ oder Adresse" maxlength="120"><button type="submit" class="submit">Suchen</button></form><div id="hits"></div><div class="examples"></div><div class="switch" id="placeLevel" role="group" aria-label="Ergebnisebene"></div><label class="overlayToggle"><input type="checkbox" id="overlays" checked> Weitere Grenzen einblenden</label>';
    const q = $('query'),
      hits = $('hits');
    const cancelSearch = Atlas.placeSearch({
      fields,
      q,
      hits,
      places: data.orte,
      plain,
      el,
      button,
      locate,
      load,
    });
    buttons(
      $('placeLevel'),
      [
        ['area', 'Wahlgebiete'],
        ['land', 'Bundesland'],
      ],
      'area',
      (v) => {
        asLand = v === 'land';
        press($('placeLevel'), v);
        $('overlays').parentElement.hidden = asLand;
        if (lastPoint) locate(...lastPoint);
      },
    );
    $('overlays').onchange = () => drawPlace(false);
    $('party').onchange = () => {
      drawPlace(false);
      placeList();
    };
    $('details').textContent = 'Ergebnis';
    $('details').onclick = () => openPlace(chosen, false);
    $('extent').onclick = () => {
      close();
      if (locationRows.length) fit(layers.getBounds());
      else fit(base.getBounds());
    };
    map.on('click', (e) => {
      cancelSearch();
      q.value = '';
      hits.replaceChildren();
      locate(e.latlng.lng, e.latlng.lat, 'Kartenpunkt');
    });
    $('note').textContent =
      'Eine PLZ liefert einen Näherungspunkt. Klicke in die Karte, um den Punkt zu versetzen. Die Ergebnisse gelten für das gesamte Wahlgebiet.';
    legend.append(
      el('h2', 'Welche Gebiete gehören zum Ort?'),
      el(
        'p',
        'Bundestag ab 1949 · Europa ab 1979. Landesparlamentswahlen in allen 16 Ländern. Regionale Details in Baden-Württemberg, Berlin, Brandenburg, Mecklenburg-Vorpommern, Sachsen, Sachsen-Anhalt und Thüringen. Wähle einen Ort für die Zeitreihe.',
      ),
    );
  }
  async function places() {
    await extra('orte');
    data.orte.forEach((r) => r.push(plain(r[0])));
    base = L.geoJSON(
      {
        type: 'FeatureCollection',
        features: Object.values(states).map((geometry) => ({
          type: 'Feature',
          properties: {},
          geometry,
        })),
      },
      {
        interactive: false,
        style: { weight: 1, color: '#c6d6e5', fillColor: '#6682a6', fillOpacity: 0.18 },
      },
    ).addTo(map);
    fit(base.getBounds());
    searchPlace();
  }
  function placeData() {
    return (loaded ??= Promise.all([
      Atlas.parliament.preload(load),
      be.preload(load, extra),
      extra('landdetails').catch(() => undefined),
      extra('beerst').catch(() => undefined),
      extra('bberst').catch(() => undefined),
      extra('therst').catch(() => undefined),
      extra('bwerst').catch(() => undefined),
      extra('sterst').catch(() => undefined),
      extra('snerst').catch(() => undefined),
      extra('mverst').catch(() => undefined),
      ...Atlas.years.map((y) => load('results/' + y)),
      ...Atlas.years
        .filter((y) => !Atlas.wk.has(y))
        .map((y) => load('boundaries/' + (+y < 1990 ? 'zeit-' + Atlas.west.basis(y) : y))),
      ...euYears.filter((y) => +y >= 1999).flatMap((y) => [extra('ew' + y), extra('kreise' + y)]),
      ...[
        'europa',
        'parlamente',
        'regional',
        'bezirke',
        'bb',
        'gemeinden14',
        'zuordnung',
        'sn',
        'snzuordnung',
      ].map(extra),
    ]));
  }
  async function locate(x, y, name, ags, hint = '') {
    const id = ++version;
    lastPoint = [x, y, name, ags, hint];
    close();
    layers.clearLayers();
    locationRows = [];
    chosen = 0;
    point = [y, x];
    locationTitle = name;
    $('note').textContent = 'Wahlgebiete werden geladen und geprüft …';
    $('note').className = '';
    legend.replaceChildren();
    $('partyRow').hidden = $('details').hidden = true;
    $('maplabel').textContent = name;
    if (ags || hint) map.setView(point, hint ? 12 : 9, { animate: false });
    try {
      await placeData();
      if (id !== version) return;
      const missingDetails = [];
      const byYear = {};
      if (!asLand) {
        await Promise.all(
          Atlas.years.map(async (year) => {
            try {
              byYear[year] = await Atlas.wk.point(year, x, y);
            } catch {
              missingDetails.push(year);
            }
          }),
        );
        if (id !== version) return;
      }
      let state = ags?.slice(0, 2) || hit(states, x, y, true);
      // Ein Hauspunkt nahe der Landesgrenze kann außerhalb des vereinfachten Deutschland-Umrisses liegen.
      if (!ags) {
        for (const [k, tier] of [
          ['11-2026', 'urn'],
          ['08-2026', 'wk'],
          ['12-2024', 'wk'],
          ['13-2026', 'wk'],
          ['14-2024', 'wk'],
          ['15-2026', 'wk'],
          ['16-2024', 'wk'],
        ]) {
          try {
            const detail = await Atlas.parliament.layer(k, tier, load, extra);
            if (id !== version) return;
            if (hit(detail.geo, x, y, true)) {
              state = k.slice(0, 2);
              break;
            }
          } catch {
            /* Erst beim betroffenen Bundesland eine Meldung zeigen. */
          }
        }
      }
      const add = (group, label, kind, key, r, geom, extra = '') => {
        if (!r || !geom) return;
        locationRows.push({ group, label, kind, key, r, geom, extra });
      };
      if (asLand && state) {
        for (const k of parliamentKeys(state).reverse()) {
          add(
            'Landesparlamentswahlen',
            short(k),
            'Bundesland',
            state,
            normalize(data.parlamente[k], state),
            states[state],
            ballot(k),
          );
        }
        for (const year of [...Atlas.years].reverse())
          add(
            'Bundestag',
            'Bundestag ' + year,
            'Bundesland',
            state,
            bundes(year)[state],
            states[state],
            year === '1949' ? 'Eine Stimme' : 'Zweitstimmen',
          );
        for (const year of [...euYears].reverse())
          add(
            'Europawahl',
            'Europa ' + year,
            'Bundesland',
            state,
            normalize(data.europa[year][state], state),
            states[state],
          );
      } else if (!asLand) {
        const localAreas = {};
        for (const [, , geo] of Object.values(local)) {
          if (!(geo in localAreas))
            localAreas[geo] = ags
              ? geo === 'bb'
                ? data.zuordnung[ags]
                : geo === 'sn'
                  ? data.snzuordnung[ags]
                  : data[geo][ags]
                    ? ags
                    : hit(data[geo], x, y)
              : hit(data[geo], x, y);
        }
        // Landesparlamente immer zuerst, je Wahl von der kleinsten verfügbaren Fläche aus.
        if (state)
          for (const k of parliamentKeys(state).reverse()) {
            let found = false;
            for (const [tier] of Atlas.parliament.options(k)) {
              if (tier === 'land') {
                if (!found)
                  add(
                    'Landesparlamentswahlen',
                    short(k),
                    'Landesergebnis',
                    state,
                    normalize(data.parlamente[k], state),
                    states[state],
                    ballot(k),
                  );
                continue;
              }
              if (tier === 'urn' || tier === 'wk') {
                try {
                  const detail = await Atlas.parliament.layer(k, tier, load, extra);
                  if (id !== version) return;
                  const located = hit(detail.geo, x, y, true);
                  if (!located) continue;
                  // Für die erste Landtagswahl sind die alten Wohnbezirksgrenzen der vier
                  // geteilten Städte nicht verlässlich adressgenau rekonstruierbar.
                  // WK 32 umfasste zusätzlich das Umland. Dort bleibt der Treffer eindeutig.
                  let possible = Atlas.parliament.members(k, located);
                  if (k === '12-1990') {
                    const pairs = [['17','18'], ['22','23'], ['36','37']];
                    possible = pairs.find(pair => pair.includes(located)) || possible;
                    if (located === '33' || (located === '32' && (ags === '12053000' || (!ags && localAreas.bb === '12053000'))))
                      possible = ['32','33'];
                  }
                  // Die gedruckte Karte von 1990 unterteilt diese Städte nur schematisch.
                  // Bei einer Adresse in der Stadt lieber das Landesergebnis zeigen.
                  if (k === '14-1990') {
                    const range = [[5,12], [39,46], [59,63], [74,75]].find(([lo,hi]) =>
                      Number(located) >= lo && Number(located) <= hi);
                    if (range) {
                      add('Landesparlamentswahlen', short(k),
                        'Landesergebnis · Wahlkreise ' + range.join('–') + ' nur schematisch',
                        state, normalize(data.parlamente[k], state), states[state], ballot(k));
                      found = true;
                      continue;
                    }
                  }
                  const withFirst = k !== '13-1990' && !(state === '14' && k < '14-2004') && (k === '08-2026' || ['11','12','13','14','15','16'].includes(state)) && tier === 'wk';
                  const haveFirst = state === '16' ? data.therst : state === '08' ? data.bwerst : state === '15' ? data.sterst : state === '14' ? data.snerst : state === '13' ? data.mverst : state === '12' ? data.bberst : data.beerst;
                  if (withFirst && !haveFirst) missingDetails.push(short(k) + ' Erststimmen');
                  for (const area of possible) {
                    let part = detail.records[area];
                    if (withFirst && haveFirst) {
                      const winner = Atlas.agh.result(k).records[area].firstPlace;
                      part = { ...part, year: k.slice(3), firstPlace: winner };
                    }
                    const warning = possible.length > 1 && state === '15' ? ' · Sammelfläche ' + located.replace('-', '–') + ', Zuordnung offen'
                      : possible.length > 1 ? ' · Stadtteilung unklar, beide Wahlkreise angezeigt'
                      : Atlas.parliament.accuracy(k) ? ' · Lage angenähert' : '';
                    const kind = tier === 'urn' ? 'Urnenwahlbezirk ohne Briefwahl'
                      : 'Wahlkreis ' + area + (part.winningShare ? ' · Direktmandat' : ' mit Briefwahl') + warning;
                    add('Landesparlamentswahlen', short(k), kind, area, normalize(part), detail.geo[Atlas.parliament.footprint(k, area)], part.winningShare ? 'Erststimmen' : ballot(k));
                  }
                  found = true;
                } catch {
                  missingDetails.push(short(k) + (tier === 'urn' ? ' Urnenwahlbezirke' : ' Wahlkreise'));
                }
                continue;
              }
              if (k === '14-2019') {
                try {
                  const map = await Atlas.parliament.saxony2019(load);
                  if (id !== version) return;
                  const area = hit(map, x, y, true);
                  const r = data.parlamente[k].areas?.[area];
                  if (r) {
                    add('Landesparlamentswahlen', short(k), r.note ? 'Gemeinde · gemeinsame Briefwahl' : 'Gemeinde',
                      area, normalize(r), map[area], ballot(k));
                    found = true;
                  }
                } catch { missingDetails.push(short(k) + ' Gemeinden'); }
                continue;
              }
              // Für die älteren Regionalpakete gelten weiterhin die amtlichen Briefwahlgruppen.
              const existing = { '11-2023': 'be23', '12-2024': 'bblt', '14-2024': 'snlt' }[k];
              if (existing) {
                const isGroup = existing === 'snlt' && data.regional.snland[localAreas.sn]?.note;
                const source = isGroup ? 'snland' : existing;
                const [, , geo, areaKind] = local[source];
                const area = localAreas[geo];
                if (area && data.regional[source][area]) {
                  add(
                    'Landesparlamentswahlen',
                    short(k),
                    state === '11' ? 'Bezirk mit Briefwahl' : areaKind,
                    area,
                    normalize(data.regional[source][area]),
                    data[geo][area],
                    ballot(k),
                  );
                  found = true;
                }
              } else {
                const areas = data.parlamente[k].areas;
                const historic = Atlas.parliament.oldBerlin(k);
                let mapData = state === '11' ? data.bezirke : data.kreise2024;
                if (historic) {
                  try {
                    mapData = await Atlas.parliament.oldDistricts(load);
                    if (id !== version) return;
                  } catch {
                    missingDetails.push(short(k) + ' Bezirke');
                    continue;
                  }
                }
                const area = historic
                  ? hit(mapData, x, y, true)
                  : state === '11' ? localAreas.bezirke : ags?.slice(0, 5) || hit(mapData, x, y, true);
                if (areas?.[area] && mapData[area]) {
                  add(
                    'Landesparlamentswahlen',
                    short(k),
                    historic ? 'Bezirk vor 2001 · mit Briefwahl' : state === '11' ? 'Bezirk mit Briefwahl' : 'Kreis / kreisfreie Stadt',
                    area,
                    normalize(areas[area]),
                    mapData[area],
                    ballot(k),
                  );
                  found = true;
                }
              }
            }
          }
        for (const [k, [label, abbr, geo, kind, ballot]] of Object.entries(local)) {
          if (['snlt', 'snland', 'be23', 'bblt', 'be14', 'be19', 'be24'].includes(k)) continue;
          const localId = localAreas[geo];
          if (localId) {
            const localResult = normalize(data.regional[k][localId]);
            const areaKind = geo === 'sn' && !localResult.note ? 'Gemeinde' : kind;
            add('Regional', label, areaKind, localId, localResult, data[geo][localId], ballot);
          }
        }
        // Nur lokale Deutschland-Daten verwenden, keine Standortangaben an Supabase.
        for (const y of ['2025', '2021'])
          try {
            const g = await Atlas.gem.local('total', 'second', y);
            if (id !== version) return;
            const a = g.index[ags] ? ags : hit(g.shapes, x, y, true);
            const code = g.index[a];
            if (code) {
              const m = g.meta[code],
                r = normalize(g.rows[code], m.land);
              const note =
                m.members.length > 1
                  ? 'Gemeinsam ausgezählt für ' + m.places + '. Kein Einzelwert.'
                  : r.voters > r.eligible
                    ? 'Wählende übersteigen die Zahl der Wahlberechtigten. Beteiligung unklar.'
                    : '';
              // Bereits vorhandene regionale Darstellungen derselben Auszählung nicht doppelt aufführen.
              const duplicate = locationRows.findIndex(
                (t) =>
                  t.group === 'Regional' &&
                  t.label === 'Bundestagswahl ' + y &&
                  t.kind !== 'Bezirk' &&
                  t.r.valid === r.valid &&
                  Object.keys(r.p).every((k) => (t.r.p[k] ?? 0) === r.p[k]),
              );
              if (duplicate >= 0) locationRows.splice(duplicate, 1);
              add(
                'Gemeinde',
                'Bundestag ' + y,
                m.members.length > 1 ? 'Gemeinsames Gebiet' : 'Einzelgebiet',
                code,
                { ...r, name: m.name, note, eligible: r.voters > r.eligible ? null : r.eligible },
                m.geometry,
                'Zweitstimmen mit Briefwahl · vereinfachte Grenzen' +
                  (y === '2021' ? ' · inkl. Teilwiederholung Berlin 2024' : ''),
              );
            }
          } catch {
            missingDetails.push('Gemeinden ' + y);
          }
        for (const year of [...Atlas.years].reverse()) {
          // ZEIT-Umrisse können heutige Landesgrenzen schneiden.
          if (state && +state > Atlas.laender(year)) continue;
          const geo = byYear[year];
          if (!geo) continue;
          const nr = hit(geo, x, y, true);
          if (!nr) continue;
          const r = Atlas.results[year][nr];
          const single = year === '1949',
            votes = r[Atlas.stimme(year)];
          const t = normalize(single ? { ...votes, p: { ...votes.p, ...votes.other } } : votes, r.land);
          const firstPlace = Atlas.direct.lookup(year, nr, single ? r.single : r.first);
          if (single) {
            t.winner = firstPlace?.party || t.winner;
            t.note = 'Eine Stimme je Person. „Parteilose“ fasst unabhängige Stimmen zusammen.';
          }
          add(
            'Bundestag',
            'Bundestag ' + year,
            'Wahlkreis ' + nr,
            nr,
            { ...t, name: r.name, firstPlace, year },
            geo[nr],
            single
              ? 'Stimmen · rekonstruierte Grenzen'
              : +year < 1990
                ? 'Zweitstimmen · rekonstruierte Grenzen'
                : Atlas.wk.has(year)
                  ? 'Zweitstimmen · Detailgrenzen'
                  : 'Zweitstimmen',
          );
        }
        for (const year of [...euYears].reverse()) {
          if (state === '11' && be.supported(year)) {
            // Der Punkt wird je Wahljahr in dessen eigenem Gebietsstand gesucht.
            try {
              const [urn, brief, borough] = await Promise.all(
                ['urn', 'brief', 'bezirk'].map((t) => be.layer(year, t, load, extra)),
              );
              if (id !== version) return;
              const u = hit(urn.geo, x, y, true);
              const g = u ? urn.records[u].group : hit(brief.geo, x, y, true);
              const d = g ? '110000' + g.slice(0, 2) : hit(borough.geo, x, y, true);
              for (const [item, key, kind] of [
                [urn, u, 'Urnenwahlbezirk ohne Briefwahl'],
                [brief, g, 'Gebiet mit Briefwahl'],
                [borough, d, 'Bezirk mit Briefwahl'],
              ]) {
                if (key)
                  add('Europawahl', 'Europa ' + year, kind, key, normalize(item.records[key]), item.geo[key]);
              }
              if (d) continue;
            } catch {
              missingDetails.push('Europa Berlin ' + year);
            }
          }
          const geo = data['kreise' + year],
            nr = geo ? hit(geo, x, y) : null;
          if (nr)
            add(
              'Europawahl',
              'Europa ' + year,
              'Kreisgebiet',
              nr,
              normalize(data['ew' + year][nr], nr.slice(0, 2)),
              geo[nr],
            );
          else if (state && data.europa[year][state])
            add(
              'Europawahl',
              'Europa ' + year,
              'Bundesland',
              state,
              normalize(data.europa[year][state], state),
              states[state],
              'nur Landeswert',
            );
        }
      }
      if (!locationRows.length) {
        $('maplabel').textContent = 'Kein Treffer';
        $('note').textContent = 'Keine eindeutige Zuordnung. Einen Punkt innerhalb Deutschlands wählen.';
        return;
      }

      const nLand = new Set(
        locationRows.filter((r) => r.group === 'Landesparlamentswahlen').map((r) => r.label),
      ).size;
      const bt = locationRows.filter((r) => r.group === 'Bundestag').length;
      const ew = new Set(locationRows.filter((r) => r.group === 'Europawahl').map((t) => t.label)).size;
      $('note').textContent =
        (hint ||
          (ags
            ? 'Referenzpunkt im Gebiet · ' + ags
            : 'Kartenpunkt · ' + y.toFixed(5) + ' / ' + x.toFixed(5))) +
        '. ' +
        (nLand ? nLand + ' Landesparlamentswahlen, ' : '') +
        bt +
        ' Bundestags- und ' +
        ew +
        ' Europawahlen. Die Werte gelten für das genannte Gebiet am ausgewählten Punkt.';
      $('snMapSource').hidden = asLand || state !== '14';
      if (missingDetails.length)
        $('note').textContent += ' Detailgrenzen fehlen für ' + missingDetails.sort().join(', ') + '.';
      const expected = Atlas.years.filter((y) => !state || +state <= Atlas.laender(y)).length;
      if (expected < Atlas.years.length)
        $('note').textContent +=
          state === '10' ? ' Das Saarland wählte ab 1957.' : ' Erste Bundestagswahl hier 1990.';
      if (bt < expected)
        $('note').textContent +=
          ' Bei ' + (expected - bt) + ' Bundestagswahlen fehlt die eindeutige Zuordnung.';
      if (!asLand && expected > 10)
        $('note').textContent += state === '08'
          ? ' Rekonstruiert sind die Landtagswahlkreise bis 2016 und die Bundestagswahlkreise vor 1998. Die Zuordnung ist eine Näherung.'
          : ' Die Grenzen vor 1998 sind rekonstruiert. Die Zuordnung ist eine Näherung.';
      if (
        !asLand &&
        locationRows.some(
          (t) => t.group === 'Europawahl' && t.kind === 'Bundesland' && +t.label.slice(-4) >= 1999,
        )
      )
        $('note').textContent += ' Wo ein Kreis nicht eindeutig ist, steht der Landeswert.';
      $('details').hidden = $('partyRow').hidden = false;
      partyOptions(
        locationRows.map((t) => t.r),
        true,
      );
      placeList();
      drawPlace(true);
    } catch (e) {
      if (version === id) {
        loaded = null;
        fail(e);
      }
    }
  }
  function placeList() {
    legend.replaceChildren(
      el('h2', locationTitle + ' · ' + locationRows.length + ' Ergebnisse'),
      el(
        'p',
        'Wähle eine Zeile für Karte und Ergebnis. Ein Gemeinde- oder PLZ-Punkt kann nur einen Teil des Orts repräsentieren.',
      ),
    );
    let last;
    for (const [i, t] of locationRows.entries()) {
      if (t.group !== last) {
        last = t.group;
        legend.append(el('h3', last, 'groupTitle'));
      }
      const b = button('', () => openPlace(i, true), 'placeEntry');
      b.style.borderLeftColor = category[t.group];
      b.setAttribute('aria-pressed', String(i === chosen));
      b.dataset.index = i;
      const label = el('span');
      label.append(el('b', t.label), el('small', t.kind + ' · ' + t.r.name));
      if (t.r.firstPlace) {
        const w = t.r.firstPlace;
        const line = el(
          'small',
          (t.r.year === '1949' ? 'Direkt gewählt · ' : 'Erststimmen · ') + Atlas.direct.label(w),
          'wk-place',
        );
        line.style.setProperty('--wk-party', main(w.party));
        label.append(line);
      }
      if (t.r.note && !t.r.areaLabel) label.append(el('small', 'Hinweis zur Auszählung im Ergebnis'));
      const k = t.r.winningShare ? t.r.winner : $('party').value || t.r.winner;
      const share = el('strong', partyLabel(k, t.r));
      share.append(
        el('small', t.r.winningShare ? t.r.winningShare.toFixed(1).replace('.', ',') + ' %' : t.r.firstPlace?.grouped && !$('party').value ? 'parteilos' : percent(value(t.r, k))),
      );
      if (t.r.firstPlace) share.append(el('small', t.r.winningShare ? 'Erststimmen' : t.r.year === '1949' ? 'Stimmen' : 'Zweitstimmen'));
      b.append(label, share);
      legend.append(b);
    }
    const hasRegional = locationRows.some((t) => t.group === 'Landesparlamentswahlen');
    legend.append(
      el(
        'p',
        (hasRegional ? '' : 'Landesparlamentswahlen findest du unter „Bundesland“. ') +
          'Vor 1999 zeigt Europa nur das Bundesland. Vor 1990 fehlen Berlin und die östlichen Länder. Mehrdeutige Zuordnungen bleiben offen.',
      ),
    );
  }
  function drawPlace(recenter) {
    if (!locationRows.length) return;
    close();
    layers.clearLayers();
    const active = locationRows[chosen];
    if (!asLand && $('overlays').checked) {
      const drawn = new Set([active.geom]);
      for (const t of locationRows) {
        if (drawn.has(t.geom)) continue;
        drawn.add(t.geom);
        L.geoJSON(t.geom, {
          smoothFactor: 0,
          interactive: false,
          style: {
            fill: false,
            weight: 1.75,
            opacity: 0.85,
            color: category[t.group],
            dashArray: t.group === 'Europawahl' ? '6 4' : null,
          },
        }).addTo(layers);
      }
    }
    const shape = L.geoJSON(active.geom, {
      smoothFactor: 0,
      interactive: false,
      style: { fillColor: category[active.group], fillOpacity: 0.31, color: '#fff', weight: 3 },
    }).addTo(layers);
    L.geoJSON(active.geom, {
      smoothFactor: 0,
      interactive: false,
      style: { fill: false, color: category[active.group], weight: 1.7 },
    }).addTo(layers);
    L.circleMarker(point, {
      radius: 6,
      color: '#fff',
      weight: 2,
      fillColor: '#13253e',
      fillOpacity: 1,
      interactive: false,
    }).addTo(layers);
    $('maplabel').textContent = active.label + ' · ' + active.r.name;
    if (recenter) {
      const bounds = shape.getBounds();
      bounds.extend(point);
      fit(bounds, active.kind.startsWith('Urnenwahlbezirk') ? 16 : 13);
    }
  }
  function openPlace(i, recenter) {
    chosen = i;
    legend
      .querySelectorAll('[data-index]')
      .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.index === i)));
    drawPlace(recenter);
    const t = locationRows[i];
    card(t.r.name, [t.label, t.kind, t.extra].filter(Boolean).join(' · '), t.r);
    if (t.r.firstPlace && !t.r.winningShare) {
      // Die gemeinsame Karte zeigt die Person bereits direkt über dem Diagramm.
      $('bars').querySelector('.wk-person')?.after(
        el(
          'div',
          t.r.year === '1949' ? 'Stimmen nach Wahlvorschlag' : 'Zweitstimmen nach Partei',
          'wk-other-vote',
        ),
      );
    }
  }
  if (view === 'place') places().catch(fail);
  else setup();
})();
