'use strict';
// Bundesweite Offline-Suche. Nur die Nummer einer großen, über Deutschland
// verteilten Straßengruppe ist Teil der URL. Keine Hausnummern oder Ortsnamen.
Atlas.dePacks = [];
Atlas.addresses = (() => {
  const count = 112;
  const clean = (s) =>
    s
      .toLowerCase()
      .replace(/ß/g, 'ss')
      .normalize('NFD')
      .replace(/[^a-z0-9]/g, '')
      .replace(/ae/g, 'a')
      .replace(/oe/g, 'o')
      .replace(/ue/g, 'u');
  const streetKey = (s) => clean(s).replace(/strasse$/, 'str');
  function numberFor(key) {
    let h = 0;
    for (const c of key) h = (Math.imul(31, h) + c.charCodeAt(0)) >>> 0;
    return h % count;
  }
  // Eingaben wie „Markt 1, Leipzig“, „Markt 1 04109“ oder „04109, Markt 1“.
  // Nur eine echte Hausnummer oder ein Trennzeichen trennt Straße und Ort.
  function parse(raw, places = []) {
    const text = raw
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/\s*,\s*Deutschland$/i, '');
    const zip = text.match(/\b\d{5}\b/)?.[0] || '';
    const without = text
      .replace(/\b\d{5}\b/, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!/[a-zäöüß]/i.test(without)) return;
    const elements = without.split(/\s*,\s*/).filter(Boolean);
    let prefix = elements[0],
      town = elements[1] || '';
    if (elements.length > 2) return;
    const tail = /^(.+?[^0-9])\s*(\d{1,5}(?:\s?[a-z]|[-–/]\d+[a-z]?)?)$/i;
    if (town && tail.test(town) && !tail.test(prefix)) [prefix, town] = [town, prefix];
    if (!town) {
      const parts = prefix.match(/^(.+?[^0-9]\s*\d{1,4}(?:[a-z]|[-–/]\d+[a-z]?)?)\s+([^0-9].+)$/i);
      if (parts && !tail.test(prefix)) {
        prefix = parts[1];
        town = parts[2];
      } else if (zip && text.indexOf(zip) > 0 && !tail.test(prefix)) {
        const [left, right] = text.split(zip);
        if (left.trim() && right.trim()) {
          prefix = left.trim();
          town = right.trim();
        }
      }
    }
    const parts = prefix.match(tail);
    const street = (parts ? parts[1] : prefix).trim();
    const num = parts ? parts[2].replace(/\s/g, '').replace(/–/g, '-').toLowerCase() : '';
    if (!streetKey(street) || (!num && !town)) return;
    // Auch „80331 München Marienplatz 8“ verstehen. Bei mehreren passenden
    // Ortsnamen hat der längste Vorrang. Straßennamen nie über PLZ erraten.
    if (!town && zip && text.startsWith(zip) && num) {
      const parts = street.split(/ +/);
      const names = new Set(places.map((p) => clean(p[0].split(' (')[0])));
      names.add('berlin');
      for (let i = parts.length - 1; i > 0; i--) {
        const possible = parts.slice(0, i).join(' ');
        if (names.has(clean(possible)))
          return { street: parts.slice(i).join(' '), zip, town: possible, num };
      }
    }
    return { street, zip, town, num };
  }
  const inflated = new Map();
  async function bytes(index, load) {
    if (inflated.has(index)) return inflated.get(index);
    await load('adressen/' + String(index).padStart(3, '0'));
    if (!('DecompressionStream' in globalThis)) throw Error('browser');
    const bin = atob(Atlas.dePacks[index]);
    const compressed = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) compressed[i] = bin.charCodeAt(i);
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const data = new Uint8Array(await new Response(stream).arrayBuffer());
    if (inflated.size >= 3) inflated.delete(inflated.keys().next().value);
    inflated.set(index, data);
    return data;
  }
  // Die Datei enthält nach Straßen und Orten gruppierte Hausnummern und
  // Differenzen der Koordinaten. Nicht passende Gruppen nur überspringen.
  function scan(data, target) {
    let pos = 0;
    const decoder = new TextDecoder('utf-8', { fatal: true });
    function read() {
      let val = 0,
        shift = 0,
        b;
      do {
        if (pos >= data.length || shift > 28) throw Error('Daten unvollständig');
        b = data[pos++];
        val += (b & 127) << shift;
        shift += 7;
      } while (b & 128);
      return val;
    }
    function string(needed) {
      const n = read(),
        start = pos;
      pos += n;
      if (pos > data.length) throw Error('Text unvollständig');
      return needed ? decoder.decode(data.subarray(start, pos)) : '';
    }
    function delta() {
      const v = read();
      return (v >>> 1) ^ -(v & 1);
    }
    const wanted = streetKey(target.street),
      city = clean(target.town);
    const found = [];
    while (pos < data.length) {
      const street = string(true),
        match = streetKey(street) === wanted;
      for (let j = read(); j > 0; j--) {
        const code = read(),
          zip = code ? String(code).padStart(5, '0') : '',
          town = string(match);
        const place = match ? clean(town) : '';
        const sameCity =
          !!city && (place === city || (town.includes(' (') && clean(town.split(' (')[0]) === city));
        // Bei einer angegebenen PLZ muss diese in den Daten vorhanden sein.
        // Stehen beide Felder da, werden widersprüchliche Orte nicht übernommen.
        const use = match && (!target.zip || target.zip === zip) && (!city || sameCity);
        const total = read();
        let n = 0,
          x = 0,
          y = 0;
        for (let k = 0; k < total; k++) {
          const control = read();
          n += control >>> 2;
          const suffix = control & 1 ? string(use) : '';
          x += delta();
          y += delta();
          if (!use) continue;
          const house = n + suffix;
          if (target.num ? target.num !== house : k !== Math.floor(total / 2)) continue;
          if (x < 580000 || x > 1510000 || y < 4720000 || y > 5520000) continue;
          const addr =
            street + (target.num ? ' ' + house : '') + ', ' + [zip, town].filter(Boolean).join(' ');
          const detail = target.num
            ? control & 2
              ? 'Gebäudemittelpunkt'
              : 'Adresspunkt'
            : 'Abschnitt bei Nr. ' + house;
          found.push({
            title: addr,
            x: x / 1e5,
            y: y / 1e5,
            area: !!(control & 2),
            sub: detail,
            key: clean(street) + '|' + house + '|' + zip + '|' + place,
          });
        }
      }
    }
    // Ein Gebäude kann weitere Einträge für Geschäfte oder Eingänge enthalten.
    // In einem 100-m-Umkreis einen Gebäudepunkt bevorzugen, entfernte Treffer belassen.
    const distinct = [];
    for (const item of found.sort((a, b) => Number(b.area) - Number(a.area))) {
      const duplicate = distinct.find(
        (p) => p.key === item.key && Math.hypot((p.x - item.x) * 71000, (p.y - item.y) * 111200) < 100,
      );
      if (duplicate) {
        duplicate.more = true;
        continue;
      }
      distinct.push(item);
    }
    for (const item of distinct) {
      item.sub += ' · OpenStreetMap';
      if (item.more) item.sub += ' · mehrere Einträge';
      if (distinct.some((p) => p !== item && p.title === item.title))
        item.sub += ' · ' + item.y.toFixed(5) + ', ' + item.x.toFixed(5);
      item.note = item.sub;
      item.rank = 1;
    }
    return distinct;
  }
  async function lookup(request, load) {
    const key = streetKey(request.street);
    return scan(await bytes(numberFor(key), load), request);
  }
  return { parse, lookup };
})();
