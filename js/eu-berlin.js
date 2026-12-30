'use strict';
// Die zehn Europawahlen behalten ihre bundesweite Ansicht. Die Berliner Detaildaten
// sind unabhängig davon nach Wahljahr, Urne und Briefwahlauszählung getrennt.
Atlas.euBerlin = (() => {
  // Je Jahr: Urnen, Briefgruppen, gültige Urnen- und Briefstimmen, dann die
  // Landessummen für Wahlberechtigte, ungültige Stimmen und jede einzelne Partei.
  const config = {
    2014: {
      check: [
        1709,
        529,
        827763,
        331903,
        [
          2519758, 18166, 1095, 91759, 468, 692, 232274, 550, 3009, 188344, 18532, 6107, 31953, 3454, 220998,
          1169, 11842, 872, 37442, 646, 745, 2863, 278694, 18601, 3883, 3674,
        ],
      ],
      parties: [
        'AUF',
        'AfD',
        'BP',
        'BüSo',
        'CDU',
        'CM',
        'DKP',
        'Die Linke',
        'Die PARTEI',
        'FAMILIE',
        'FDP',
        'FREIE WÄHLER',
        'GRÜNE',
        'MLPD',
        'NPD',
        'PBC',
        'PIRATEN',
        'PRO NRW',
        'PSG',
        'REP',
        'SPD',
        'Tierschutzpartei',
        'Volksabstimmung',
        'ÖDP',
      ],
      urn: ['eube-2014-urn-3a748f1f8e'],
      brief: ['eube-2014-brief-56b64f5cb0'],
    },
    2019: {
      check: [
        1800,
        718,
        1040265,
        467092,
        [
          2508435, 13321, 149177, 2837, 4303, 1049, 1462, 229352, 1194, 2632, 664, 1385, 2439, 18675, 6870,
          3410, 179943, 72846, 9743, 71576, 8109, 419377, 3709, 6617, 511, 1613, 1713, 1939, 1016, 928, 3183,
          3326, 12422, 431, 211717, 4902, 3130, 29702, 2202, 17980, 8893, 4380,
        ],
      ],
      parties: [
        'AfD',
        'BGE',
        'BIG',
        'BP',
        'Bündnis C',
        'CDU',
        'DIE DIREKTE!',
        'DIE FRAUEN',
        'DIE RECHTE',
        'DIE VIOLETTEN',
        'DKP',
        'DiEM25',
        'Die Grauen',
        'Die Humanisten',
        'Die Linke',
        'Die PARTEI',
        'FAMILIE',
        'FDP',
        'FREIE WÄHLER',
        'GRÜNE',
        'Gesundheitsforschung',
        'Graue Panther',
        'III. Weg',
        'LIEBE',
        'LKR',
        'MENSCHLICHE WELT',
        'MLPD',
        'NL',
        'NPD',
        'PARTEI FÜR DIE TIERE',
        'PIRATEN',
        'SGP',
        'SPD',
        'TIERSCHUTZ hier!',
        'Tierschutzallianz',
        'Tierschutzpartei',
        'Volksabstimmung',
        'Volt',
        'ÖDP',
        'ÖkoLinX',
      ],
      urn: ['eube-2019-urn-04d3c9cb40', 'eube-2019-urn-110d71bffb'],
      brief: ['eube-2019-brief-0a081702fe'],
    },
    2024: {
      check: [
        2220,
        1205,
        875854,
        669275,
        [
          2495665, 8303, 808, 179303, 1951, 134113, 5232, 1209, 271716, 9095, 1427, 112825, 51804, 7335,
          67107, 7897, 302225, 1138, 2653, 10005, 2222, 21631, 690, 1056, 8039, 8491, 3686, 446, 204568, 8209,
          32035, 2198, 1028, 74273, 2894, 5820,
        ],
      ],
      parties: [
        'ABG',
        'AfD',
        'BIG',
        'BSW',
        'BÜNDNIS DEUTSCHLAND',
        'Bündnis C',
        'CDU',
        'DAVA',
        'DKP',
        'Die Linke',
        'Die PARTEI',
        'FAMILIE',
        'FDP',
        'FREIE WÄHLER',
        'GRÜNE',
        'HEIMAT',
        'KLIMALISTE',
        'LETZTE GENERATION',
        'MENSCHLICHE WELT',
        'MERA25',
        'MLPD',
        'PDV',
        'PIRATEN',
        'PdF',
        'PdH',
        'SGP',
        'SPD',
        'TIERSCHUTZ hier!',
        'Tierschutzpartei',
        'V-Partei³',
        'Verjüngungsforschung',
        'Volt',
        'dieBasis',
        'ÖDP',
      ],
      urn: ['eube-2024-urn-493851b0ec', 'eube-2024-urn-00ba6ae2e6'],
      brief: ['eube-2024-brief-db13e6ae8a', 'eube-2024-brief-2eafeb246f'],
    },
  };
  const years = Object.keys(config);
  const district = [
    null,
    'Mitte',
    'Friedrichshain-Kreuzberg',
    'Pankow',
    'Charlottenburg-Wilmersdorf',
    'Spandau',
    'Steglitz-Zehlendorf',
    'Tempelhof-Schöneberg',
    'Neukölln',
    'Treptow-Köpenick',
    'Marzahn-Hellersdorf',
    'Lichtenberg',
    'Reinickendorf',
  ];
  const levels = {
    urn: 'Urnenwahlbezirke',
    brief: 'Gebiete mit Briefwahl',
    bezirk: 'Bezirke',
  };
  const supported = (year) => Object.hasOwn(config, year);
  const isBerlin = (type) => Object.hasOwn(levels, type);
  const briefId = (id) => id.slice(0, 2) + 'B' + id.slice(2);
  const boundaries = {},
    requests = new Map(),
    ready = new Map();
  function add(year, type, chunk) {
    const dest = (boundaries[year + type] ??= {});
    for (const [id, encoded] of Object.entries(chunk)) dest[id] = Atlas.wk.decode(encoded, 7);
  }

  function validate(year, pack) {
    const { parties, check } = config[year];
    const [urns, groups, urnValid, postalValid, totals] = check;
    if (!pack?.rows || JSON.stringify(parties) !== JSON.stringify(pack.parties))
      throw Error('Parteien der Europawahl fehlen');
    const sums = totals.map(() => 0),
      assigned = new Set();
    let w = 0,
      b = 0,
      wVotes = 0,
      bVotes = 0;
    for (const [id, r] of Object.entries(pack.rows)) {
      if (
        !Array.isArray(r) ||
        r.length !== totals.length + 1 ||
        !district[+id.slice(0, 2)] ||
        typeof r[0] !== 'string' ||
        id.slice(0, 2) !== r[0].slice(0, 2)
      )
        throw Error('Ungültige Berliner Gebietsangabe');
      const parent = briefId(r[0]);
      const nums = r.slice(1);
      if (!nums.every((n) => Number.isSafeInteger(n) && n >= 0))
        throw Error('Ungültige Berliner Stimmenzahl');
      nums.forEach((v, i) => {
        sums[i] += v;
      });
      const valid = nums.slice(2).reduce((a, v) => a + v, 0);
      if (!valid) throw Error('Gültige Stimmen fehlen');
      if (id[2] === 'W' && pack.rows[parent]) {
        assigned.add(parent);
        w++;
        wVotes += valid;
      } else if (id[2] === 'B' && parent === id) {
        b++;
        bVotes += valid;
      } else throw Error('Briefwahlzuordnung fehlt');
    }
    if (
      w !== urns ||
      b !== groups ||
      assigned.size !== b ||
      wVotes !== urnValid ||
      bVotes !== postalValid ||
      totals.some((v, i) => sums[i] !== v)
    )
      throw Error('Berlin weicht vom amtlichen Ergebnis ab');
  }

  function records(year, type, pack) {
    const { parties, rows } = pack;
    const result = {};
    for (const [id, [group, eligible, invalid, ...votes]] of Object.entries(rows)) {
      const urn = id[2] === 'W';
      if (type === 'urn' && !urn) continue;
      const code = id.slice(0, 2);
      const key = type === 'urn' ? id : type === 'brief' ? group : '110000' + code;
      const v = (result[key] ??= {
        valid: 0,
        invalid: 0,
        eligible: 0,
        voters: 0,
        p: {},
        urns: [],
        postal: 0,
        group,
        name: district[+code],
      });
      // Jede Originalzeile geht pro Ebene genau einmal in die Summe ein.
      const valid = votes.reduce((a, n) => a + n, 0);
      v.valid += valid;
      v.invalid += invalid;
      v.voters += valid + invalid;
      v.eligible += eligible;
      if (urn) v.urns.push(id);
      else v.postal += valid;
      votes.forEach((n, i) => {
        const party = parties[i];
        v.p[party] = (v.p[party] || 0) + n;
      });
    }
    for (const [id, r] of Object.entries(result)) {
      if (type === 'urn') {
        r.name += ' · ' + id;
        // Die Zahl im Wahllokal ist keine Wahlbeteiligung des Wohngebiets.
        r.eligible = null;
        r.note =
          'Nur Urnenstimmen. Die zugehörigen Briefstimmen zählen im gemeinsamen Gebiet ' +
          briefId(r.group) +
          '.';
      } else if (type === 'brief') {
        r.name += ' · ' + briefId(id);
        r.note =
          'Gültige Stimmen aus ' +
          r.urns.sort().join(', ') +
          ' und der Briefwahl ' +
          briefId(id) +
          '. Davon ' +
          r.postal.toLocaleString('de-DE') +
          ' per Briefwahl.';
      } else r.note = 'Gesamtergebnis des Bezirks mit Briefwahl.';
      r.areaLabel = r.name;
    }
    return result;
  }

  function layer(year, type, load, extra) {
    const key = year + type;
    if (!supported(year) || !isBerlin(type)) throw Error('Keine Berliner Detailkarte für dieses Jahr');
    if (!ready.has(key))
      ready.set(
        key,
        (async () => {
          const k = 'eube' + year;
          await Promise.all([extra(k), type === 'bezirk' ? extra('bezirke') : geometry(year, type, load)]);
          const geo = type === 'bezirk' ? Atlas.extra.bezirke : boundaries[key];
          const areas = records(year, type, Atlas.extra[k]);
          if (
            Object.keys(areas).length !== Object.keys(geo).length ||
            Object.keys(areas).some((id) => !geo[id])
          )
            throw Error('Wahlergebnisse und Grenzdatei passen nicht zusammen');
          return { geo, records: areas, unit: levels[type] };
        })().catch((e) => {
          ready.delete(key);
          throw e;
        }),
      );
    return ready.get(key);
  }

  function geometry(year, type, load) {
    const key = year + type;
    if (!requests.has(key))
      requests.set(
        key,
        Promise.all(config[year][type].map((f) => load('atlas/' + f))).catch((e) => {
          requests.delete(key);
          throw e;
        }),
      );
    return requests.get(key);
  }
  // Unter „Vor Ort“ unabhängig vom Suchpunkt immer die gleichen drei Jahre laden.
  function preload(load, extra) {
    return Promise.allSettled(
      years.flatMap((y) => [extra('eube' + y), geometry(y, 'urn', load), geometry(y, 'brief', load)]),
    );
  }
  return { years, levels, supported, isBerlin, add, validate, layer, preload };
})();
