import { PGlite } from '@electric-sql/pglite';
import { postgis } from '@electric-sql/pglite-postgis';
import fs from 'node:fs';
const db = await PGlite.create({ extensions: { postgis } });
await db.exec(
  'CREATE EXTENSION postgis;CREATE TABLE adr (street text NOT NULL, num text NOT NULL, zip text NOT NULL, pt geometry(Point,4326) NOT NULL)',
);
// Nur die lokal mitgelieferten Daten lesen. Es wird keine Verbindung zu Supabase aufgebaut.
const packs = [];
for (let i = 0; i < 6; i++) {
  const path = new URL('../../data/atlas/berlin-adressen-' + i + '.js', import.meta.url);
  const file = fs.readFileSync(path, 'utf8');
  packs.push(JSON.parse(file.slice(file.indexOf(']=[') + 2, file.lastIndexOf(';'))));
}
let lines = [];
for (let [str, area, zip, district, packed] of packs.flat()) {
  let num = 0,
    x = 0,
    y = 0,
    i = 0;
  const raw = Buffer.from(packed, 'base64');
  function next() {
    let n = 0,
      s = 0;
    while (i < raw.length) {
      const b = raw[i++];
      n += (b & 127) << s;
      if (b < 128) return n % 2 ? -(n + 1) / 2 : n / 2;
      s += 7;
    }
  }
  while (i < raw.length) {
    num += next();
    x += next();
    y += next();
    lines.push(
      [
        str,
        String(num >> 5) + (num % 32 ? String.fromCharCode(96 + (num % 32)) : ''),
        zip,
        'SRID=4326;POINT(' + x / 1e5 + ' ' + y / 1e5 + ')',
      ].join('\t'),
    );
  }
}
console.log(lines.length);
for (let start = 0; start < lines.length; start += 50000) {
  await db.query("COPY adr FROM '/dev/blob' WITH (FORMAT text)", [], {
    blob: new Blob([lines.slice(start, start + 50000).join('\n') + '\n']),
  });
}
await db.exec(
  'CREATE INDEX addr ON adr(zip,lower(street),num); CREATE INDEX point_idx ON adr USING gist(pt); ANALYZE adr;',
);
console.log(
  (
    await db.query(
      "SELECT count(*) n,pg_table_size('adr') heap,pg_relation_size('addr') btree,pg_relation_size('point_idx') gist,pg_total_relation_size('adr') total,pg_total_relation_size('adr')::float/count(*) per_row FROM adr",
    )
  ).rows,
);
console.log(
  (
    await db.query(
      "select zip,street,num,st_astext(pt) from adr where zip='13353' and lower(street)='luxemburger straße' and num='10'",
    )
  ).rows,
);
await db.close();
