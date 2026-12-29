'use strict';
// Vollständige Jahre nachladen, damit weder Koordinaten noch Ortsnamen mitgesendet werden.
Atlas.wk = (() => {
  const versions = {
    2009: 'e032a894782b',
    2013: 'ff84af7b7713',
    2017: '1e506c58ad20',
    2021: '0707857f3b06',
    2025: '113441c68ecd',
  };
  const has = (year) => Object.hasOwn(versions, year);
  const files = new Map(),
    pending = new Map(),
    cache = new Map();
  const id = (i) => String(i + 1).padStart(3, '0');
  // TWKB-Teilformat für 2D-MultiPolygone, ohne zusätzliche Metadaten.
  function decode(encoded, digits) {
    const bytes = atob(encoded),
      scale = 10 ** digits;
    let offset = 2,
      x = 0,
      y = 0;
    function next() {
      let n = 0,
        bits = 0,
        b;
      do {
        if (offset >= bytes.length || bits > 28) throw Error('Grenzdaten unvollständig');
        b = bytes.charCodeAt(offset++);
        n += (b & 127) * 2 ** bits;
        bits += 7;
      } while (b & 128);
      return n;
    }
    const signed = (n) => (n >>> 1) ^ -(n & 1);
    function list(read) {
      const n = next();
      if (!n || n > bytes.length) throw Error('Ungültige Länge');
      const items = [];
      for (let i = 0; i < n; i++) items.push(read());
      return items;
    }
    if (bytes.charCodeAt(0) !== 6 + 32 * digits || bytes.charCodeAt(1) !== 0)
      throw Error('Ungültige Geometrie');
    const coordinates = list(() =>
      list(() => {
        const ring = list(() => {
          x += signed(next());
          y += signed(next());
          return [x / scale, y / scale];
        });
        if (ring.length < 3) throw Error('Fläche unvollständig');
        ring.push(ring[0]);
        return ring;
      }),
    );
    if (offset !== bytes.length) throw Error('Unerwartete Grenzdaten');
    return { type: 'MultiPolygon', coordinates };
  }
  function store(year, digits, rows) {
    if (!has(year) || rows.length !== 299) throw Error('Gebietsstand unvollständig');
    if (digits === 6)
      Atlas.boundaries[year] = Object.fromEntries(rows.map((code, i) => [id(i), decode(code, 6)]));
    else if (digits === 7 && rows.every((r) => r[0].length === 4 && typeof r[1] === 'string'))
      files.set(year, rows);
    else throw Error('Fehlende Detailgrenzen');
  }
  function load(year) {
    if (!has(year) || files.has(year)) return Promise.resolve();
    if (!pending.has(year)) {
      const task = new Promise((ok, fail) => {
        const tag = document.createElement('script');
        tag.src = 'data/boundaries/detail/' + year + '.js?v=' + versions[year];
        tag.onload = tag.onerror = () => {
          tag.remove();
          if (files.has(year)) ok();
          else fail(Error('Detailgrenzen ' + year + ' fehlen.'));
        };
        document.head.append(tag);
      }).finally(() => pending.delete(year));
      pending.set(year, task);
    }
    return pending.get(year);
  }
  // Den Suchraum vor der genauen Punktprüfung über die Umgebungsrechtecke einschränken.
  function within(year, west, south, east, north) {
    const found = {};
    files.get(year).forEach(([[x0, y0, x1, y1], encoded], i) => {
      if (x0 > east || y0 > north || x1 < west || y1 < south) return;
      const key = year + '-' + i;
      if (!cache.has(key)) {
        if (cache.size >= 160) cache.delete(cache.keys().next().value);
        cache.set(key, decode(encoded, 7));
      }
      found[id(i)] = cache.get(key);
    });
    return found;
  }
  async function point(year, x, y) {
    if (!has(year)) return Atlas.boundaries[year];
    await load(year);
    return within(year, x, y, x, y);
  }
  // Gleiche Linien auf beiden Seiten des Schiebers. Späte Downloads nach Jahrwechsel verwerfen.
  function control(map, notify) {
    let epoch = 0,
      year,
      groups = [];
    const last = new WeakMap();
    function apply(detail) {
      for (const group of groups)
        group.eachLayer((layer) => {
          const f = layer.feature;
          const geom = detail[String(f.id).padStart(3, '0')] || f.geometry;
          if ((last.get(layer) || f.geometry) === geom) return;
          layer.setLatLngs(L.GeoJSON.coordsToLatLngs(geom.coordinates, geom.type === 'MultiPolygon' ? 2 : 1));
          last.set(layer, geom);
        });
    }
    async function refresh() {
      const ticket = ++epoch;
      if (!has(year) || !groups.length) {
        notify('');
        return;
      }
      if (map.getZoom() < 8) {
        apply({});
        notify('Übersicht');
        return;
      }
      try {
        if (!files.has(year)) notify('Detailgrenzen laden …');
        await load(year);
        if (ticket !== epoch) return;
        const b = map.getBounds().pad(0.35);
        apply(within(year, b.getWest(), b.getSouth(), b.getEast(), b.getNorth()));
        notify('Detailgrenzen');
      } catch {
        if (ticket !== epoch) return;
        apply({});
        notify('Übersicht · Detailgrenzen fehlen');
      }
    }
    map.on('moveend', refresh);
    return (next, ...layers) => {
      year = next;
      groups = layers;
      refresh();
    };
  }
  return { store, has, point, control, decode };
})();
