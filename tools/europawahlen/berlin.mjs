// Vom Projektordner aus mit node tools/europawahlen/berlin.mjs ausführen.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
const root = new URL('../../', import.meta.url);
const Atlas = { extra: {} };
async function script(path) {
  const code = await readFile(new URL(path, root), 'utf8');
  runInNewContext(code, { Atlas, atob }, { filename: path });
}
const load = (path) => script('data/' + path + '.js');
async function extra(key) {
  if (!Atlas.extra[key]) await load('atlas/' + key);
}
for (const name of ['wahlkreise', 'eu-berlin']) await script('js/' + name + '.js');
for (const key of ['europa', 'regional', 'bezirke']) await extra(key);
const berlin = Atlas.euBerlin;
const expected = {
  2014: [1709, 529, 827763, 331903],
  2019: [1800, 718, 1040265, 467092],
  2024: [2220, 1205, 875854, 669275],
};
function sum(rows, fn) {
  return Object.values(rows).reduce((n, r) => n + fn(r), 0);
}
for (const [year, [n, m, u, b]] of Object.entries(expected)) {
  const name = 'eube' + year;
  await extra(name);
  const pkg = Atlas.extra[name],
    official = Atlas.extra.europa[year]['11'];
  berlin.validate(year, pkg);
  const layers = {};
  for (const [level, count] of [
    ['urn', n],
    ['brief', m],
    ['bezirk', 12],
  ]) {
    const { geo, records } = await berlin.layer(year, level, load, extra);
    layers[level] = records;
    assert.equal(Object.keys(geo).length, count);
    assert.deepEqual(Object.keys(geo).sort(), Object.keys(records).sort());
    for (const g of Object.values(geo)) {
      assert.ok(['Polygon', 'MultiPolygon'].includes(g.type));
      for (const polygon of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
        for (const ring of polygon) {
          assert.ok(ring.length >= 4);
          assert.deepEqual(ring[0], ring.at(-1));
          for (const [x, y] of ring) assert.ok(x > 13 && x < 13.8 && y > 52.3 && y < 52.7);
        }
      }
    }
    assert.equal(
      sum(records, (r) => r.valid),
      level === 'urn' ? u : official.valid,
    );
    if (level === 'urn') {
      assert.ok(Object.values(records).every((r) => r.eligible === null && r.postal === 0));
      continue;
    }
    assert.equal(
      sum(records, (r) => r.postal),
      b,
    );
    for (const k of ['eligible', 'voters', 'invalid'])
      assert.equal(
        sum(records, (r) => r[k]),
        official[k],
      );
    for (const [party, votes] of Object.entries(official.p))
      assert.equal(
        sum(records, (r) => r.p[party]),
        votes,
      );
    if (level === 'bezirk' && year === '2024') {
      for (const [id, r] of Object.entries(records)) {
        const ref = Atlas.extra.regional.be24[id];
        assert.equal(r.valid, ref.valid);
        for (const [party, number] of Object.entries(r.p)) assert.equal(number, ref.p[party] ?? 0);
      }
    }
  }
  // Je Urne genau eine Gruppe. Jede Gruppe erhält genau eine Zeile Briefwahl.
  const seen = new Set();
  for (const [group, area] of Object.entries(layers.brief)) {
    const postal = pkg.rows[group.slice(0, 2) + 'B' + group.slice(2)];
    assert.equal(postal[0], group);
    assert.ok(area.urns.length > 0);
    for (const id of area.urns) {
      assert.ok(!seen.has(id));
      seen.add(id);
      assert.equal(layers.urn[id].group, group);
    }
    pkg.parties.forEach((p, i) => {
      const direct = area.urns.reduce((s, id) => s + layers.urn[id].p[p], 0);
      assert.equal(direct + postal[3 + i], area.p[p]);
    });
  }
  assert.equal(seen.size, n);
  if (year === '2024') {
    assert.equal(layers.urn['01W100'].valid, 288);
    assert.equal(layers.urn['01W101'].valid, 296);
    assert.equal(layers.brief['011A'].postal, 447);
    assert.equal(layers.brief['011A'].valid, 1031);
  }
  const bad = structuredClone(pkg);
  const row = bad.rows[Object.keys(layers.urn)[0]];
  row[3]++;
  assert.throws(() => berlin.validate(year, bad));
  row[3]--;
  row[0] = '00XX';
  assert.throws(() => berlin.validate(year, bad));
  console.log(year, n, 'Urnenwahlbezirke,', m, 'Gebiete mit Briefwahl,', u + b, 'gültige Stimmen geprüft.');
}
