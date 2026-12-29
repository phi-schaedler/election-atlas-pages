'use strict';
// Wahlkreise und Urnenwahlbezirke. Die Ortsauswahl wird nur im Browser aufgelöst.
Atlas.parliament = (() => {
  const files = {
    be23wk: ['land-be23wk-2c5648a3c1'],
    be23urn: ['land-be23urn-b81a71bd9f', 'land-be23urn-859f617c63'],
    be26wk: ['land-be26wk-9167442812'],
    be26urn: ['land-be26urn-6fd4380031', 'land-be26urn-17792b6f31'],
    bw26wk: ['land-bw26wk-e8076bc6ef', 'land-bw26wk-2775bc15cb', 'land-bw26wk-354a1e103e'],
  };
  // Anzahl der Gebiete, gültige Stimmen und Kontrollsummen in der Reihenfolge der Parteien.
  const checks = {
    be23wk: [
      78,
      1516860,
      [
        428228, 279017, 278964, 185119, 137871, 70416, 36273, 21570, 14047, 8342, 6447, 6326, 6275, 5145,
        4103, 3923, 3902, 3768, 2993, 2659, 2517, 1790, 1674, 1591, 1137, 801, 786, 475, 409, 163, 69, 44, 16,
      ],
    ],
    be23urn: [
      2257,
      840155,
      [
        224258, 151128, 147341, 107534, 95117, 36704, 20641, 12355, 7550, 5665, 3574, 4498, 3251, 3031, 2068,
        1815, 1898, 2013, 1590, 1546, 1381, 950, 889, 1043, 599, 535, 489, 265, 266, 94, 38, 24, 5,
      ],
    ],
    be26wk: [
      78,
      1825672,
      [
        468391, 342746, 296718, 260896, 221116, 86350, 46384, 38678, 37950, 13349, 5700, 2560, 2051, 1518,
        663, 521, 81,
      ],
    ],
    be26urn: [
      2542,
      1080439,
      [
        287020, 181330, 217905, 137036, 118465, 57537, 23548, 22370, 19847, 7926, 3101, 1448, 1228, 842, 428,
        369, 39,
      ],
    ],
    bw21wk: [
      70,
      4859651,
      [
        1586192, 1168975, 535489, 508429, 473485, 173317, 146259, 59463, 48497, 42685, 41128,
        37819, 22782, 4081, 2878, 1005, 976, 975, 468, 178, 107, 4463,
      ],
    ],
    bw26wk: [
      70,
      5375109,
      [
        1623208, 1595929, 1010574, 298297, 236975, 235598, 102716, 76439, 49827, 45842, 22765, 15126, 12533,
        11323, 9339, 9017, 7315, 3649, 3526, 2764, 2347,
      ],
    ],
  };
  const datasets = {
    '08-2021': { wk: 'bw21wk' },
    '08-2026': { wk: 'bw26wk' },
    '11-2026': { urn: 'be26urn', wk: 'be26wk' },
    '11-2023': { urn: 'be23urn', wk: 'be23wk' },
  };
  const names = { urn: 'Urnenwahlbezirke', wk: 'Wahlkreise', land: 'Landesergebnis' };
  const labels = {
    '11-2023': 'Bezirke',
    '11-2026': 'Bezirke',
    '12-2024': 'Gemeinden und Ämter',
    '14-2024': 'Gemeinden',
    '13-2021': 'Kreise und kreisfreie Städte',
    '13-2026': 'Kreise und kreisfreie Städte',
    '15-2021': 'Kreise und kreisfreie Städte',
    '15-2026': 'Kreise und kreisfreie Städte',
  };
  function options(k) {
    const pairs = [];
    if (datasets[k]?.urn) pairs.push(['urn', 'Urnenwahlbezirke · ohne Briefwahl']);
    if (datasets[k]?.wk) pairs.push(['wk', 'Wahlkreise · mit Briefwahl']);
    if (labels[k]) pairs.push(['area', labels[k] + (k.startsWith('11-') ? ' · mit Briefwahl' : '')]);
    pairs.push(['land', names.land]);
    return pairs;
  }
  function validate(pack) {
    if (!pack || Object.keys(pack).length !== Object.keys(checks).length)
      throw Error('Wahldaten unvollständig');
    for (const [key, [count, total, expected]] of Object.entries(checks)) {
      const { parties, rows } = pack[key];
      if (
        !Array.isArray(parties) ||
        parties.length !== expected.length ||
        new Set(parties).size !== parties.length ||
        !parties.every((p) => typeof p === 'string' && p.length > 0) ||
        Object.keys(rows).length !== count
      )
        throw Error('Gebiete oder Parteien fehlen');
      const sums = parties.map(() => 0);
      for (const [id, row] of Object.entries(rows)) {
        if (!Array.isArray(row) || row.length !== parties.length + 2 || typeof row[1] !== 'string')
          throw Error('Zeile unvollständig');
        if (key.endsWith('urn')) {
          const parent = pack[key.slice(0, 4) + 'wk'].rows[row[0]];
          if (!parent || row[0].slice(0, 2) !== id.slice(0, 2)) throw Error('Zuordnung zum Wahlkreis fehlt');
        } else if (!row[1]) throw Error('Wahlkreisname fehlt');
        const counts = row.slice(2);
        if (!counts.every((n) => Number.isSafeInteger(n) && n >= 0) || !counts.some((n) => n > 0))
          throw Error('Ungültige Stimmenanzahl');
        counts.forEach((v, i) => {
          sums[i] += v;
        });
      }
      if (sums.some((v, i) => v !== expected[i]) || sums.reduce((a, b) => a + b, 0) !== total)
        throw Error('Stimmensummen weichen ab');
    }
  }
  const boundary = {},
    pending = new Map(),
    ready = new Map();
  function add(key, chunk) {
    if (!Object.hasOwn(files, key)) throw Error('Unbekannter Gebietsstand');
    const shapes = (boundary[key] ??= {});
    for (const [id, bytes] of Object.entries(chunk)) shapes[id] = Atlas.wk.decode(bytes, 7);
  }
  function geometry(key, load) {
    if (!pending.has(key))
      pending.set(
        key,
        Promise.all(files[key].map((file) => load('atlas/' + file)))
          .then(() => {
            const shapes = boundary[key];
            if (Object.keys(shapes).length !== checks[key][0]) throw Error('Grenzen fehlen');
            return shapes;
          })
          .catch((e) => {
            pending.delete(key);
            throw e;
          }),
      );
    return pending.get(key);
  }
  // Unter „Vor Ort“ dieselben Dateien für alle Punkte anfordern.
  function preload(load) {
    return Promise.allSettled(Object.keys(files).map((key) => geometry(key, load)));
  }
  async function layer(k, level, load, extra) {
    const key = datasets[k]?.[level];
    if (!key) return;
    if (ready.has(key)) return ready.get(key);
    // Nach Abgleich der Gemeindelisten und beider Grenzdateien ist der Zuschnitt identisch.
    // Grenzen nur einmal laden, die Stimmen bleiben nach Wahljahr getrennt.
    const boundaryKey = key === 'bw21wk' ? 'bw26wk' : key;
    const [geo] = await Promise.all([geometry(boundaryKey, load), extra('landdetails')]);
    const pack = Atlas.extra.landdetails;
    const { parties, rows } = pack[key];
    const records = {};
    for (const [id, [wk, label, ...counts]] of Object.entries(rows)) {
      if (!Object.hasOwn(geo, id)) throw Error('Gebietsnummer fehlt auf der Karte');
      const urn = level === 'urn';
      const parent = urn ? pack[key.slice(0, 4) + 'wk'].rows[wk][1] : '';
      const name = urn ? parent.replace(/ [0-9]+$/, '') + ' · ' + id.slice(0, 2) + 'W' + id.slice(2) : label;
      records[id] = {
        name,
        valid: counts.reduce((a, b) => a + b, 0),
        p: Object.fromEntries(parties.map((p, i) => [p, counts[i]])),
        note: urn
          ? 'Nur Zweitstimmen im Wahllokal. Die Briefwahl ist im Ergebnis des Wahlkreises ' +
            parent +
            ' enthalten.'
          : k === '08-2021'
            ? '2021 hatte jede Person eine Stimme. Die Briefwahl ist enthalten.'
            : 'Zweitstimmen einschließlich Briefwahl.',
        areaLabel: urn ? name : 'Wahlkreis ' + id + ' · ' + name,
        wk,
      };
    }
    const result = { geo, records, unit: names[level], count: checks[key][0] };
    ready.set(key, result);
    return result;
  }
  return { add, validate, options, layer, preload };
})();
