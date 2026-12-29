// Aus dem Repository starten mit node tools/landesparlamente/pruefen.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
const root = new URL('../../', import.meta.url);
const Atlas = { extra: {} };
async function script(path) {
  const code = await readFile(new URL(path, root), 'utf8');
  runInNewContext(code, { Atlas, atob }, { filename: path });
}
async function load(path) {
  await script('data/' + path + '.js');
}
for (const name of ['wahlkreise', 'landesparlamente']) await script('js/' + name + '.js');
for (const key of ['parlamente', 'landdetails']) await load('atlas/' + key);

const data = Atlas.extra;
Atlas.parliament.validate(data.landdetails);
// Die beiden Gemeindepunkte wechselten 2021 von Tübingen zu Balingen.
// Prüfen, ob ein Punkt in einer der Teilflächen liegt, ohne ein Loch zu treffen.
function covers(geom, x, y) {
  function inside(ring) {
    let hit = false;
    for (let i = 1; i < ring.length; i++) {
      const [ax, ay] = ring[i - 1], [bx, by] = ring[i];
      if ((ay > y) !== (by > y) && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) hit = !hit;
    }
    return hit;
  }
  return geom.coordinates.some(([outer, ...holes]) => inside(outer) && !holes.some(inside));
}

let count = 0;
for (const key of ['08-2021', '08-2026', '11-2026', '11-2023']) {
  const land = data.parlamente[key];
  const layers = {};
  for (const kind of ['wk', 'urn']) {
    const layer = await Atlas.parliament.layer(key, kind, load, async () => {});
    if (!layer) continue;
    layers[kind] = layer;
    const { geo, records, unit } = layer;
    assert.equal(Object.keys(geo).length, Object.keys(records).length);
    if (key.startsWith('08-')) {
      assert.equal(Atlas.parliament.options(key)[0][0], 'wk');
      assert.equal(Object.keys(records).length, 70);
      for (const [town, x, y, id] of [
        ['Hirrlingen', 8.890761, 48.413744, '63'],
        ['Starzach', 8.811862, 48.433595, '63'],
        ['Tübingen', 9.0576, 48.5216, '62'],
        ['Stuttgart-Mitte', 9.1795, 48.7785, '01'],
      ]) {
        const ids = Object.keys(geo).filter((k) => covers(geo[k], x, y));
        assert.deepEqual(ids, [id], key + ' ' + town);
      }
      if (key === '08-2021') {
        assert.equal(records['01'].valid, 67986);
        assert.equal(records['01'].p.GRÜNE, 30491);
        assert.equal(records['62'].valid, 92090);
        assert.equal(records['63'].valid, 72838);
        assert.doesNotMatch(records['01'].note, /Zweitstimmen/);
      } else {
        assert.equal(records['01'].valid, 73364);
        assert.match(records['01'].note, /Zweitstimmen/);
      }
    }
    const totals = {};
    for (const [id, r] of Object.entries(records)) {
      assert.ok(geo[id].coordinates.length);
      assert.equal(geo[id].type, 'MultiPolygon');
      for (const polygon of geo[id].coordinates)
        for (const ring of polygon) {
          assert.ok(ring.length >= 4);
          assert.deepEqual(ring[0], ring.at(-1));
          assert.ok(ring.every(([x, y]) => x > 5 && x < 16 && y > 47 && y < 56));
        }
      for (const [party, v] of Object.entries(r.p)) totals[party] = (totals[party] || 0) + v;
      count++;
    }
    const sum = Object.values(totals).reduce((a, b) => a + b, 0);
    if (kind === 'wk') {
      assert.equal(sum, land.valid);
      assert.deepEqual(totals, { ...land.p });
    } else {
      const brief = key === '11-2026' ? 745233 : 676705;
      assert.equal(sum + brief, land.valid);
      const urns = {};
      for (const r of Object.values(records)) {
        const t = (urns[r.wk] ??= {});
        for (const [p, n] of Object.entries(r.p)) t[p] = (t[p] || 0) + n;
      }
      assert.equal(Object.keys(urns).length, 78);
      for (const [wk, counts] of Object.entries(urns))
        for (const [party, v] of Object.entries(counts)) assert.ok(v <= layers.wk.records[wk].p[party]);
    }
    console.log(key, unit, Object.keys(geo).length, sum);
  }
}
assert.equal(count, 5095);
console.log('Alle 5.095 Ergebnisgebiete geprüft.');
