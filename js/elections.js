'use strict';
// Ein Vergleichspaar verbindet historische, spätere und umgerechnete Ergebnisse.
Atlas.series = function (pair) {
  const [a, b] = pair.split('-');
  const record = {
    old: Atlas.results[a],
    new: Atlas.results[b],
    prior: Atlas.prior[pair],
    historicGeo: Atlas.boundaries[a],
    recentGeo: Atlas.boundaries[b],
  };
  record.byState = Atlas.statePairs.has(pair);
  function check(year, rows, geo) {
    const n = Atlas.expected[year];
    if (
      !rows ||
      !geo ||
      Object.keys(rows).length !== n ||
      Object.keys(geo).length !== n ||
      !Array.from({ length: n }, (_, i) => String(i + 1).padStart(3, '0')).every(
        (id) => rows[id]?.nr === id && geo[id]?.coordinates,
      )
    )
      throw Error('Unvollständige Gebiete für ' + year);
  }
  check(a, record.old, record.historicGeo);
  check(b, record.new, record.recentGeo);
  if (!record.byState) check(b, record.prior, record.recentGeo);
  else if (
    Object.keys(Atlas.states).length !== 16 ||
    [record.old, record.new].some((rows) => Object.values(rows).some((row) => !Atlas.states[row.land]))
  )
    throw Error('Länderzuordnung fehlt');
  return record;
};
// Vergleich ohne gemeinsame Wahlkreise. Erst Stimmen summieren, dann Anteile bilden.
Atlas.aggregate = (rows, areas, year) => {
  const sums = {};
  for (const [nr, row] of Object.entries(rows)) {
    const state = areas[nr].land;
    const dest = (sums[state] ??= { eligible: 0, voters: 0, valid: 0, invalid: 0, p: {}, other: {} });
    for (const k of ['eligible', 'voters', 'valid', 'invalid']) dest[k] += row[k];
    for (const kind of ['p', 'other'])
      for (const [raw, n] of Object.entries(row[kind])) {
        // 1990 sind beide Listen in den Originalzahlen getrennt und nur für diesen Vergleich summiert.
        const name = raw === 'F.D.P.' ? 'FDP' : year === '1990' && raw === 'B90/Gr' ? 'GRÜNE' : raw;
        dest[kind][name] = (dest[kind][name] ?? 0) + n;
      }
  }
  if (Object.keys(sums).length !== 16) throw Error('Landessummen unvollständig');
  return sums;
};
Atlas.addOptions = function (id, items) {
  document.getElementById(id).replaceChildren(
    ...items.map((value) => {
      const button = document.createElement('button');
      button.dataset.val = value;
      button.textContent = value.replace('-', '–');
      button.setAttribute('aria-label', value.replace('-', ' bis '));
      return button;
    }),
  );
};
