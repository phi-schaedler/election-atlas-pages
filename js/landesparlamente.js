'use strict';
// Wahlkreise und Urnenwahlbezirke. Die Ortsauswahl wird nur im Browser aufgelöst.
Atlas.parliament = (() => {
  const files = {
    bb90wk: ['land-bb90wk-7551f79df1'],
    bb94wk: ['land-bb94wk-e2d7085486'],
    bb99wk: ['land-bb99wk-4a41817d00'],
    bb09wk: ['land-bb09wk-4bcfde8fcb'],
    bb14wk: ['land-bb14wk-89b98ad8e2'],
    bb19wk: ['land-bb19wk-3d1904e1e7'],
    bb24wk: ['land-bb24wk-ecda38866a'],
    be90wk: ['land-be90wk-0fff7fc123'],
    be95wk: ['land-be95wk-7f69c6f57b'],
    be99wk: ['land-be99wk-b97d330f77'],
    be99bz: ['land-be99bz-51237438f6'],
    be01wk: ['land-be01wk-6d9d45d1ef'],
    be06wk: ['land-be06wk-9259aa296c'],
    be11wk: ['land-be11wk-a5a4e9d2f1'],
    be16wk: ['land-be16wk-eb1b24c50b'],
    be23wk: ['land-be23wk-2c5648a3c1'],
    be23urn: ['land-be23urn-b81a71bd9f', 'land-be23urn-859f617c63'],
    be26wk: ['land-be26wk-9167442812'],
    be26urn: ['land-be26urn-6fd4380031', 'land-be26urn-17792b6f31'],
    bw26wk: ['land-bw26wk-e8076bc6ef', 'land-bw26wk-2775bc15cb', 'land-bw26wk-354a1e103e'],
  };
  // Anzahl der Gebiete, gültige Stimmen und Kontrollsummen in der Reihenfolge der Parteien.
  const checks = {
    bb90wk: [44, 1273906, [487134, 374572, 170804, 84501, 81725, 36238, 14631, 12552, 4362, 2721, 1823, 1666, 1177]],
    bb94wk: [44, 1072019, [580422, 200700, 200628, 31033, 23541, 12140, 10405, 4240, 3199, 2425, 1932, 1354]],
    bb99wk: [44, 1102360, [433521, 292634, 257309, 58247, 21410, 20472, 8137, 7008, 3622]],
    bb04wk: [44, 1168909, [372942, 326801, 227062, 71041, 42091, 38890, 30843, 11875, 11006, 10470, 9993, 5990, 4114, 3707, 2084]],
    bb09wk: [44, 1388722, [458840, 377112, 274825, 100123, 78550, 35544, 23296, 15903, 7905, 6896, 4452, 3132, 2144]],
    bb14wk: [44, 987321, [315202, 226835, 183178, 120077, 60767, 26317, 21605, 14595, 14376, 2345, 2024]],
    bb19wk: [44, 1265106, [331238, 297484, 196988, 136364, 135558, 63851, 51660, 32959, 8712, 7237, 3055]],
    bb24wk: [44, 1501619, [463800, 438904, 202421, 181716, 62057, 44706, 38573, 30041, 13584, 12475, 6633, 3878, 1810, 1021]],
    be90wk: [120, 2019198, [815382, 614075, 184820, 143080, 100839, 87891, 62041, 5160, 4539, 1371]],
    be95wk: [90, 1669186, [625005, 393245, 244196, 219990, 45462, 42391, 28356, 15025, 13100, 9483, 7716, 6527, 6172, 4965, 4309, 1944, 1185, 82, 33]],
    be99wk: [78, 1563576, [637311, 349731, 276869, 155322, 41814, 34280, 17559, 16732, 13038, 7583, 3390, 3084, 2980, 1745, 1409, 531, 198]],
    be01wk: [78, 1623338, [481772, 385692, 366292, 160953, 148066, 22093, 21836, 15110, 13396, 3304, 1889, 1382, 1182, 371]],
    be06wk: [78, 1377355, [424054, 294026, 185185, 180865, 104584, 52884, 40504, 35229, 11922, 11707, 10066, 4601, 3797, 3476, 2578, 2375, 2335, 1846, 1748, 1390, 986, 632, 565]],
    be11wk: [78, 1461185, [413332, 341158, 257063, 171050, 130105, 31241, 26943, 21654, 17838, 14073, 12861, 8012, 3618, 2332, 1940, 1690, 1676, 1421, 1272, 834, 671, 401]],
    be16wk: [78, 1635169, [352430, 287997, 255701, 248324, 231492, 109500, 31924, 30620, 28332, 18159, 9459, 7854, 7288, 6658, 3473, 2046, 1286, 856, 839, 636, 295]],
    be21wk: [78, 1821664, [390329, 343871, 328587, 256063, 145712, 130201, 40128, 32800, 23055, 20205, 18853, 15297, 12654, 8910, 8059, 7899, 7440, 4887, 4261, 3880, 3587, 2486, 2446, 2359, 2349, 1713, 1263, 970, 575, 492, 174, 95, 55, 9]],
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
    '12-1990': { wk: 'bb90wk' },
    '12-1994': { wk: 'bb94wk' },
    '12-1999': { wk: 'bb99wk' },
    '12-2004': { wk: 'bb04wk' },
    '12-2009': { wk: 'bb09wk' },
    '12-2014': { wk: 'bb14wk' },
    '12-2019': { wk: 'bb19wk' },
    '12-2024': { wk: 'bb24wk' },
    '11-1990': { wk: 'be90wk' },
    '11-1995': { wk: 'be95wk' },
    '11-1999': { wk: 'be99wk' },
    '11-2001': { wk: 'be01wk' },
    '11-2006': { wk: 'be06wk' },
    '11-2011': { wk: 'be11wk' },
    '11-2016': { wk: 'be16wk' },
    '11-2021': { wk: 'be21wk' },
    '08-2021': { wk: 'bw21wk' },
    '08-2026': { wk: 'bw26wk' },
    '11-2026': { urn: 'be26urn', wk: 'be26wk' },
    '11-2023': { urn: 'be23urn', wk: 'be23wk' },
  };
  const names = { urn: 'Urnenwahlbezirke', wk: 'Wahlkreise', land: 'Landesergebnis' };
  const labels = {
    ...Object.fromEntries(Object.keys(datasets).filter((k) => k.startsWith('11-')).map((k) => [k, 'Bezirke'])),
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
            const count = key === 'be99bz' ? 23 : checks[key][0];
            if (Object.keys(shapes).length !== count) throw Error('Grenzen fehlen');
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
    // Die Berliner Wiederholungswahl 2023 nutzt den Gebietsstand der Hauptwahl 2021.
    const boundaryKey = { bb04wk: 'bb09wk', bw21wk: 'bw26wk', be21wk: 'be23wk' }[key] || key;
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
            : 'Zweitstimmen einschließlich Briefwahl.' + accuracy(k),
        areaLabel: urn ? name : 'Wahlkreis ' + id + ' · ' + name,
        wk,
      };
    }
    const result = { geo, records, unit: names[level], count: checks[key][0] };
    ready.set(key, result);
    return result;
  }
  // Der Gebietsstand vor 2001 umfasst 23 Bezirke. Die heutigen IDs sind anders belegt.
  const oldBerlin = (k) => ['11-1990', '11-1995', '11-1999'].includes(k);
  const oldDistricts = (load) => geometry('be99bz', load);
  function accuracy(k) {
    if (k.startsWith('12-')) {
      if (k === '12-1990') return ' Historische Grenzen rekonstruiert. Stadtteilungen schematisch, keine genaue Adresszuordnung.';
      if (k < '12-2004') return ' Grenzen aus Gemeinden und Wahlkarten rekonstruiert. Zuordnung im Stadtgebiet und an Grenzen unsicher.';
      return ' Grenzen aus Gemeinden und Stadtteilen rekonstruiert. Zuordnung am Rand angenähert.';
    }
    if (!k.startsWith('11-')) return '';
    if (k === '11-1990' || k === '11-1995')
      return ' Grenzen aus historischen Karten angenähert. Zuordnung am Rand unsicher.';
    if (k <= '11-2011') return ' Historische Kartengrenzen, Zuordnung am Rand näherungsweise.';
    return '';
  }
  return { add, validate, options, layer, preload, oldBerlin, oldDistricts, accuracy };
})();
