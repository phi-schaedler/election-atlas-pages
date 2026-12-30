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
  record.byState = !Atlas.pairs.includes(pair) || Atlas.statePairs.has(pair);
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
  if (
    Object.keys(Atlas.states).length !== 16 ||
    [record.old, record.new].some((rows) => Object.values(rows).some((row) => !Atlas.states[row.land]))
  )
    throw Error('Länderzuordnung fehlt');
  return record;
};
// Historische Bezeichnungen erhalten, aber pro Vergleich dieselben Schlüssel verwenden.
Atlas.prepareRows = function (rows, areas, year, states, comparison, years, combineGreens) {
  const sums = {};
  for (const [nr, row] of Object.entries(rows)) {
    const id = states ? areas[nr].land : nr;
    const dest = (sums[id] ??= { eligible: 0, voters: 0, valid: 0, invalid: 0, p: {}, other: {} });
    for (const k of ['eligible', 'voters', 'valid', 'invalid']) dest[k] += row[k];
    for (const kind of ['p', 'other']) {
      for (const [raw, n] of Object.entries(row[kind])) {
        let name = displayParty(raw);
        if (kind === 'p' && isLeft(raw)) {
          name =
            comparison && years.old <= '2002' && years.new >= '2005'
              ? 'PDS → Die Linke'
              : year <= '2002'
                ? 'PDS'
                : 'Die Linke';
        }
        if (combineGreens && year === '1990' && name === 'B90/Gr') name = 'GRÜNE';
        dest[kind][name] = (dest[kind][name] ?? 0) + n;
      }
    }
  }
  // Drei unabhängige Kandidaten gewannen 1949. Die Sammelspalte ist kein Personenwert.
  if (!states && year === '1949') {
    for (const [nr, row] of Object.entries(sums)) {
      if (['002', '168', '180'].includes(nr)) row.unabhaengig = true;
    }
  }
  if (states && Object.keys(sums).length !== Atlas.laender(year)) throw Error('Landessummen unvollständig');
  return sums;
};
// Vergleiche mit Zeitabstand nutzen zwei geprüfte Originalserien der vorhandenen API.
Atlas.loadSeries = async function (pair, ballot, signal, stored) {
  if (Atlas.pairs.includes(pair)) return Atlas.fetchPair(pair, ballot, signal, stored);
  const [a, b] = pair.split('-');
  const first = Atlas.pairs[Atlas.years.indexOf(a)],
    last = Atlas.pairs[Atlas.years.indexOf(b) - 1];
  const [past, recent] = await Promise.all(
    [first, last].map((k) => Atlas.fetchPair(k, ballot, signal, Atlas.series(k))),
  );
  return { old: past.old, new: recent.new };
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
