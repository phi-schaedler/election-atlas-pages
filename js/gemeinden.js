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
  const cache = { geo: {}, total: {}, urn: {}, totalBorders: {}, urnBorders: {} },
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
              tag.src = 'data/gemeinden25/' + name;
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
          if (Object.keys(cache[key]).length !== { geo: 10753, total: 6099, urn: 10629 }[key])
            throw Error('Gemeindedaten unvollständig');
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
  const flags = { total: 'Mit Briefwahl', urn: 'Ohne Briefwahl' };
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
      const name = labels[ballot][i];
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
    return { ...layout, rows, kind, ballot };
  }
  async function live(current, signal) {
    const { kind, ballot } = current;
    const url = new URL(Atlas.api);
    url.search = new URLSearchParams({ action: 'gemeinden25', kind, ballot });
    const data = await Atlas.getJSON(url, signal);
    if (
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
  function explain(el, m, kind, row) {
    const note = document.createElement('p');
    note.className = 'gemNote';
    note.textContent =
      flags[kind] +
      (m.members.length > 1
        ? ' · Gemeinsame Auszählung für ' + m.members.length + ' Orte. Keine Einzelwerte ableitbar.'
        : ' · Einzelgebiet');
    if (row.voters > row.eligible)
      note.textContent +=
        ' In der Quelle übersteigt die Zahl der Wählenden die der Wahlberechtigten. Beteiligung unklar.';
    if (m.members.length > 1) {
      const block = document.createElement('details'),
        title = document.createElement('summary');
      title.textContent = 'Enthaltene Orte anzeigen';
      block.append(title, document.createTextNode(m.places));
      el.prepend(block);
    }
    el.prepend(note);
  }
  return { add, local, live, flags, explain, shapes };
})();
