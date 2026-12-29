'use strict';
// Die vollständige Deutschland-Datei wird erst bei Bedarf geladen. Kein Ortsbezug in der Anfrage.
Atlas.gem = (() => {
  const files = {
    geo: [
      'geo-b122379a8b.js',
      'geo-fd6adad965.js',
      'geo-ec0dc534e2.js',
      'geo-ab15013ac2.js',
      'geo-5bdd80b4f5.js',
      'geo-98685587a1.js',
      'geo-8dc09fc819.js',
    ],
    total: ['total-16b8da2d03.js', 'total-0518d3da17.js', 'total-0ac3cfd24a.js'],
    urn: ['urn-a4d2381f33.js', 'urn-8f31c6b038.js', 'urn-2634bbcfed.js', 'urn-7468857391.js'],
  };
  const labels = {
    first: [
      'SPD',
      'CDU',
      'GRÜNE',
      'FDP',
      'AfD',
      'CSU',
      'Die Linke',
      'FREIE WÄHLER',
      'Tierschutzpartei',
      'dieBasis',
      'Die PARTEI',
      'Team Todenhöfer',
      'PIRATEN',
      'Volt',
      'ÖDP',
      'SSW',
      'PdH',
      'Bündnis C',
      'BP',
      'MLPD',
      'PdF',
      'SGP',
      'BüSo',
      'BÜNDNIS DEUTSCHLAND',
      'BSW',
      'MERA25',
      'WerteUnion',
      'Übrige',
    ],
    second: [
      'SPD',
      'CDU',
      'GRÜNE',
      'FDP',
      'AfD',
      'CSU',
      'Die Linke',
      'FREIE WÄHLER',
      'Tierschutzpartei',
      'dieBasis',
      'Die PARTEI',
      'Team Todenhöfer',
      'PIRATEN',
      'Volt',
      'ÖDP',
      'SSW',
      'Verjüngungsforschung',
      'PdH',
      'Bündnis C',
      'BP',
      'MLPD',
      'MENSCHLICHE WELT',
      'PdF',
      'SGP',
      'BüSo',
      'BÜNDNIS DEUTSCHLAND',
      'BSW',
      'MERA25',
      'WerteUnion',
    ],
  };
  // Auch die Umrisse entsprechen der Zähleinheit. Keine fiktiven Gemeindegrenzen im Gruppenergebnis.
  files.total.push('total-umriss-aba0a79f42.js');
  files.urn.push('urn-umriss-eaa4f2e47d.js');
  const files21 = {
    geo: [
      'geo-1cdc542785.js',
      'geo-15a3a95731.js',
      'geo-3970cb2026.js',
      'geo-6a3896f45c.js',
      'geo-8c17f6aa1c.js',
      'geo-3484d9e5b9.js',
      'geo-141d0242b3.js',
    ],
    total: ['total-99a004e986.js', 'total-c9b2d07aae.js', 'total-b2cf8bd034.js', 'total-b527650a72.js'],
    urn: [
      'urn-f045a53855.js',
      'urn-48a291312d.js',
      'urn-c4586b7b13.js',
      'urn-bef85c7412.js',
      'urn-7b34e8ddcb.js',
      'urn-b1be228891.js',
    ],
  };
  const labels21 = {
    first: [
      'CDU',
      'SPD',
      'AfD',
      'FDP',
      'DIE LINKE',
      'GRÜNE',
      'CSU',
      'FREIE WÄHLER',
      'Die PARTEI',
      'Tierschutzpartei',
      'HEIMAT (2021: NPD)',
      'PIRATEN',
      'ÖDP',
      'V-Partei³',
      'DiB',
      'BP',
      'Tierschutzallianz',
      'MLPD',
      'Verjüngungsforschung (2021: Gesundheitsforschung)',
      'MENSCHLICHE WELT',
      'DKP',
      'Die Grauen',
      'BüSo',
      'Die Humanisten',
      'Gartenpartei',
      'du.',
      'dieBasis',
      'Bündnis C',
      'BÜRGERBEWEGUNG',
      'III. Weg',
      'BÜNDNIS21',
      'LIEBE',
      'Wir Bürger (2021: LKR)',
      'SSW',
      'Team Todenhöfer',
      'UNABHÄNGIGE',
      'Volt',
      'Volksabstimmung',
      'B*',
      'sonstige',
      'FAMILIE',
      'Graue Panther',
      'KlimalisteBW',
      'THP',
      'Übrige',
    ],
    second: [
      'CDU',
      'SPD',
      'AfD',
      'FDP',
      'DIE LINKE',
      'GRÜNE',
      'CSU',
      'FREIE WÄHLER',
      'Die PARTEI',
      'Tierschutzpartei',
      'HEIMAT (2021: NPD)',
      'PIRATEN',
      'ÖDP',
      'V-Partei³',
      'DiB',
      'BP',
      'Tierschutzallianz',
      'MLPD',
      'Verjüngungsforschung (2021: Gesundheitsforschung)',
      'MENSCHLICHE WELT',
      'DKP',
      'Die Grauen',
      'BüSo',
      'Die Humanisten',
      'Gartenpartei',
      'du.',
      'SGP',
      'dieBasis',
      'Bündnis C',
      'BÜRGERBEWEGUNG',
      'III. Weg',
      'BÜNDNIS21',
      'LIEBE',
      'Wir Bürger (2021: LKR)',
      'PdF',
      'LfK',
      'SSW',
      'Team Todenhöfer',
      'UNABHÄNGIGE',
      'Volt',
    ],
  };

  files21.total.push('total-umriss-22fee6d1c3.js');
  files21.urn.push('urn-umriss-a8caa4e08a.js');
  files21.totalPair = ['total-paar-86d8439109.js'];
  files21.urnPair = ['urn-paar-b10041862f.js'];
  const flags = { total: 'Mit Briefwahl', urn: 'Ohne Briefwahl' };
  function yearData(year, files, labels, sizes) {
    const cache = {
        geo: {},
        total: {},
        urn: {},
        totalBorders: {},
        urnBorders: {},
        totalPair: {},
        urnPair: {},
      },
      tasks = {},
      shapes = {},
      groups = {};
    function add(key, chunk) {
      Object.assign(cache[key], chunk);
    }
    function load(key) {
      if (!tasks[key])
        tasks[key] = Promise.all(
          files[key].map(
            (name) =>
              new Promise((resolve, reject) => {
                const tag = document.createElement('script');
                tag.src = 'data/gemeinden' + year.slice(-2) + '/' + name;
                tag.onload = () => {
                  tag.remove();
                  resolve();
                };
                tag.onerror = () => {
                  tag.remove();
                  reject(Error('Gemeindedatei fehlt'));
                };
                document.head.append(tag);
              }),
          ),
        )
          .then(() => {
            if (Object.keys(cache[key]).length !== sizes[key]) throw Error('Gemeindedaten unvollständig');
            if (key === 'geo')
              for (const [a, d] of Object.entries(cache.geo)) shapes[a] = Atlas.wk.decode(d[3], 5);
          })
          .catch((e) => {
            delete tasks[key];
            throw e;
          });
      return tasks[key];
    }
    function prepare(kind) {
      if (groups[kind]) return groups[kind];
      const meta = {},
        index = {},
        search = [],
        field = kind === 'total' ? 1 : 2;
      for (const [a, d] of Object.entries(cache.geo)) {
        const id = d[field];
        const row = (meta[id] ??= {
          land: a.slice(0, 2),
          members: [],
          geometry: { type: 'MultiPolygon', coordinates: [] },
        });
        if (!row.members.length) row.geometry = shapes[a];
        row.members.push(a);
        index[a] = id;
        search.push([a, d[0], id]);
      }
      for (const [id, m] of Object.entries(meta)) {
        if (m.members.length > 1) m.geometry = Atlas.wk.decode(cache[kind + 'Borders'][id], 5);
        const list = m.members.map((a) => cache.geo[a][0]).sort((a, b) => a.localeCompare(b, 'de'));
        m.name =
          list.length === 1
            ? list[0]
            : list.slice(0, 2).join(' und ') + (list.length > 2 ? ' + ' + (list.length - 2) : '');
        m.label = list.length === 1 ? 'AGS ' + id : 'Gemeinsames Ergebnis · ' + list.length + ' Orte';
        m.places = list.join(', ');
      }
      return (groups[kind] = { meta, index, search });
    }
    function unpack(values, ballot) {
      const [eligible, voters, valid, invalid, arr] = values,
        p = {},
        other = {};
      if (
        !valid ||
        valid + invalid !== voters ||
        arr.length !== labels[ballot].length ||
        arr.reduce((s, n) => s + (n || 0), 0) !== valid
      )
        throw Error('Stimmenprüfung');
      arr.forEach((v, i) => {
        const name = displayParty(labels[ballot][i]);
        if (v !== null) (name === 'Übrige' ? other : p)[name] = v;
      });
      return { eligible, voters, valid, invalid, p, other };
    }
    async function local(kind, ballot) {
      await Promise.all([load('geo'), load(kind)]);
      const layout = prepare(kind),
        rows = {};
      for (const id of Object.keys(layout.meta)) {
        const v = cache[kind][id];
        rows[id] = unpack([...v.slice(0, 2), ...(ballot === 'first' ? v.slice(2, 5) : v.slice(5))], ballot);
      }
      return { ...layout, rows, kind, ballot, era: year, shapes };
    }
    async function live(current, signal) {
      const { kind, ballot } = current;
      const url = new URL(Atlas.api);
      url.search = new URLSearchParams({ action: 'gemeinden' + year.slice(-2), kind, ballot });
      const data = await Atlas.getJSON(url, signal);
      if (
        String(data.year) !== year ||
        data.kind !== kind ||
        data.ballot !== ballot ||
        JSON.stringify(data.labels) !== JSON.stringify(labels[ballot]) ||
        Object.keys(data.rows).length !== Object.keys(current.rows).length
      )
        throw Error('Abweichender Datenstand');
      const rows = {};
      for (const id of Object.keys(current.rows)) {
        rows[id] = unpack(data.rows[id], ballot);
        if (JSON.stringify(rows[id]) !== JSON.stringify(current.rows[id])) throw Error('Abweichende Stimmen');
      }
      return { ...current, rows };
    }

    return { add, local, live, load, cache, shapes };
  }
  const old = yearData('2021', files21, labels21, {
    geo: 10789,
    total: 6171,
    urn: 10461,
    totalPair: 5956,
    urnPair: 10412,
  });
  const recent = yearData('2025', files, labels, { geo: 10753, total: 6099, urn: 10629 });
  // Pro Gruppe nur absolute Werte addieren. Nicht angetretene Parteien bleiben abwesend.
  function sum(rows, ids) {
    const res = { eligible: 0, voters: 0, valid: 0, invalid: 0, p: {}, other: {} };
    for (const id of ids) {
      const row = rows[id];
      for (const k of ['eligible', 'voters', 'valid', 'invalid']) res[k] += row[k];
      for (const col of ['p', 'other'])
        for (const [name, n] of Object.entries(row[col])) {
          const k =
            name === 'Die Humanisten'
              ? 'PdH'
              : name === 'Verjüngungsforschung (2021: Gesundheitsforschung)'
                ? 'Verjüngungsforschung'
                : name;
          res[col][k] = (res[col][k] ?? 0) + n;
        }
    }
    return res;
  }
  const layouts = {};
  function combine(before, after) {
    const { kind, ballot } = after,
      rows = {},
      prior = {},
      matches = old.cache[kind + 'Pair'];
    if (!layouts[kind]) {
      const meta = {},
        index = {},
        search = [],
        used = [new Set(), new Set()];
      for (const [id, [a, b, geom]] of Object.entries(matches)) {
        for (const [i, ids] of [a, b].entries())
          for (const k of ids) {
            if (used[i].has(k)) throw Error('Doppelte Auszählung');
            used[i].add(k);
          }
        const members = b.flatMap((k) => after.meta[k].members);
        const list = members.map((k) => recent.cache.geo[k][0]).sort((a, b) => a.localeCompare(b, 'de'));
        const name = list.slice(0, 2).join(' und ') + (list.length > 2 ? ' + ' + (list.length - 2) : '');
        const past = a
          .flatMap((k) => before.meta[k].members)
          .map((k) => old.cache.geo[k][0])
          .sort((a, b) => a.localeCompare(b, 'de'));
        meta[id] = {
          name,
          land: id.slice(0, 2),
          members,
          label: 'Vergleichsgebiet · ' + (members.length === 1 ? 'AGS ' + id : members.length + ' Orte'),
          places: list.join(', '),
          past: past.join(', '),
          pair: true,
          geometry: geom ? Atlas.wk.decode(geom, 5) : after.meta[b[0]].geometry,
        };
        for (const k of members) index[k] = id;
      }
      if (used[0].size !== Object.keys(before.rows).length || used[1].size !== Object.keys(after.rows).length)
        throw Error('Vergleich unvollständig');
      for (const [k, name] of after.search) search.push([k, name, index[k]]);
      layouts[kind] = { meta, index, search };
    }
    for (const [id, [a, b]] of Object.entries(matches)) {
      prior[id] = sum(before.rows, a);
      rows[id] = sum(after.rows, b);
    }
    return { ...layouts[kind], era: 'pair', kind, ballot, rows, prior, before, after };
  }
  async function local(kind, ballot, era = '2025') {
    if (era !== 'pair') return (era === '2021' ? old : recent).local(kind, ballot);
    const [before, after] = await Promise.all([
      old.local(kind, ballot),
      recent.local(kind, ballot),
      old.load(kind + 'Pair'),
    ]);
    return combine(before, after);
  }
  async function live(data, signal) {
    if (data.era !== 'pair') return (data.era === '2021' ? old : recent).live(data, signal);
    const [before, after] = await Promise.all([
      old.live(data.before, signal),
      recent.live(data.after, signal),
    ]);
    return combine(before, after);
  }
  function explain(el, m, kind, row) {
    const note = document.createElement('p');
    note.className = 'gemNote';
    note.textContent =
      flags[kind] +
      (m.members.length > 1
        ? ' · Gemeinsame Auszählung für ' + m.members.length + ' Orte. Keine Einzelwerte ableitbar.'
        : ' · Einzelgebiet');
    if (m.pair)
      note.textContent =
        flags[kind] +
        ' · Vergleich auf gemeinsamen Grenzen. ' +
        (m.members.length > 1 ? 'Die Werte gelten für das gesamte Gebiet.' : '');
    if (row.voters > row.eligible)
      note.textContent +=
        ' In der Quelle übersteigt die Zahl der Wählenden die der Wahlberechtigten. Beteiligung unklar.';
    if (m.members.length > 1 || (m.pair && m.past !== m.places)) {
      const block = document.createElement('details'),
        title = document.createElement('summary');
      title.textContent = 'Enthaltene Orte anzeigen';
      block.append(
        title,
        document.createTextNode(
          m.pair && m.past !== m.places ? '2021 · ' + m.past + ' / 2025 · ' + m.places : m.places,
        ),
      );
      el.prepend(block);
    }
    el.prepend(note);
  }
  return { add: recent.add, add21: old.add, local, live, flags, explain, shapes: recent.shapes };
})();
