// Aus dem Repository mit node tools/bundestag/rostock.mjs starten.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const version = file => createHash('sha256').update(read(file)).digest('hex').slice(0, 12);
const context = createContext({ Atlas: { results: {}, boundaries: {}, extra: {} } });
const atlas = context.Atlas;
const boundary = 'data/boundaries/2005.js';
for (const file of [boundary, 'data/results/2005.js', 'data/atlas/orte.js', 'data/erststimmen.js', 'js/erststimmen.js']) {
  runInContext(read(file), context, { filename: file });
}

// Den echten Suchpunkt testen. Ein anderer Punkt im Zentrum würde den Fehler verdecken.
const [, , lon, lat] = atlas.extra.orte.find(([, ags]) => ags === '13003000');
const shapes = Object.entries(atlas.boundaries[2005]);
assert.equal(shapes.length, 299);
function matches(x, y) {
  function inside(ring) {
    let hit = false;
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = ring[i - 1], [c, d] = ring[i];
      if ((b > y) !== (d > y) && x < a + (c - a) * (y - b) / (d - b)) hit = !hit;
    }
    return hit;
  }
  return shapes.filter(([, g]) => {
    const parts = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    return parts.some(([outer, ...holes]) => inside(outer) && !holes.some(inside));
  }).map(([nr]) => nr);
}
assert.deepEqual(matches(lon, lat), ['014']);
assert.deepEqual(matches(12.1411, 54.0886), ['014']);
assert.deepEqual(matches(12.08, 54.174), ['014']);
assert.deepEqual(matches(11.9, 54.1), ['017']);
assert.deepEqual(matches(12.62, 54.23), ['015']);
assert.deepEqual(matches(12.09, 54.14), []); // Wasser bleibt ohne Zuordnung.
const r = atlas.results[2005]['014'];
assert.equal(r.name, 'Rostock');
assert.equal(r.first.valid, 137006);
assert.equal(r.second.valid, 137590);
assert.equal(r.second.p.SPD, 53531);
const person = atlas.direct.lookup('2005', '014', r.first);
assert.equal(person.name, 'Christian Kleiminger');
assert.equal(person.votes, 51623);

// Beide Karten müssen die neue Fassung laden, auch nach einem früheren Besuch.
assert.ok(read('karte.html').includes(boundary + '?v=' + version(boundary)));
assert.ok(read('js/explore.js').includes("'boundaries/2005': '" + version(boundary) + "'"));
assert.ok(read('atlas.html').includes('js/explore.js?v=' + version('js/explore.js')));
console.log('Rostock 2005 geprüft. Eindeutiger Wahlkreis 014, Stimmen und Dateiversionen korrekt.');
