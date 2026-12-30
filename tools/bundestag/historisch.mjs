// Aus dem Projektordner mit node tools/bundestag/historisch.mjs starten.
// Kontrollwerte stammen aus den Landes- und Bundeszeilen der verlinkten KERG-Dateien.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const read = (file) => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const env = createContext({ atob });
const load = (file) => runInContext(read(file), env, { filename: file });
const references = JSON.parse(read('tools/bundestag/kontrolle.json'));
for (const file of [
  'js/config.js',
  'js/wahlkreise.js',
  'data/erststimmen.js',
  'data/mandate-west.js',
  'js/erststimmen.js',
  'js/btw-west.js',
  'data/sitze.js',
])
  load(file);
const atlas = runInContext('Atlas', env);
for (const stand of [1949, 1965, 1976, 1980]) load('data/boundaries/zeit-' + stand + '.js');
const years = Object.keys(references);
assert.deepEqual(
  Array.from(atlas.years).filter((y) => y < 1990),
  years,
);
assert.equal(years.length, 11);
assert.ok(atlas.pairs.includes('1987-1990'));
let checked = 0;
const declined = [],
  grouped = [];
for (const year of years) {
  load('data/results/' + year + '.js');
  const { wk, sitze, summen } = references[year];
  const rows = atlas.results[year];
  const shapes = atlas.boundaries[year];
  assert.equal(Object.keys(rows).length, wk);
  assert.equal(Object.keys(shapes).length, wk);
  assert.equal(atlas.seats[year].total, sitze);
  assert.equal(
    Object.values(atlas.seats[year].seats).reduce((a, b) => a + b, 0),
    sitze,
  );
  const ballots = year === '1949' ? ['single'] : ['first', 'second'];
  const sums = {};
  for (const [nr, row] of Object.entries(rows)) {
    const label = year + ' · WK ' + nr;
    assert.ok(shapes[nr]?.coordinates?.length, label);
    assert.ok(row.voters <= row.eligible, label);
    assert.equal(row.single !== undefined, year === '1949');
    const values = [row.eligible, row.voters];
    for (const ballot of ballots) {
      const b = row[ballot];
      const sum = Object.values(b.p)
        .concat(Object.values(b.other))
        .reduce((a, x) => a + x, 0);
      assert.equal(sum, b.valid, label);
      assert.equal(row.voters - b.invalid - b.valid, atlas.west.fehlbetrag(year, nr, ballot), label);
      values.push(b.valid, b.invalid);
    }
    const winner = atlas.direct.lookup(year, nr, row[ballots[0]]);
    assert.ok(winner?.name, label);
    if (winner.grouped) grouped.push(year + '-' + nr);
    if (winner.status === 'declined') declined.push(year + '-' + nr);
    for (const key of [row.land, 'DE']) {
      const dest = (sums[key] ??= values.map(() => 0));
      values.forEach((v, i) => (dest[i] += v));
    }
    checked++;
  }
  assert.deepEqual(sums, summen, year + ' · Länder und Bund');
  console.log(year, '✓', wk, 'Wahlkreise,', sitze, 'Sitze');
}
assert.deepEqual(grouped.sort(), ['1949-002', '1949-168', '1949-180']);
assert.deepEqual(declined.sort(), ['1976-127', '1980-212', '1983-212']);
assert.equal(checked, 2714);
console.log(checked, 'Wahlkreise mit Geometrien, Personen und Stimmensummen geprüft.');
