'use strict';
// ZEIT ONLINE stellt vier Rekonstruktionen für die Wahlen vor 1990 bereit.
// Die Kennungen und Stimmen stammen in jedem Fall vom jeweiligen Wahltermin.
Atlas.west = (() => {
  const basis = (year) =>
    year <= 1961 ? 1949 : year <= 1972 ? 1965 : year === 1976 || year === '1976' ? 1976 : 1980;
  const id = (n) => String(n + 1).padStart(3, '0');
  function grenzen(stand, codes) {
    const shapes = codes.map((code) => Atlas.wk.decode(code, 7));
    for (const year of Atlas.years) {
      if (+year >= 1990 || basis(year) !== stand) continue;
      const n = Atlas.expected[year];
      if (shapes.length < n) throw Error('Grenzen fehlen für ' + year);
      // Das Saarland (243–247) ist erst ab 1957 Teil des Wahlgebiets.
      Atlas.boundaries[year] = Object.fromEntries(shapes.slice(0, n).map((g, i) => [id(i), g]));
    }
  }
  function stimmen(year, [columns, rows]) {
    const out = {};
    if (rows.length !== Atlas.expected[year]) throw Error('Wahlkreise fehlen für ' + year);
    rows.forEach(([name, land, eligible, voters, ...votes], i) => {
      const nr = id(i);
      const entry = { nr, name, land, eligible, voters };
      for (const [b, parties] of Object.entries(columns)) {
        const [valid, invalid, ...counts] = votes[b === 'second' ? 1 : 0];
        if (
          counts.length !== parties.length ||
          counts.some((v) => !Number.isSafeInteger(v) || v < 0) ||
          counts.reduce((x, v) => x + v, 0) !== valid ||
          valid + invalid + fehlbetrag(year, nr, b) !== voters
        )
          throw Error('Stimmenprüfung ' + year + ' · ' + nr);
        const p = {},
          other = {};
        parties.forEach((k, j) => {
          const group = k === 'Übrige' || k === 'Parteilose' ? other : p;
          group[k] = counts[j];
        });
        entry[b] = { valid, invalid, p, other };
      }
      out[nr] = entry;
    });
    Atlas.results[year] = out;
  }
  // In Sankt Wendel wurden diese Abweichungen amtlich dokumentiert.
  function fehlbetrag(y, nr, b) {
    return nr === '247' && b === 'second' ? { 1980: 80, 1983: 1 }[y] || 0 : 0;
  }
  return { grenzen, stimmen, basis, fehlbetrag };
})();
